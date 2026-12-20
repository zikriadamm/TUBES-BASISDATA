<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config/auth.php';
require_admin();

$pdo = get_db();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verify_csrf();
    $action = $_POST['action'] ?? '';

    try {
        if ($action === 'create') {
            $idKoridor = (int)($_POST['id_koridor'] ?? 0);
            $idBus = (int)($_POST['id_bus'] ?? 0);
            $idSopir = (int)($_POST['id_sopir'] ?? 0);
            $tanggal = $_POST['tanggal_operasi'] ?? date('Y-m-d');
            $jam = $_POST['jam_berangkat'] ?? '07:00';
            $status = $_POST['status_perjalanan'] ?? 'Terjadwal';

            $pdo->beginTransaction();
            $stmt = $pdo->prepare('INSERT INTO jadwal_perjalanan (id_koridor, id_bus, id_sopir, tanggal_operasi, jam_berangkat, status_perjalanan) VALUES (?, ?, ?, ?, ?, ?)');
            $stmt->execute([$idKoridor, $idBus, $idSopir, $tanggal, $jam, $status]);
            $newId = (int)$pdo->lastInsertId();

            // Panggil Stored Procedure untuk generate rencana kedatangan di semua halte koridor
            $sp = $pdo->prepare('CALL sp_generate_log_jadwal(?)');
            $sp->execute([$newId]);
            $sp->closeCursor();
            $pdo->commit();

            $cntStmt = $pdo->prepare('SELECT COUNT(*) FROM log_kedatangan WHERE id_jadwal = ?');
            $cntStmt->execute([$newId]);
            $jmlLog = (int)$cntStmt->fetchColumn();

            set_flash('success', "Jadwal perjalanan #$newId berhasil dibuat dan Stored Procedure sp_generate_log_jadwal otomatis menghasilkan $jmlLog rencana kedatangan halte.");
        } elseif ($action === 'update_status') {
            $id = (int)($_POST['id_jadwal'] ?? 0);
            $status = $_POST['status_perjalanan'] ?? 'Terjadwal';
            $stmt = $pdo->prepare('UPDATE jadwal_perjalanan SET status_perjalanan = ? WHERE id_jadwal = ?');
            $stmt->execute([$status, $id]);
            set_flash('success', 'Status perjalanan berhasil diperbarui.');
        } elseif ($action === 'delete') {
            $id = (int)($_POST['id_jadwal'] ?? 0);
            $stmt = $pdo->prepare('DELETE FROM jadwal_perjalanan WHERE id_jadwal = ?');
            $stmt->execute([$id]);
            set_flash('success', 'Jadwal perjalanan dan log kedatangan turunannya berhasil dihapus.');
        }
    } catch (PDOException $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        set_flash('danger', friendly_pdo_error($e));
    }
    redirect_to('admin/jadwal.php');
}

$koridors = $pdo->query("SELECT * FROM koridor WHERE status_koridor = 'Aktif' ORDER BY kode_koridor ASC")->fetchAll();
$buses = $pdo->query("SELECT * FROM armada_bus WHERE status_bus = 'Aktif' ORDER BY kode_lambung ASC")->fetchAll();
$sopirs = $pdo->query("SELECT * FROM sopir WHERE status_sopir = 'Aktif' ORDER BY nama_sopir ASC")->fetchAll();

$jadwals = $pdo->query("
    SELECT
        jp.*,
        k.kode_koridor,
        k.nama_koridor,
        ab.kode_lambung,
        ab.no_polisi,
        s.nama_sopir,
        COUNT(lk.id_log) AS total_halte,
        SUM(CASE WHEN lk.status_ketepatan <> 'Terjadwal' THEN 1 ELSE 0 END) AS halte_tercatat
    FROM jadwal_perjalanan jp
    JOIN koridor k ON jp.id_koridor = k.id_koridor
    JOIN armada_bus ab ON jp.id_bus = ab.id_bus
    JOIN sopir s ON jp.id_sopir = s.id_sopir
    LEFT JOIN log_kedatangan lk ON lk.id_jadwal = jp.id_jadwal
    GROUP BY jp.id_jadwal
    ORDER BY jp.tanggal_operasi DESC, jp.jam_berangkat DESC
")->fetchAll();

$pageTitle = 'Jadwal Perjalanan';
$isAdminPage = true;
require dirname(__DIR__) . '/includes/header.php';
?>

<div class="page-header">
    <div>
        <h1>Manajemen Jadwal Perjalanan</h1>
        <p class="page-subtitle">Menambahkan jadwal baru akan otomatis memanggil Stored Procedure <span class="mono">sp_generate_log_jadwal</span> untuk membuat rencana kedatangan tiap halte.</p>
    </div>
</div>

<div class="card">
    <h2 class="card-title">Buat Jadwal Perjalanan Baru</h2>
    <form method="post">
        <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
        <input type="hidden" name="action" value="create">
        <div class="form-grid">
            <div class="form-group">
                <label>Koridor</label>
                <select name="id_koridor" required>
                    <?php foreach ($koridors as $k): ?>
                        <option value="<?= (int)$k['id_koridor'] ?>"><?= e($k['kode_koridor']) ?> — <?= e($k['nama_koridor']) ?></option>
                    <?php endforeach; ?>
                </select>
            </div>
            <div class="form-group">
                <label>Armada Bus</label>
                <select name="id_bus" required>
                    <?php foreach ($buses as $b): ?>
                        <option value="<?= (int)$b['id_bus'] ?>"><?= e($b['kode_lambung']) ?> (<?= e($b['no_polisi']) ?>)</option>
                    <?php endforeach; ?>
                </select>
            </div>
            <div class="form-group">
                <label>Sopir</label>
                <select name="id_sopir" required>
                    <?php foreach ($sopirs as $s): ?>
                        <option value="<?= (int)$s['id_sopir'] ?>"><?= e($s['nama_sopir']) ?></option>
                    <?php endforeach; ?>
                </select>
            </div>
            <div class="form-group">
                <label>Tanggal Operasi</label>
                <input type="date" name="tanggal_operasi" required value="<?= e(date('Y-m-d')) ?>">
            </div>
            <div class="form-group">
                <label>Jam Berangkat</label>
                <input type="time" name="jam_berangkat" required value="<?= e(date('H:i')) ?>">
            </div>
            <div class="form-group">
                <label>Status Awal</label>
                <select name="status_perjalanan">
                    <option value="Terjadwal">Terjadwal</option>
                    <option value="Berjalan">Berjalan</option>
                </select>
            </div>
        </div>
        <div style="margin-top: 14px;">
            <button type="submit" class="btn btn-primary">+ Simpan Jadwal &amp; Generate Log Halte</button>
        </div>
    </form>
</div>

<div class="card">
    <h2 class="card-title">Daftar Jadwal Perjalanan (<?= count($jadwals) ?>)</h2>
    <div class="table-wrap">
        <table>
            <thead>
                <tr>
                    <th>ID</th>
                    <th>Tanggal &amp; Jam</th>
                    <th>Koridor</th>
                    <th>Bus &amp; Sopir</th>
                    <th class="text-center">Progres Halte</th>
                    <th>Status Perjalanan</th>
                    <th>Aksi</th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($jadwals as $j): ?>
                <tr>
                    <td class="mono">#<?= (int)$j['id_jadwal'] ?></td>
                    <td class="mono">
                        <strong><?= e($j['tanggal_operasi']) ?></strong><br>
                        <span class="muted">Berangkat <?= e(substr($j['jam_berangkat'], 0, 5)) ?></span>
                    </td>
                    <td>
                        <strong><?= e($j['kode_koridor']) ?></strong><br>
                        <span class="muted"><?= e($j['nama_koridor']) ?></span>
                    </td>
                    <td>
                        <span class="mono"><strong><?= e($j['kode_lambung']) ?></strong></span> (<?= e($j['no_polisi']) ?>)<br>
                        <span class="muted">Sopir: <?= e($j['nama_sopir']) ?></span>
                    </td>
                    <td class="text-center">
                        <strong><?= (int)$j['halte_tercatat'] ?> / <?= (int)$j['total_halte'] ?></strong> Halte
                    </td>
                    <td>
                        <form method="post" class="actions-row">
                            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                            <input type="hidden" name="action" value="update_status">
                            <input type="hidden" name="id_jadwal" value="<?= (int)$j['id_jadwal'] ?>">
                            <select name="status_perjalanan" onchange="this.form.submit()" style="width: 125px; padding: 5px 8px;">
                                <?php foreach (['Terjadwal', 'Berjalan', 'Selesai', 'Dibatalkan'] as $st): ?>
                                    <option value="<?= $st ?>" <?= $j['status_perjalanan'] === $st ? 'selected' : '' ?>><?= $st ?></option>
                                <?php endforeach; ?>
                            </select>
                        </form>
                    </td>
                    <td>
                        <div class="actions-row">
                            <a href="<?= e(base_url('admin/log_kedatangan.php?id_jadwal=' . $j['id_jadwal'])) ?>" class="btn btn-primary btn-sm">Log Halte</a>
                            <form method="post" onsubmit="return confirm('Hapus jadwal ini beserta seluruh log kedatangannya?');" style="display:inline;">
                                <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                                <input type="hidden" name="action" value="delete">
                                <input type="hidden" name="id_jadwal" value="<?= (int)$j['id_jadwal'] ?>">
                                <button type="submit" class="btn btn-danger btn-sm">Hapus</button>
                            </form>
                        </div>
                    </td>
                </tr>
                <?php endforeach; ?>
            </tbody>
        </table>
    </div>
</div>

<?php require dirname(__DIR__) . '/includes/footer.php'; ?>

<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config/auth.php';
require_admin();

$pdo = get_db();

$koridors = $pdo->query('SELECT * FROM koridor ORDER BY kode_koridor ASC')->fetchAll();
$haltes = $pdo->query("SELECT * FROM halte WHERE status_halte <> 'Nonaktif' ORDER BY kode_halte ASC")->fetchAll();
$selectedKoridor = isset($_REQUEST['id_koridor']) ? (int)$_REQUEST['id_koridor'] : (int)($koridors[0]['id_koridor'] ?? 0);

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verify_csrf();
    $action = $_POST['action'] ?? '';
    $idKoridor = (int)($_POST['id_koridor'] ?? $selectedKoridor);

    try {
        if ($action === 'add') {
            $idHalte = (int)($_POST['id_halte'] ?? 0);
            $urutan = max(1, (int)($_POST['urutan_halte'] ?? 1));
            $estimasi = max(0, (int)($_POST['estimasi_menit_dari_awal'] ?? 0));

            $stmt = $pdo->prepare('INSERT INTO rute_halte (id_koridor, id_halte, urutan_halte, estimasi_menit_dari_awal) VALUES (?, ?, ?, ?)');
            $stmt->execute([$idKoridor, $idHalte, $urutan, $estimasi]);
            set_flash('success', 'Halte berhasil ditambahkan ke rute koridor.');
        } elseif ($action === 'update') {
            $idRute = (int)($_POST['id_rute_halte'] ?? 0);
            $urutan = max(1, (int)($_POST['urutan_halte'] ?? 1));
            $estimasi = max(0, (int)($_POST['estimasi_menit_dari_awal'] ?? 0));

            $stmt = $pdo->prepare('UPDATE rute_halte SET urutan_halte = ?, estimasi_menit_dari_awal = ? WHERE id_rute_halte = ?');
            $stmt->execute([$urutan, $estimasi, $idRute]);
            set_flash('success', 'Urutan dan estimasi waktu rute diperbarui.');
        } elseif ($action === 'delete') {
            $idRute = (int)($_POST['id_rute_halte'] ?? 0);
            $stmt = $pdo->prepare('DELETE FROM rute_halte WHERE id_rute_halte = ?');
            $stmt->execute([$idRute]);
            set_flash('success', 'Titik halte dihapus dari rute koridor.');
        }
    } catch (PDOException $e) {
        set_flash('danger', friendly_pdo_error($e));
    }
    redirect_to('admin/rute_halte.php?id_koridor=' . $idKoridor);
}

$stmtRute = $pdo->prepare("
    SELECT rh.*, h.kode_halte, h.nama_halte, h.kecamatan
    FROM rute_halte rh
    JOIN halte h ON rh.id_halte = h.id_halte
    WHERE rh.id_koridor = ?
    ORDER BY rh.urutan_halte ASC
");
$stmtRute->execute([$selectedKoridor]);
$rutes = $stmtRute->fetchAll();

$nextUrutan = empty($rutes) ? 1 : ((int)end($rutes)['urutan_halte'] + 1);
$nextEstimasi = empty($rutes) ? 0 : ((int)end($rutes)['estimasi_menit_dari_awal'] + 10);

$pageTitle = 'Pemetaan Rute-Halte';
$isAdminPage = true;
require dirname(__DIR__) . '/includes/header.php';
?>

<div class="page-header">
    <div>
        <h1>Pemetaan Rute-Halte (Relasi M:N)</h1>
        <p class="page-subtitle">Atur urutan halte dan estimasi waktu tempuh dari titik awal untuk setiap koridor. Data ini dipakai oleh Stored Procedure <span class="mono">sp_generate_log_jadwal</span>.</p>
    </div>
</div>

<div class="card">
    <form method="get" class="filter-bar" style="margin-bottom: 0;">
        <div class="form-group" style="max-width: 480px;">
            <label for="id_koridor">Pilih Koridor untuk Dikelola</label>
            <select name="id_koridor" id="id_koridor" onchange="this.form.submit()">
                <?php foreach ($koridors as $k): ?>
                    <option value="<?= (int)$k['id_koridor'] ?>" <?= (int)$k['id_koridor'] === $selectedKoridor ? 'selected' : '' ?>>
                        <?= e($k['kode_koridor']) ?> — <?= e($k['nama_koridor']) ?>
                    </option>
                <?php endforeach; ?>
            </select>
        </div>
    </form>
</div>

<div class="card">
    <h2 class="card-title">Tambah Titik Halte ke Koridor</h2>
    <form method="post">
        <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
        <input type="hidden" name="action" value="add">
        <input type="hidden" name="id_koridor" value="<?= $selectedKoridor ?>">
        <div class="form-grid">
            <div class="form-group">
                <label>Halte</label>
                <select name="id_halte" required>
                    <?php foreach ($haltes as $h): ?>
                        <option value="<?= (int)$h['id_halte'] ?>"><?= e($h['kode_halte']) ?> — <?= e($h['nama_halte']) ?></option>
                    <?php endforeach; ?>
                </select>
            </div>
            <div class="form-group">
                <label>Urutan Halte</label>
                <input type="number" name="urutan_halte" min="1" required value="<?= $nextUrutan ?>">
            </div>
            <div class="form-group">
                <label>Estimasi Menit dari Titik Awal</label>
                <input type="number" name="estimasi_menit_dari_awal" min="0" required value="<?= $nextEstimasi ?>">
            </div>
        </div>
        <div style="margin-top: 14px;">
            <button type="submit" class="btn btn-primary">+ Tambah ke Rute</button>
        </div>
    </form>
</div>

<div class="card">
    <h2 class="card-title">Urutan Halte pada Koridor Terpilih</h2>
    <div class="table-wrap">
        <table>
            <thead>
                <tr>
                    <th>Urutan</th>
                    <th>Kode Halte</th>
                    <th>Nama Halte</th>
                    <th>Kecamatan</th>
                    <th>Estimasi (Menit)</th>
                    <th>Aksi</th>
                </tr>
            </thead>
            <tbody>
                <?php if (empty($rutes)): ?>
                    <tr><td colspan="6" class="text-center muted">Belum ada halte dipetakan untuk koridor ini.</td></tr>
                <?php else: ?>
                    <?php foreach ($rutes as $rt): ?>
                    <tr>
                        <form method="post">
                            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                            <input type="hidden" name="action" value="update">
                            <input type="hidden" name="id_koridor" value="<?= $selectedKoridor ?>">
                            <input type="hidden" name="id_rute_halte" value="<?= (int)$rt['id_rute_halte'] ?>">
                            <td style="width: 90px;">
                                <input type="number" name="urutan_halte" min="1" value="<?= (int)$rt['urutan_halte'] ?>">
                            </td>
                            <td class="mono"><strong><?= e($rt['kode_halte']) ?></strong></td>
                            <td><?= e($rt['nama_halte']) ?></td>
                            <td><?= e($rt['kecamatan']) ?></td>
                            <td style="width: 130px;">
                                <input type="number" name="estimasi_menit_dari_awal" min="0" value="<?= (int)$rt['estimasi_menit_dari_awal'] ?>">
                            </td>
                            <td>
                                <div class="actions-row">
                                    <button type="submit" class="btn btn-primary btn-sm">Simpan</button>
                        </form>
                                    <form method="post" onsubmit="return confirm('Hapus halte ini dari rute koridor?');" style="display:inline;">
                                        <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                                        <input type="hidden" name="action" value="delete">
                                        <input type="hidden" name="id_koridor" value="<?= $selectedKoridor ?>">
                                        <input type="hidden" name="id_rute_halte" value="<?= (int)$rt['id_rute_halte'] ?>">
                                        <button type="submit" class="btn btn-danger btn-sm">Hapus</button>
                                    </form>
                                </div>
                            </td>
                    </tr>
                    <?php endforeach; ?>
                <?php endif; ?>
            </tbody>
        </table>
    </div>
</div>

<?php require dirname(__DIR__) . '/includes/footer.php'; ?>

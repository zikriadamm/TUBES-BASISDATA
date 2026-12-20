<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config/auth.php';
require_admin();

$pdo = get_db();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verify_csrf();
    $action = $_POST['action'] ?? '';

    try {
        if ($action === 'save') {
            $id = (int)($_POST['id_koridor'] ?? 0);
            $kode = strtoupper(trim($_POST['kode_koridor'] ?? ''));
            $nama = trim($_POST['nama_koridor'] ?? '');
            $awal = trim($_POST['titik_awal'] ?? '');
            $akhir = trim($_POST['titik_akhir'] ?? '');
            $tarif = max(0, (int)($_POST['tarif_rp'] ?? 5000));
            $status = $_POST['status_koridor'] ?? 'Aktif';

            if ($kode === '' || $nama === '' || $awal === '' || $akhir === '') {
                set_flash('danger', 'Semua kolom koridor wajib diisi.');
            } elseif ($id > 0) {
                $stmt = $pdo->prepare('UPDATE koridor SET kode_koridor=?, nama_koridor=?, titik_awal=?, titik_akhir=?, tarif_rp=?, status_koridor=? WHERE id_koridor=?');
                $stmt->execute([$kode, $nama, $awal, $akhir, $tarif, $status, $id]);
                set_flash('success', 'Data koridor berhasil diperbarui.');
            } else {
                $stmt = $pdo->prepare('INSERT INTO koridor (kode_koridor, nama_koridor, titik_awal, titik_akhir, tarif_rp, status_koridor) VALUES (?, ?, ?, ?, ?, ?)');
                $stmt->execute([$kode, $nama, $awal, $akhir, $tarif, $status]);
                set_flash('success', 'Koridor baru berhasil ditambahkan.');
            }
        } elseif ($action === 'delete') {
            $id = (int)($_POST['id_koridor'] ?? 0);
            $stmt = $pdo->prepare('DELETE FROM koridor WHERE id_koridor = ?');
            $stmt->execute([$id]);
            set_flash('success', 'Koridor berhasil dihapus.');
        }
    } catch (PDOException $e) {
        set_flash('danger', friendly_pdo_error($e));
    }
    redirect_to('admin/koridor.php');
}

$editRow = null;
if (isset($_GET['edit'])) {
    $stmt = $pdo->prepare('SELECT * FROM koridor WHERE id_koridor = ?');
    $stmt->execute([(int)$_GET['edit']]);
    $editRow = $stmt->fetch() ?: null;
}

$rows = $pdo->query("
    SELECT k.*, COUNT(rh.id_rute_halte) AS jumlah_halte
    FROM koridor k
    LEFT JOIN rute_halte rh ON rh.id_koridor = k.id_koridor
    GROUP BY k.id_koridor
    ORDER BY k.kode_koridor ASC
")->fetchAll();

$pageTitle = 'Data Koridor';
$isAdminPage = true;
require dirname(__DIR__) . '/includes/header.php';
?>

<div class="page-header">
    <div>
        <h1>Manajemen Data Koridor</h1>
        <p class="page-subtitle">Kelola jalur layanan bus Trans Palu beserta tarif standar dan status operasinya.</p>
    </div>
</div>

<div class="card">
    <h2 class="card-title"><?= $editRow ? 'Ubah Data Koridor' : 'Tambah Koridor Baru' ?></h2>
    <form method="post">
        <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
        <input type="hidden" name="action" value="save">
        <input type="hidden" name="id_koridor" value="<?= (int)($editRow['id_koridor'] ?? 0) ?>">

        <div class="form-grid">
            <div class="form-group">
                <label>Kode Koridor</label>
                <input type="text" name="kode_koridor" required maxlength="10" placeholder="K4" value="<?= e($editRow['kode_koridor'] ?? '') ?>">
            </div>
            <div class="form-group">
                <label>Nama Koridor</label>
                <input type="text" name="nama_koridor" required maxlength="120" value="<?= e($editRow['nama_koridor'] ?? '') ?>">
            </div>
            <div class="form-group">
                <label>Titik Awal</label>
                <input type="text" name="titik_awal" required maxlength="100" value="<?= e($editRow['titik_awal'] ?? '') ?>">
            </div>
            <div class="form-group">
                <label>Titik Akhir</label>
                <input type="text" name="titik_akhir" required maxlength="100" value="<?= e($editRow['titik_akhir'] ?? '') ?>">
            </div>
            <div class="form-group">
                <label>Tarif (Rp)</label>
                <input type="number" name="tarif_rp" required min="0" step="500" value="<?= (int)($editRow['tarif_rp'] ?? 5000) ?>">
            </div>
            <div class="form-group">
                <label>Status</label>
                <select name="status_koridor">
                    <?php foreach (['Aktif', 'Nonaktif'] as $st): ?>
                        <option value="<?= $st ?>" <?= ($editRow['status_koridor'] ?? 'Aktif') === $st ? 'selected' : '' ?>><?= $st ?></option>
                    <?php endforeach; ?>
                </select>
            </div>
        </div>

        <div class="actions-row" style="margin-top: 14px;">
            <button type="submit" class="btn btn-primary"><?= $editRow ? 'Simpan Perubahan' : 'Tambah Koridor' ?></button>
            <?php if ($editRow): ?>
                <a href="<?= e(base_url('admin/koridor.php')) ?>" class="btn btn-outline">Batal Ubah</a>
            <?php endif; ?>
        </div>
    </form>
</div>

<div class="card">
    <h2 class="card-title">Daftar Koridor</h2>
    <div class="table-wrap">
        <table>
            <thead>
                <tr>
                    <th>Kode</th>
                    <th>Nama Koridor</th>
                    <th>Titik Awal &rarr; Akhir</th>
                    <th class="text-center">Jumlah Halte</th>
                    <th>Tarif</th>
                    <th>Status</th>
                    <th>Aksi</th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($rows as $r): ?>
                <tr>
                    <td class="mono"><strong><?= e($r['kode_koridor']) ?></strong></td>
                    <td><strong><?= e($r['nama_koridor']) ?></strong></td>
                    <td><?= e($r['titik_awal']) ?> &rarr; <?= e($r['titik_akhir']) ?></td>
                    <td class="text-center">
                        <a href="<?= e(base_url('admin/rute_halte.php?id_koridor=' . $r['id_koridor'])) ?>">
                            <strong><?= (int)$r['jumlah_halte'] ?> Halte</strong>
                        </a>
                    </td>
                    <td><?= e(format_rupiah((int)$r['tarif_rp'])) ?></td>
                    <td><?= badge_status($r['status_koridor']) ?></td>
                    <td>
                        <div class="actions-row">
                            <a href="<?= e(base_url('admin/rute_halte.php?id_koridor=' . $r['id_koridor'])) ?>" class="btn btn-outline btn-sm">Atur Rute</a>
                            <a href="<?= e(base_url('admin/koridor.php?edit=' . $r['id_koridor'])) ?>" class="btn btn-outline btn-sm">Ubah</a>
                            <form method="post" onsubmit="return confirm('Yakin ingin menghapus koridor ini?');" style="display:inline;">
                                <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                                <input type="hidden" name="action" value="delete">
                                <input type="hidden" name="id_koridor" value="<?= (int)$r['id_koridor'] ?>">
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

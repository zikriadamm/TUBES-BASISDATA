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
            $id = (int)($_POST['id_halte'] ?? 0);
            $kode = strtoupper(trim($_POST['kode_halte'] ?? ''));
            $nama = trim($_POST['nama_halte'] ?? '');
            $alamat = trim($_POST['alamat'] ?? '');
            $kecamatan = trim($_POST['kecamatan'] ?? '');
            $fasilitas = trim($_POST['fasilitas'] ?? '-');
            $status = $_POST['status_halte'] ?? 'Aktif';

            if ($kode === '' || $nama === '' || $alamat === '' || $kecamatan === '') {
                set_flash('danger', 'Kode, Nama Halte, Alamat, dan Kecamatan wajib diisi.');
            } elseif ($id > 0) {
                $stmt = $pdo->prepare('UPDATE halte SET kode_halte=?, nama_halte=?, alamat=?, kecamatan=?, fasilitas=?, status_halte=? WHERE id_halte=?');
                $stmt->execute([$kode, $nama, $alamat, $kecamatan, $fasilitas ?: '-', $status, $id]);
                set_flash('success', 'Data halte berhasil diperbarui.');
            } else {
                $stmt = $pdo->prepare('INSERT INTO halte (kode_halte, nama_halte, alamat, kecamatan, fasilitas, status_halte) VALUES (?, ?, ?, ?, ?, ?)');
                $stmt->execute([$kode, $nama, $alamat, $kecamatan, $fasilitas ?: '-', $status]);
                set_flash('success', 'Halte baru berhasil ditambahkan.');
            }
        } elseif ($action === 'delete') {
            $id = (int)($_POST['id_halte'] ?? 0);
            $stmt = $pdo->prepare('DELETE FROM halte WHERE id_halte = ?');
            $stmt->execute([$id]);
            set_flash('success', 'Data halte berhasil dihapus.');
        }
    } catch (PDOException $e) {
        set_flash('danger', friendly_pdo_error($e));
    }
    redirect_to('admin/halte.php');
}

$editRow = null;
if (isset($_GET['edit'])) {
    $stmt = $pdo->prepare('SELECT * FROM halte WHERE id_halte = ?');
    $stmt->execute([(int)$_GET['edit']]);
    $editRow = $stmt->fetch() ?: null;
}

$q = trim($_GET['q'] ?? '');
if ($q !== '') {
    $stmt = $pdo->prepare('SELECT * FROM halte WHERE kode_halte LIKE ? OR nama_halte LIKE ? OR kecamatan LIKE ? ORDER BY kode_halte ASC');
    $like = '%' . $q . '%';
    $stmt->execute([$like, $like, $like]);
    $rows = $stmt->fetchAll();
} else {
    $rows = $pdo->query('SELECT * FROM halte ORDER BY kode_halte ASC')->fetchAll();
}

$pageTitle = 'Data Halte';
$isAdminPage = true;
require dirname(__DIR__) . '/includes/header.php';
?>

<div class="page-header">
    <div>
        <h1>Manajemen Data Halte</h1>
        <p class="page-subtitle">Kelola titik halte Trans Palu beserta alamat, kecamatan, dan fasilitasnya.</p>
    </div>
</div>

<div class="card">
    <h2 class="card-title"><?= $editRow ? 'Ubah Data Halte' : 'Tambah Halte Baru' ?></h2>
    <form method="post">
        <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
        <input type="hidden" name="action" value="save">
        <input type="hidden" name="id_halte" value="<?= (int)($editRow['id_halte'] ?? 0) ?>">

        <div class="form-grid">
            <div class="form-group">
                <label>Kode Halte</label>
                <input type="text" name="kode_halte" required maxlength="10" placeholder="misal HLT-13" value="<?= e($editRow['kode_halte'] ?? '') ?>">
            </div>
            <div class="form-group">
                <label>Nama Halte</label>
                <input type="text" name="nama_halte" required maxlength="100" placeholder="Halte ..." value="<?= e($editRow['nama_halte'] ?? '') ?>">
            </div>
            <div class="form-group">
                <label>Kecamatan</label>
                <input type="text" name="kecamatan" required maxlength="60" placeholder="Mantikulore / Palu Timur" value="<?= e($editRow['kecamatan'] ?? '') ?>">
            </div>
            <div class="form-group">
                <label>Status Halte</label>
                <select name="status_halte">
                    <?php foreach (['Aktif', 'Perbaikan', 'Nonaktif'] as $st): ?>
                        <option value="<?= $st ?>" <?= ($editRow['status_halte'] ?? 'Aktif') === $st ? 'selected' : '' ?>><?= $st ?></option>
                    <?php endforeach; ?>
                </select>
            </div>
            <div class="form-group" style="grid-column: span 2;">
                <label>Alamat Lengkap</label>
                <input type="text" name="alamat" required maxlength="180" value="<?= e($editRow['alamat'] ?? '') ?>">
            </div>
            <div class="form-group" style="grid-column: span 2;">
                <label>Fasilitas</label>
                <input type="text" name="fasilitas" maxlength="180" placeholder="Shelter, Kursi, Penerangan, Papan Rute" value="<?= e($editRow['fasilitas'] ?? '') ?>">
            </div>
        </div>

        <div class="actions-row" style="margin-top: 14px;">
            <button type="submit" class="btn btn-primary"><?= $editRow ? 'Simpan Perubahan' : 'Tambah Halte' ?></button>
            <?php if ($editRow): ?>
                <a href="<?= e(base_url('admin/halte.php')) ?>" class="btn btn-outline">Batal Ubah</a>
            <?php endif; ?>
        </div>
    </form>
</div>

<div class="card">
    <div class="page-header" style="margin-bottom: 12px;">
        <h2 class="card-title" style="border: none; padding: 0; margin: 0;">Daftar Halte (<?= count($rows) ?>)</h2>
        <form method="get" class="actions-row">
            <input type="text" name="q" placeholder="Cari kode, nama, atau kecamatan..." value="<?= e($q) ?>" style="width: 240px;">
            <button type="submit" class="btn btn-outline btn-sm">Cari</button>
            <?php if ($q !== ''): ?>
                <a href="<?= e(base_url('admin/halte.php')) ?>" class="btn btn-outline btn-sm">Reset</a>
            <?php endif; ?>
        </form>
    </div>

    <div class="table-wrap">
        <table>
            <thead>
                <tr>
                    <th>Kode</th>
                    <th>Nama Halte</th>
                    <th>Alamat</th>
                    <th>Kecamatan</th>
                    <th>Fasilitas</th>
                    <th>Status</th>
                    <th>Aksi</th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($rows as $r): ?>
                <tr>
                    <td class="mono"><strong><?= e($r['kode_halte']) ?></strong></td>
                    <td><strong><?= e($r['nama_halte']) ?></strong></td>
                    <td><?= e($r['alamat']) ?></td>
                    <td><?= e($r['kecamatan']) ?></td>
                    <td class="muted"><?= e($r['fasilitas']) ?></td>
                    <td><?= badge_status($r['status_halte']) ?></td>
                    <td>
                        <div class="actions-row">
                            <a href="<?= e(base_url('admin/halte.php?edit=' . $r['id_halte'])) ?>" class="btn btn-outline btn-sm">Ubah</a>
                            <form method="post" onsubmit="return confirm('Yakin ingin menghapus halte ini?');" style="display:inline;">
                                <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                                <input type="hidden" name="action" value="delete">
                                <input type="hidden" name="id_halte" value="<?= (int)$r['id_halte'] ?>">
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

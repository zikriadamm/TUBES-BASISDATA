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
            $id = (int)($_POST['id_sopir'] ?? 0);
            $noSim = strtoupper(trim($_POST['no_sim'] ?? ''));
            $nama = trim($_POST['nama_sopir'] ?? '');
            $noHp = trim($_POST['no_hp'] ?? '');
            $status = $_POST['status_sopir'] ?? 'Aktif';

            if ($noSim === '' || $nama === '' || $noHp === '') {
                set_flash('danger', 'No. SIM, Nama Sopir, dan No. HP wajib diisi.');
            } elseif ($id > 0) {
                $stmt = $pdo->prepare('UPDATE sopir SET no_sim=?, nama_sopir=?, no_hp=?, status_sopir=? WHERE id_sopir=?');
                $stmt->execute([$noSim, $nama, $noHp, $status, $id]);
                set_flash('success', 'Data sopir berhasil diperbarui.');
            } else {
                $stmt = $pdo->prepare('INSERT INTO sopir (no_sim, nama_sopir, no_hp, status_sopir) VALUES (?, ?, ?, ?)');
                $stmt->execute([$noSim, $nama, $noHp, $status]);
                set_flash('success', 'Data sopir baru berhasil ditambahkan.');
            }
        } elseif ($action === 'delete') {
            $id = (int)($_POST['id_sopir'] ?? 0);
            $stmt = $pdo->prepare('DELETE FROM sopir WHERE id_sopir = ?');
            $stmt->execute([$id]);
            set_flash('success', 'Data sopir berhasil dihapus.');
        }
    } catch (PDOException $e) {
        set_flash('danger', friendly_pdo_error($e));
    }
    redirect_to('admin/sopir.php');
}

$editRow = null;
if (isset($_GET['edit'])) {
    $stmt = $pdo->prepare('SELECT * FROM sopir WHERE id_sopir = ?');
    $stmt->execute([(int)$_GET['edit']]);
    $editRow = $stmt->fetch() ?: null;
}

$rows = $pdo->query('SELECT * FROM sopir ORDER BY nama_sopir ASC')->fetchAll();

$pageTitle = 'Data Sopir';
$isAdminPage = true;
require dirname(__DIR__) . '/includes/header.php';
?>

<div class="page-header">
    <div>
        <h1>Manajemen Data Sopir</h1>
        <p class="page-subtitle">Kelola data pengemudi bus Trans Palu beserta nomor SIM dan status tugas.</p>
    </div>
</div>

<div class="card">
    <h2 class="card-title"><?= $editRow ? 'Ubah Data Sopir' : 'Tambah Sopir Baru' ?></h2>
    <form method="post">
        <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
        <input type="hidden" name="action" value="save">
        <input type="hidden" name="id_sopir" value="<?= (int)($editRow['id_sopir'] ?? 0) ?>">

        <div class="form-grid">
            <div class="form-group">
                <label>No. SIM</label>
                <input type="text" name="no_sim" required maxlength="25" placeholder="SIM-B2-720107" value="<?= e($editRow['no_sim'] ?? '') ?>">
            </div>
            <div class="form-group">
                <label>Nama Lengkap Sopir</label>
                <input type="text" name="nama_sopir" required maxlength="80" value="<?= e($editRow['nama_sopir'] ?? '') ?>">
            </div>
            <div class="form-group">
                <label>No. HP</label>
                <input type="text" name="no_hp" required maxlength="20" placeholder="0812xxxxxxxx" value="<?= e($editRow['no_hp'] ?? '') ?>">
            </div>
            <div class="form-group">
                <label>Status Sopir</label>
                <select name="status_sopir">
                    <?php foreach (['Aktif', 'Cuti', 'Nonaktif'] as $st): ?>
                        <option value="<?= $st ?>" <?= ($editRow['status_sopir'] ?? 'Aktif') === $st ? 'selected' : '' ?>><?= $st ?></option>
                    <?php endforeach; ?>
                </select>
            </div>
        </div>

        <div class="actions-row" style="margin-top: 14px;">
            <button type="submit" class="btn btn-primary"><?= $editRow ? 'Simpan Perubahan' : 'Tambah Sopir' ?></button>
            <?php if ($editRow): ?>
                <a href="<?= e(base_url('admin/sopir.php')) ?>" class="btn btn-outline">Batal Ubah</a>
            <?php endif; ?>
        </div>
    </form>
</div>

<div class="card">
    <h2 class="card-title">Daftar Sopir (<?= count($rows) ?>)</h2>
    <div class="table-wrap">
        <table>
            <thead>
                <tr>
                    <th>No. SIM</th>
                    <th>Nama Sopir</th>
                    <th>No. HP</th>
                    <th>Status</th>
                    <th>Aksi</th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($rows as $r): ?>
                <tr>
                    <td class="mono"><strong><?= e($r['no_sim']) ?></strong></td>
                    <td><?= e($r['nama_sopir']) ?></td>
                    <td class="mono"><?= e($r['no_hp']) ?></td>
                    <td><?= badge_status($r['status_sopir']) ?></td>
                    <td>
                        <div class="actions-row">
                            <a href="<?= e(base_url('admin/sopir.php?edit=' . $r['id_sopir'])) ?>" class="btn btn-outline btn-sm">Ubah</a>
                            <form method="post" onsubmit="return confirm('Yakin ingin menghapus data sopir ini?');" style="display:inline;">
                                <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                                <input type="hidden" name="action" value="delete">
                                <input type="hidden" name="id_sopir" value="<?= (int)$r['id_sopir'] ?>">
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

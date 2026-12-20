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
            $id = (int)($_POST['id_bus'] ?? 0);
            $nopol = strtoupper(trim($_POST['no_polisi'] ?? ''));
            $lambung = strtoupper(trim($_POST['kode_lambung'] ?? ''));
            $kapasitas = max(10, (int)($_POST['kapasitas'] ?? 30));
            $tahun = (int)($_POST['tahun_operasi'] ?? date('Y'));
            $status = $_POST['status_bus'] ?? 'Aktif';

            if ($nopol === '' || $lambung === '') {
                set_flash('danger', 'No. Polisi dan Kode Lambung wajib diisi.');
            } elseif ($id > 0) {
                $stmt = $pdo->prepare('UPDATE armada_bus SET no_polisi=?, kode_lambung=?, kapasitas=?, tahun_operasi=?, status_bus=? WHERE id_bus=?');
                $stmt->execute([$nopol, $lambung, $kapasitas, $tahun, $status, $id]);
                set_flash('success', 'Data armada bus berhasil diperbarui.');
            } else {
                $stmt = $pdo->prepare('INSERT INTO armada_bus (no_polisi, kode_lambung, kapasitas, tahun_operasi, status_bus) VALUES (?, ?, ?, ?, ?)');
                $stmt->execute([$nopol, $lambung, $kapasitas, $tahun, $status]);
                set_flash('success', 'Armada bus baru berhasil ditambahkan.');
            }
        } elseif ($action === 'delete') {
            $id = (int)($_POST['id_bus'] ?? 0);
            $stmt = $pdo->prepare('DELETE FROM armada_bus WHERE id_bus = ?');
            $stmt->execute([$id]);
            set_flash('success', 'Data armada bus berhasil dihapus.');
        }
    } catch (PDOException $e) {
        set_flash('danger', friendly_pdo_error($e));
    }
    redirect_to('admin/armada.php');
}

$editRow = null;
if (isset($_GET['edit'])) {
    $stmt = $pdo->prepare('SELECT * FROM armada_bus WHERE id_bus = ?');
    $stmt->execute([(int)$_GET['edit']]);
    $editRow = $stmt->fetch() ?: null;
}

$rows = $pdo->query('SELECT * FROM armada_bus ORDER BY kode_lambung ASC')->fetchAll();

$pageTitle = 'Armada Bus';
$isAdminPage = true;
require dirname(__DIR__) . '/includes/header.php';
?>

<div class="page-header">
    <div>
        <h1>Manajemen Armada Bus</h1>
        <p class="page-subtitle">Kelola data kendaraan Trans Palu, kapasitas kursi, dan status kelaikan.</p>
    </div>
</div>

<div class="card">
    <h2 class="card-title"><?= $editRow ? 'Ubah Data Armada' : 'Tambah Armada Baru' ?></h2>
    <form method="post">
        <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
        <input type="hidden" name="action" value="save">
        <input type="hidden" name="id_bus" value="<?= (int)($editRow['id_bus'] ?? 0) ?>">

        <div class="form-grid">
            <div class="form-group">
                <label>Kode Lambung</label>
                <input type="text" name="kode_lambung" required maxlength="15" placeholder="TP-07" value="<?= e($editRow['kode_lambung'] ?? '') ?>">
            </div>
            <div class="form-group">
                <label>No. Polisi</label>
                <input type="text" name="no_polisi" required maxlength="15" placeholder="DN 7017 AU" value="<?= e($editRow['no_polisi'] ?? '') ?>">
            </div>
            <div class="form-group">
                <label>Kapasitas (Kursi)</label>
                <input type="number" name="kapasitas" required min="10" max="120" value="<?= (int)($editRow['kapasitas'] ?? 30) ?>">
            </div>
            <div class="form-group">
                <label>Tahun Operasi</label>
                <input type="number" name="tahun_operasi" required min="2010" max="2035" value="<?= (int)($editRow['tahun_operasi'] ?? date('Y')) ?>">
            </div>
            <div class="form-group">
                <label>Status Bus</label>
                <select name="status_bus">
                    <?php foreach (['Aktif', 'Perawatan', 'Nonaktif'] as $st): ?>
                        <option value="<?= $st ?>" <?= ($editRow['status_bus'] ?? 'Aktif') === $st ? 'selected' : '' ?>><?= $st ?></option>
                    <?php endforeach; ?>
                </select>
            </div>
        </div>

        <div class="actions-row" style="margin-top: 14px;">
            <button type="submit" class="btn btn-primary"><?= $editRow ? 'Simpan Perubahan' : 'Tambah Armada' ?></button>
            <?php if ($editRow): ?>
                <a href="<?= e(base_url('admin/armada.php')) ?>" class="btn btn-outline">Batal Ubah</a>
            <?php endif; ?>
        </div>
    </form>
</div>

<div class="card">
    <h2 class="card-title">Daftar Armada Bus (<?= count($rows) ?>)</h2>
    <div class="table-wrap">
        <table>
            <thead>
                <tr>
                    <th>Kode Lambung</th>
                    <th>No. Polisi</th>
                    <th class="text-center">Kapasitas</th>
                    <th class="text-center">Tahun</th>
                    <th>Status</th>
                    <th>Aksi</th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($rows as $r): ?>
                <tr>
                    <td class="mono"><strong><?= e($r['kode_lambung']) ?></strong></td>
                    <td class="mono"><?= e($r['no_polisi']) ?></td>
                    <td class="text-center"><?= (int)$r['kapasitas'] ?> Kursi</td>
                    <td class="text-center"><?= e((string)$r['tahun_operasi']) ?></td>
                    <td><?= badge_status($r['status_bus']) ?></td>
                    <td>
                        <div class="actions-row">
                            <a href="<?= e(base_url('admin/armada.php?edit=' . $r['id_bus'])) ?>" class="btn btn-outline btn-sm">Ubah</a>
                            <form method="post" onsubmit="return confirm('Yakin ingin menghapus armada ini?');" style="display:inline;">
                                <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                                <input type="hidden" name="action" value="delete">
                                <input type="hidden" name="id_bus" value="<?= (int)$r['id_bus'] ?>">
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

<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config/auth.php';
require_admin();

$pdo = get_db();

$filterJadwal = isset($_REQUEST['id_jadwal']) ? (int)$_REQUEST['id_jadwal'] : 0;
$filterTanggal = $_REQUEST['tanggal'] ?? '';
$filterStatus = $_REQUEST['status'] ?? '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verify_csrf();
    $action = $_POST['action'] ?? '';
    $idLog = (int)($_POST['id_log'] ?? 0);

    try {
        if ($action === 'arrive_now') {
            $stmt = $pdo->prepare("UPDATE log_kedatangan SET waktu_aktual = NOW(), catatan = COALESCE(NULLIF(catatan, ''), 'Tercatat tiba via tombol cepat') WHERE id_log = ?");
            $stmt->execute([$idLog]);
            set_flash('success', 'Kedatangan bus dicatat pada waktu sekarang. Trigger MySQL otomatis menghitung selisih menit & status ketepatan.');
        } elseif ($action === 'update_manual') {
            $waktuRaw = trim($_POST['waktu_aktual'] ?? '');
            $waktuDb = $waktuRaw !== '' ? str_replace('T', ' ', $waktuRaw) . (strlen($waktuRaw) === 16 ? ':00' : '') : null;
            $catatan = trim($_POST['catatan'] ?? '');
            $stmt = $pdo->prepare('UPDATE log_kedatangan SET waktu_aktual = ?, catatan = ? WHERE id_log = ?');
            $stmt->execute([$waktuDb, $catatan !== '' ? $catatan : null, $idLog]);
            set_flash('success', 'Log kedatangan diperbarui. Trigger MySQL otomatis menyinkronkan status ketepatan.');
        }
    } catch (PDOException $e) {
        set_flash('danger', friendly_pdo_error($e));
    }

    $qs = http_build_query(array_filter([
        'id_jadwal' => $_POST['redirect_jadwal'] ?? '',
        'tanggal'   => $_POST['redirect_tanggal'] ?? '',
        'status'    => $_POST['redirect_status'] ?? '',
    ], fn($v) => $v !== ''));
    redirect_to('admin/log_kedatangan.php' . ($qs !== '' ? '?' . $qs : ''));
}

$jadwalList = $pdo->query("
    SELECT jp.id_jadwal, jp.tanggal_operasi, jp.jam_berangkat, k.kode_koridor, ab.kode_lambung
    FROM jadwal_perjalanan jp
    JOIN koridor k ON jp.id_koridor = k.id_koridor
    JOIN armada_bus ab ON jp.id_bus = ab.id_bus
    ORDER BY jp.tanggal_operasi DESC, jp.jam_berangkat DESC
")->fetchAll();

$sql = "SELECT * FROM v_papan_halte WHERE 1=1";
$params = [];

if ($filterJadwal > 0) {
    $sql .= " AND id_jadwal = ?";
    $params[] = $filterJadwal;
}
if ($filterTanggal !== '') {
    $sql .= " AND tanggal_operasi = ?";
    $params[] = $filterTanggal;
}
if ($filterStatus !== '') {
    $sql .= " AND status_ketepatan = ?";
    $params[] = $filterStatus;
}
$sql .= " ORDER BY tanggal_operasi DESC, id_jadwal DESC, urutan_halte ASC";

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$logs = $stmt->fetchAll();

$pageTitle = 'Log Kedatangan Bus';
$isAdminPage = true;
require dirname(__DIR__) . '/includes/header.php';
?>

<div class="page-header">
    <div>
        <h1>Pencatatan Log Kedatangan Bus</h1>
        <p class="page-subtitle">Gunakan tombol <strong>Tiba Sekarang</strong> atau ubah jam aktual manual. Trigger <span class="mono">trg_log_kedatangan_bu</span> otomatis menghitung selisih &amp; status (toleransi &le; 5 menit = Tepat Waktu).</p>
    </div>
</div>

<div class="card">
    <form method="get" class="filter-bar" style="margin-bottom: 0;">
        <div class="form-group">
            <label>Filter Jadwal Trip</label>
            <select name="id_jadwal">
                <option value="0">Semua Jadwal</option>
                <?php foreach ($jadwalList as $jl): ?>
                    <option value="<?= (int)$jl['id_jadwal'] ?>" <?= (int)$jl['id_jadwal'] === $filterJadwal ? 'selected' : '' ?>>
                        #<?= (int)$jl['id_jadwal'] ?> | <?= e($jl['tanggal_operasi']) ?> <?= e(substr($jl['jam_berangkat'], 0, 5)) ?> (<?= e($jl['kode_koridor']) ?> / <?= e($jl['kode_lambung']) ?>)
                    </option>
                <?php endforeach; ?>
            </select>
        </div>
        <div class="form-group">
            <label>Tanggal Operasi</label>
            <input type="date" name="tanggal" value="<?= e($filterTanggal) ?>">
        </div>
        <div class="form-group">
            <label>Status Ketepatan</label>
            <select name="status">
                <option value="">Semua Status</option>
                <?php foreach (['Terjadwal', 'Lebih Awal', 'Tepat Waktu', 'Terlambat'] as $st): ?>
                    <option value="<?= $st ?>" <?= $filterStatus === $st ? 'selected' : '' ?>><?= $st ?></option>
                <?php endforeach; ?>
            </select>
        </div>
        <div class="actions-row">
            <button type="submit" class="btn btn-primary">Terapkan Filter</button>
            <a href="<?= e(base_url('admin/log_kedatangan.php')) ?>" class="btn btn-outline">Reset</a>
        </div>
    </form>
</div>

<div class="card">
    <h2 class="card-title">Daftar Log Kedatangan (<?= count($logs) ?> Baris)</h2>
    <div class="table-wrap">
        <table>
            <thead>
                <tr>
                    <th>Jadwal / Koridor</th>
                    <th>Halte</th>
                    <th>Rencana Tiba</th>
                    <th>Input Waktu Aktual &amp; Catatan</th>
                    <th>Selisih</th>
                    <th>Status</th>
                    <th>Aksi Cepat</th>
                </tr>
            </thead>
            <tbody>
                <?php if (empty($logs)): ?>
                    <tr><td colspan="7" class="text-center muted">Tidak ada log kedatangan untuk filter yang dipilih.</td></tr>
                <?php else: ?>
                    <?php foreach ($logs as $lg): ?>
                    <?php $dtVal = $lg['waktu_aktual'] ? date('Y-m-d\TH:i', strtotime($lg['waktu_aktual'])) : ''; ?>
                    <tr>
                        <td>
                            <span class="mono"><strong>#<?= (int)$lg['id_jadwal'] ?> (<?= e($lg['kode_koridor']) ?>)</strong></span><br>
                            <span class="muted"><?= e($lg['kode_lambung']) ?> &bull; <?= e($lg['tanggal_operasi']) ?></span>
                        </td>
                        <td>
                            <strong>#<?= e((string)$lg['urutan_halte']) ?> <?= e($lg['nama_halte']) ?></strong><br>
                            <span class="muted"><?= e($lg['kode_halte']) ?></span>
                        </td>
                        <td class="mono"><?= e(date('d/m H:i', strtotime($lg['waktu_rencana']))) ?></td>
                        <td style="min-width: 260px;">
                            <form method="post" style="display: flex; flex-direction: column; gap: 6px;">
                                <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                                <input type="hidden" name="action" value="update_manual">
                                <input type="hidden" name="id_log" value="<?= (int)$lg['id_log'] ?>">
                                <input type="hidden" name="redirect_jadwal" value="<?= $filterJadwal > 0 ? $filterJadwal : '' ?>">
                                <input type="hidden" name="redirect_tanggal" value="<?= e($filterTanggal) ?>">
                                <input type="hidden" name="redirect_status" value="<?= e($filterStatus) ?>">
                                <input type="datetime-local" name="waktu_aktual" value="<?= e($dtVal) ?>">
                                <div class="actions-row">
                                    <input type="text" name="catatan" placeholder="Catatan lapangan..." value="<?= e($lg['catatan'] ?? '') ?>" style="flex: 1;">
                                    <button type="submit" class="btn btn-primary btn-sm">Simpan</button>
                                </div>
                            </form>
                        </td>
                        <td class="mono"><?= e(format_selisih($lg['selisih_menit'] !== null ? (int)$lg['selisih_menit'] : null)) ?></td>
                        <td><?= badge_status($lg['status_ketepatan']) ?></td>
                        <td>
                            <form method="post">
                                <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
                                <input type="hidden" name="action" value="arrive_now">
                                <input type="hidden" name="id_log" value="<?= (int)$lg['id_log'] ?>">
                                <input type="hidden" name="redirect_jadwal" value="<?= $filterJadwal > 0 ? $filterJadwal : '' ?>">
                                <input type="hidden" name="redirect_tanggal" value="<?= e($filterTanggal) ?>">
                                <input type="hidden" name="redirect_status" value="<?= e($filterStatus) ?>">
                                <button type="submit" class="btn btn-success btn-sm">Tiba Sekarang</button>
                            </form>
                        </td>
                    </tr>
                    <?php endforeach; ?>
                <?php endif; ?>
            </tbody>
        </table>
    </div>
</div>

<?php require dirname(__DIR__) . '/includes/footer.php'; ?>

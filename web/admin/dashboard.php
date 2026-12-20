<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config/auth.php';
require_admin();

$pdo = get_db();

$totalHalteAktif = (int)$pdo->query("SELECT COUNT(*) FROM halte WHERE status_halte = 'Aktif'")->fetchColumn();
$totalKoridorAktif = (int)$pdo->query("SELECT COUNT(*) FROM koridor WHERE status_koridor = 'Aktif'")->fetchColumn();
$totalBusAktif = (int)$pdo->query("SELECT COUNT(*) FROM armada_bus WHERE status_bus = 'Aktif'")->fetchColumn();
$jadwalHariIni = (int)$pdo->query("SELECT COUNT(*) FROM jadwal_perjalanan WHERE tanggal_operasi = CURDATE()")->fetchColumn();

$otpRow = $pdo->query("
    SELECT
        SUM(total_terealisasi) AS realisasi,
        SUM(jml_tepat_waktu + jml_lebih_awal) AS tepat
    FROM v_rekap_ketepatan_koridor
")->fetch();
$realisasi = (int)($otpRow['realisasi'] ?? 0);
$tepat = (int)($otpRow['tepat'] ?? 0);
$persenOtpGlobal = $realisasi > 0 ? round(($tepat * 100.0) / $realisasi, 1) : 0.0;

$rekapKoridor = $pdo->query("SELECT * FROM v_rekap_ketepatan_koridor ORDER BY kode_koridor ASC")->fetchAll();
$recentLogs = $pdo->query("
    SELECT * FROM v_papan_halte
    ORDER BY tanggal_operasi DESC, waktu_rencana DESC
    LIMIT 10
")->fetchAll();

$pageTitle = 'Dashboard Admin';
$isAdminPage = true;
require dirname(__DIR__) . '/includes/header.php';
?>

<div class="page-header">
    <div>
        <h1>Dashboard Operasional Trans Palu</h1>
        <p class="page-subtitle">Ringkasan data master, jadwal harian, dan performa ketepatan waktu kedatangan bus.</p>
    </div>
    <div class="actions-row">
        <a href="<?= e(base_url('admin/jadwal.php')) ?>" class="btn btn-primary">+ Buat Jadwal Baru</a>
        <a href="<?= e(base_url('admin/log_kedatangan.php')) ?>" class="btn btn-outline">Catat Log Kedatangan</a>
    </div>
</div>

<div class="kpi-grid">
    <div class="kpi-card">
        <div class="kpi-label">Halte Aktif</div>
        <div class="kpi-value"><?= $totalHalteAktif ?></div>
        <div class="kpi-sub">Titik halte beroperasi</div>
    </div>
    <div class="kpi-card info">
        <div class="kpi-label">Koridor Aktif</div>
        <div class="kpi-value"><?= $totalKoridorAktif ?></div>
        <div class="kpi-sub">Rute Trans Palu</div>
    </div>
    <div class="kpi-card warning">
        <div class="kpi-label">Armada Siap</div>
        <div class="kpi-value"><?= $totalBusAktif ?></div>
        <div class="kpi-sub">Bus status Aktif</div>
    </div>
    <div class="kpi-card">
        <div class="kpi-label">Jadwal Hari Ini</div>
        <div class="kpi-value"><?= $jadwalHariIni ?></div>
        <div class="kpi-sub">Trip tanggal <?= e(date('d/m/Y')) ?></div>
    </div>
    <div class="kpi-card success">
        <div class="kpi-label">OTP Global</div>
        <div class="kpi-value"><?= e(number_format($persenOtpGlobal, 1)) ?>%</div>
        <div class="kpi-sub"><?= $tepat ?> dari <?= $realisasi ?> kedatangan</div>
    </div>
</div>

<div class="card">
    <h2 class="card-title">Ringkasan Ketepatan Waktu per Koridor (View: <span class="mono">v_rekap_ketepatan_koridor</span>)</h2>
    <div class="table-wrap">
        <table>
            <thead>
                <tr>
                    <th>Kode</th>
                    <th>Nama Koridor</th>
                    <th class="text-center">Total Log</th>
                    <th class="text-center">Terealisasi</th>
                    <th class="text-center">Lebih Awal</th>
                    <th class="text-center">Tepat Waktu</th>
                    <th class="text-center">Terlambat</th>
                    <th class="text-center">Rata Selisih</th>
                    <th class="text-center">OTP (%)</th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($rekapKoridor as $rk): ?>
                <tr>
                    <td class="mono"><strong><?= e($rk['kode_koridor']) ?></strong></td>
                    <td><?= e($rk['nama_koridor']) ?></td>
                    <td class="text-center"><?= (int)$rk['total_log'] ?></td>
                    <td class="text-center"><?= (int)$rk['total_terealisasi'] ?></td>
                    <td class="text-center"><?= (int)$rk['jml_lebih_awal'] ?></td>
                    <td class="text-center"><?= (int)$rk['jml_tepat_waktu'] ?></td>
                    <td class="text-center"><?= (int)$rk['jml_terlambat'] ?></td>
                    <td class="text-center mono"><?= $rk['rata_selisih_menit'] !== null ? e($rk['rata_selisih_menit']) . ' mnt' : '-' ?></td>
                    <td class="text-center"><strong><?= e((string)$rk['persen_otp']) ?>%</strong></td>
                </tr>
                <?php endforeach; ?>
            </tbody>
        </table>
    </div>
</div>

<div class="card">
    <h2 class="card-title">Log Kedatangan Terbaru</h2>
    <div class="table-wrap">
        <table>
            <thead>
                <tr>
                    <th>Tanggal</th>
                    <th>Koridor</th>
                    <th>Halte</th>
                    <th>Bus</th>
                    <th>Rencana</th>
                    <th>Aktual</th>
                    <th>Selisih</th>
                    <th>Status</th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($recentLogs as $lg): ?>
                <tr>
                    <td class="mono"><?= e($lg['tanggal_operasi']) ?></td>
                    <td><strong><?= e($lg['kode_koridor']) ?></strong></td>
                    <td><?= e($lg['nama_halte']) ?></td>
                    <td class="mono"><?= e($lg['kode_lambung']) ?></td>
                    <td class="mono"><?= e(date('H:i', strtotime($lg['waktu_rencana']))) ?></td>
                    <td class="mono"><?= $lg['waktu_aktual'] ? e(date('H:i', strtotime($lg['waktu_aktual']))) : '<span class="muted">-</span>' ?></td>
                    <td class="mono"><?= e(format_selisih($lg['selisih_menit'] !== null ? (int)$lg['selisih_menit'] : null)) ?></td>
                    <td><?= badge_status($lg['status_ketepatan']) ?></td>
                </tr>
                <?php endforeach; ?>
            </tbody>
        </table>
    </div>
</div>

<?php require dirname(__DIR__) . '/includes/footer.php'; ?>

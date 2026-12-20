<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config/auth.php';
require_admin();

$pdo = get_db();

$tglMulai = $_GET['tgl_mulai'] ?? '';
$tglSelesai = $_GET['tgl_selesai'] ?? '';
$idKoridor = isset($_GET['id_koridor']) ? (int)$_GET['id_koridor'] : 0;

$koridors = $pdo->query('SELECT id_koridor, kode_koridor, nama_koridor FROM koridor ORDER BY kode_koridor ASC')->fetchAll();

// Rekap per koridor (dengan filter tanggal/koridor dinamis atau view default)
$hasFilter = ($tglMulai !== '' || $tglSelesai !== '' || $idKoridor > 0);

if (!$hasFilter) {
    $rekapKoridor = $pdo->query('SELECT * FROM v_rekap_ketepatan_koridor ORDER BY kode_koridor ASC')->fetchAll();
    $rekapHalte = $pdo->query('SELECT * FROM v_rekap_ketepatan_halte ORDER BY persen_otp DESC, kode_halte ASC')->fetchAll();
} else {
    $where = ['1=1'];
    $params = [];
    if ($tglMulai !== '') {
        $where[] = 'jp.tanggal_operasi >= ?';
        $params[] = $tglMulai;
    }
    if ($tglSelesai !== '') {
        $where[] = 'jp.tanggal_operasi <= ?';
        $params[] = $tglSelesai;
    }
    if ($idKoridor > 0) {
        $where[] = 'k.id_koridor = ?';
        $params[] = $idKoridor;
    }
    $whereSql = implode(' AND ', $where);

    $stmtK = $pdo->prepare("
        SELECT
            k.id_koridor, k.kode_koridor, k.nama_koridor,
            COUNT(lk.id_log) AS total_log,
            SUM(CASE WHEN lk.status_ketepatan <> 'Terjadwal' THEN 1 ELSE 0 END) AS total_terealisasi,
            SUM(CASE WHEN lk.status_ketepatan = 'Lebih Awal' THEN 1 ELSE 0 END) AS jml_lebih_awal,
            SUM(CASE WHEN lk.status_ketepatan = 'Tepat Waktu' THEN 1 ELSE 0 END) AS jml_tepat_waktu,
            SUM(CASE WHEN lk.status_ketepatan = 'Terlambat' THEN 1 ELSE 0 END) AS jml_terlambat,
            ROUND(AVG(CASE WHEN lk.status_ketepatan <> 'Terjadwal' THEN lk.selisih_menit END), 1) AS rata_selisih_menit,
            ROUND(
                CASE WHEN SUM(CASE WHEN lk.status_ketepatan <> 'Terjadwal' THEN 1 ELSE 0 END) = 0 THEN 0
                ELSE (SUM(CASE WHEN lk.status_ketepatan IN ('Tepat Waktu', 'Lebih Awal') THEN 1 ELSE 0 END) * 100.0 / SUM(CASE WHEN lk.status_ketepatan <> 'Terjadwal' THEN 1 ELSE 0 END))
                END, 1
            ) AS persen_otp
        FROM koridor k
        LEFT JOIN jadwal_perjalanan jp ON jp.id_koridor = k.id_koridor
        LEFT JOIN log_kedatangan lk ON lk.id_jadwal = jp.id_jadwal
        WHERE $whereSql
        GROUP BY k.id_koridor, k.kode_koridor, k.nama_koridor
        ORDER BY k.kode_koridor ASC
    ");
    $stmtK->execute($params);
    $rekapKoridor = $stmtK->fetchAll();

    $stmtH = $pdo->prepare("
        SELECT
            h.id_halte, h.kode_halte, h.nama_halte, h.kecamatan,
            COUNT(lk.id_log) AS total_log,
            SUM(CASE WHEN lk.status_ketepatan <> 'Terjadwal' THEN 1 ELSE 0 END) AS total_terealisasi,
            SUM(CASE WHEN lk.status_ketepatan IN ('Tepat Waktu', 'Lebih Awal') THEN 1 ELSE 0 END) AS jml_tepat_atau_awal,
            SUM(CASE WHEN lk.status_ketepatan = 'Terlambat' THEN 1 ELSE 0 END) AS jml_terlambat,
            ROUND(AVG(CASE WHEN lk.status_ketepatan <> 'Terjadwal' THEN lk.selisih_menit END), 1) AS rata_selisih_menit,
            ROUND(
                CASE WHEN SUM(CASE WHEN lk.status_ketepatan <> 'Terjadwal' THEN 1 ELSE 0 END) = 0 THEN 0
                ELSE (SUM(CASE WHEN lk.status_ketepatan IN ('Tepat Waktu', 'Lebih Awal') THEN 1 ELSE 0 END) * 100.0 / SUM(CASE WHEN lk.status_ketepatan <> 'Terjadwal' THEN 1 ELSE 0 END))
                END, 1
            ) AS persen_otp
        FROM halte h
        JOIN log_kedatangan lk ON lk.id_halte = h.id_halte
        JOIN jadwal_perjalanan jp ON lk.id_jadwal = jp.id_jadwal
        JOIN koridor k ON jp.id_koridor = k.id_koridor
        WHERE $whereSql
        GROUP BY h.id_halte, h.kode_halte, h.nama_halte, h.kecamatan
        ORDER BY persen_otp DESC, h.kode_halte ASC
    ");
    $stmtH->execute($params);
    $rekapHalte = $stmtH->fetchAll();
}

$exportQs = http_build_query([
    'tgl_mulai'   => $tglMulai,
    'tgl_selesai' => $tglSelesai,
    'id_koridor'  => $idKoridor,
]);

$pageTitle = 'Laporan Ketepatan Waktu (OTP)';
$isAdminPage = true;
require dirname(__DIR__) . '/includes/header.php';
?>

<div class="print-only">
    <h2 style="margin:0;">LAPORAN ON-TIME PERFORMANCE (OTP) TRANS PALU</h2>
    <p style="margin:4px 0 0;">Dicetak oleh: <?= e($_SESSION['admin_nama'] ?? 'Admin') ?> | Tanggal Cetak: <?= e(date('d/m/Y H:i')) ?></p>
</div>

<div class="page-header no-print">
    <div>
        <h1>Laporan Rekap <em>On-Time Performance</em> (OTP)</h1>
        <p class="page-subtitle">Evaluasi ketepatan waktu kedatangan bus Trans Palu per koridor dan per halte.</p>
    </div>
    <div class="actions-row">
        <button type="button" onclick="window.print()" class="btn btn-primary">Cetak / Simpan PDF</button>
        <a href="<?= e(base_url('admin/export_csv.php?' . $exportQs)) ?>" class="btn btn-success">Export CSV</a>
    </div>
</div>

<div class="card no-print">
    <form method="get" class="filter-bar" style="margin-bottom: 0;">
        <div class="form-group">
            <label>Dari Tanggal</label>
            <input type="date" name="tgl_mulai" value="<?= e($tglMulai) ?>">
        </div>
        <div class="form-group">
            <label>Sampai Tanggal</label>
            <input type="date" name="tgl_selesai" value="<?= e($tglSelesai) ?>">
        </div>
        <div class="form-group">
            <label>Koridor</label>
            <select name="id_koridor">
                <option value="0">Semua Koridor</option>
                <?php foreach ($koridors as $k): ?>
                    <option value="<?= (int)$k['id_koridor'] ?>" <?= (int)$k['id_koridor'] === $idKoridor ? 'selected' : '' ?>>
                        <?= e($k['kode_koridor']) ?> — <?= e($k['nama_koridor']) ?>
                    </option>
                <?php endforeach; ?>
            </select>
        </div>
        <div class="actions-row">
            <button type="submit" class="btn btn-primary">Filter Laporan</button>
            <a href="<?= e(base_url('admin/laporan.php')) ?>" class="btn btn-outline">Reset</a>
        </div>
    </form>
</div>

<div class="card">
    <h2 class="card-title">1. Rekapitulasi Ketepatan Waktu per Koridor</h2>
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
                    <td class="text-center mono"><?= $rk['rata_selisih_menit'] !== null ? e((string)$rk['rata_selisih_menit']) . ' mnt' : '-' ?></td>
                    <td class="text-center"><strong><?= e((string)$rk['persen_otp']) ?>%</strong></td>
                </tr>
                <?php endforeach; ?>
            </tbody>
        </table>
    </div>
</div>

<div class="card">
    <h2 class="card-title">2. Rekapitulasi Ketepatan Waktu per Halte</h2>
    <div class="table-wrap">
        <table>
            <thead>
                <tr>
                    <th>Kode</th>
                    <th>Nama Halte</th>
                    <th>Kecamatan</th>
                    <th class="text-center">Terealisasi</th>
                    <th class="text-center">Tepat / Awal</th>
                    <th class="text-center">Terlambat</th>
                    <th class="text-center">Rata Selisih</th>
                    <th class="text-center">OTP (%)</th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($rekapHalte as $rh): ?>
                <tr>
                    <td class="mono"><strong><?= e($rh['kode_halte']) ?></strong></td>
                    <td><?= e($rh['nama_halte']) ?></td>
                    <td><?= e($rh['kecamatan']) ?></td>
                    <td class="text-center"><?= (int)$rh['total_terealisasi'] ?></td>
                    <td class="text-center"><?= (int)$rh['jml_tepat_atau_awal'] ?></td>
                    <td class="text-center"><?= (int)$rh['jml_terlambat'] ?></td>
                    <td class="text-center mono"><?= $rh['rata_selisih_menit'] !== null ? e((string)$rh['rata_selisih_menit']) . ' mnt' : '-' ?></td>
                    <td class="text-center"><strong><?= e((string)$rh['persen_otp']) ?>%</strong></td>
                </tr>
                <?php endforeach; ?>
            </tbody>
        </table>
    </div>
</div>

<?php require dirname(__DIR__) . '/includes/footer.php'; ?>

<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config/auth.php';
require_admin();

$pdo = get_db();

$tglMulai = $_GET['tgl_mulai'] ?? '';
$tglSelesai = $_GET['tgl_selesai'] ?? '';
$idKoridor = isset($_GET['id_koridor']) ? (int)$_GET['id_koridor'] : 0;

$sql = "SELECT * FROM v_papan_halte WHERE 1=1";
$params = [];

if ($tglMulai !== '') {
    $sql .= " AND tanggal_operasi >= ?";
    $params[] = $tglMulai;
}
if ($tglSelesai !== '') {
    $sql .= " AND tanggal_operasi <= ?";
    $params[] = $tglSelesai;
}
if ($idKoridor > 0) {
    $sql .= " AND id_koridor = ?";
    $params[] = $idKoridor;
}
$sql .= " ORDER BY tanggal_operasi DESC, id_jadwal ASC, urutan_halte ASC";

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$rows = $stmt->fetchAll();

header('Content-Type: text/csv; charset=UTF-8');
header('Content-Disposition: attachment; filename="laporan_otp_si_halte_palu_' . date('Ymd_His') . '.csv"');

$out = fopen('php://output', 'w');
// UTF-8 BOM agar Excel langsung membaca karakter dengan rapi
fwrite($out, "\xEF\xBB\xBF");
fputcsv($out, [
    'ID Log',
    'ID Jadwal',
    'Tanggal Operasi',
    'Kode Koridor',
    'Nama Koridor',
    'Urutan Halte',
    'Kode Halte',
    'Nama Halte',
    'Armada Bus',
    'Sopir',
    'Waktu Rencana',
    'Waktu Aktual',
    'Selisih Menit',
    'Status Ketepatan',
    'Catatan',
]);

foreach ($rows as $r) {
    fputcsv($out, [
        $r['id_log'],
        $r['id_jadwal'],
        $r['tanggal_operasi'],
        $r['kode_koridor'],
        $r['nama_koridor'],
        $r['urutan_halte'],
        $r['kode_halte'],
        $r['nama_halte'],
        $r['kode_lambung'] . ' (' . $r['no_polisi'] . ')',
        $r['nama_sopir'],
        $r['waktu_rencana'],
        $r['waktu_aktual'] ?? '-',
        $r['selisih_menit'] ?? '-',
        $r['status_ketepatan'],
        $r['catatan'] ?? '-',
    ]);
}
fclose($out);
exit;

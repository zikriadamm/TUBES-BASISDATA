<?php
declare(strict_types=1);
require_once __DIR__ . '/config/auth.php';

$pdo = get_db();

// Ambil daftar halte aktif untuk dropdown
$haltes = $pdo->query("SELECT id_halte, kode_halte, nama_halte, alamat, kecamatan, fasilitas, status_halte FROM halte WHERE status_halte <> 'Nonaktif' ORDER BY kode_halte ASC")->fetchAll();

// Ambil daftar koridor aktif
$koridors = $pdo->query("SELECT id_koridor, kode_koridor, nama_koridor FROM koridor WHERE status_koridor = 'Aktif' ORDER BY kode_koridor ASC")->fetchAll();

$selectedHalteId = isset($_GET['id_halte']) ? (int)$_GET['id_halte'] : ($haltes[0]['id_halte'] ?? 0);
$selectedKoridorId = isset($_GET['id_koridor']) ? (int)$_GET['id_koridor'] : 0;
$selectedTanggal = $_GET['tanggal'] ?? date('Y-m-d');

$selectedHalte = null;
foreach ($haltes as $h) {
    if ((int)$h['id_halte'] === $selectedHalteId) {
        $selectedHalte = $h;
        break;
    }
}

// Koridor yang melewati halte terpilih
$koridorMelintas = [];
if ($selectedHalte) {
    $stmtK = $pdo->prepare("
        SELECT k.kode_koridor, k.nama_koridor, rh.urutan_halte, k.tarif_rp
        FROM rute_halte rh
        JOIN koridor k ON rh.id_koridor = k.id_koridor
        WHERE rh.id_halte = ? AND k.status_koridor = 'Aktif'
        ORDER BY k.kode_koridor ASC
    ");
    $stmtK->execute([$selectedHalteId]);
    $koridorMelintas = $stmtK->fetchAll();
}

// Query jadwal & kedatangan dari View v_papan_halte
$sql = "SELECT * FROM v_papan_halte WHERE id_halte = ?";
$params = [$selectedHalteId];

if ($selectedTanggal !== '') {
    $sql .= " AND tanggal_operasi = ?";
    $params[] = $selectedTanggal;
}
if ($selectedKoridorId > 0) {
    $sql .= " AND id_koridor = ?";
    $params[] = $selectedKoridorId;
}
$sql .= " ORDER BY waktu_rencana ASC";

$stmtLog = $pdo->prepare($sql);
$stmtLog->execute($params);
$jadwals = $stmtLog->fetchAll();

$pageTitle = 'Papan Informasi Halte';
$isAdminPage = false;
require __DIR__ . '/includes/header.php';
?>

<section class="hero-halte">
    <h1>Papan Informasi Jadwal &amp; Kedatangan Bus Trans Palu</h1>
    <p>Pantau jadwal rencana, jam kedatangan aktual, dan status ketepatan bus di setiap halte Kota Palu secara langsung.</p>
    <?php if (!empty($koridorMelintas)): ?>
        <div class="corridor-pills">
            <?php foreach ($koridorMelintas as $km): ?>
                <span class="corridor-pill">
                    <?= e($km['kode_koridor']) ?> — <?= e($km['nama_koridor']) ?> (Urutan Halte #<?= (int)$km['urutan_halte'] ?>)
                </span>
            <?php endforeach; ?>
        </div>
    <?php endif; ?>
</section>

<div class="card">
    <form method="get" class="filter-bar" style="margin-bottom: 0;">
        <div class="form-group" style="flex: 2;">
            <label for="id_halte">Pilih Halte</label>
            <select name="id_halte" id="id_halte" onchange="this.form.submit()">
                <?php foreach ($haltes as $h): ?>
                    <option value="<?= (int)$h['id_halte'] ?>" <?= (int)$h['id_halte'] === $selectedHalteId ? 'selected' : '' ?>>
                        <?= e($h['kode_halte']) ?> — <?= e($h['nama_halte']) ?> (<?= e($h['kecamatan']) ?>)
                    </option>
                <?php endforeach; ?>
            </select>
        </div>

        <div class="form-group">
            <label for="id_koridor">Filter Koridor</label>
            <select name="id_koridor" id="id_koridor">
                <option value="0">Semua Koridor</option>
                <?php foreach ($koridors as $k): ?>
                    <option value="<?= (int)$k['id_koridor'] ?>" <?= (int)$k['id_koridor'] === $selectedKoridorId ? 'selected' : '' ?>>
                        <?= e($k['kode_koridor']) ?> — <?= e($k['nama_koridor']) ?>
                    </option>
                <?php endforeach; ?>
            </select>
        </div>

        <div class="form-group">
            <label for="tanggal">Tanggal Operasi</label>
            <input type="date" name="tanggal" id="tanggal" value="<?= e($selectedTanggal) ?>">
        </div>

        <div class="actions-row">
            <button type="submit" class="btn btn-primary">Tampilkan Jadwal</button>
            <a href="<?= e(base_url('index.php?id_halte=' . $selectedHalteId . '&tanggal=')) ?>" class="btn btn-outline">Semua Tanggal</a>
        </div>
    </form>
</div>

<?php if ($selectedHalte): ?>
<div class="halte-info-strip">
    <div><strong>Halte:</strong> <?= e($selectedHalte['kode_halte']) ?> — <?= e($selectedHalte['nama_halte']) ?></div>
    <div><strong>Alamat:</strong> <?= e($selectedHalte['alamat']) ?>, Kec. <?= e($selectedHalte['kecamatan']) ?></div>
    <div><strong>Fasilitas:</strong> <?= e($selectedHalte['fasilitas']) ?></div>
    <div><strong>Status Halte:</strong> <?= badge_status($selectedHalte['status_halte']) ?></div>
</div>
<?php endif; ?>

<div class="card">
    <h2 class="card-title">
        Jadwal Kedatangan Bus <?= $selectedHalte ? 'di ' . e($selectedHalte['nama_halte']) : '' ?>
        <?= $selectedTanggal !== '' ? '(' . e($selectedTanggal) . ')' : '(Semua Tanggal)' ?>
    </h2>
    <div class="table-wrap">
        <table>
            <thead>
                <tr>
                    <th>Koridor &amp; Tujuan</th>
                    <th>Armada Bus</th>
                    <th>Sopir</th>
                    <th>Rencana Tiba</th>
                    <th>Aktual Tiba</th>
                    <th>Selisih</th>
                    <th>Status Ketepatan</th>
                    <th>Catatan</th>
                </tr>
            </thead>
            <tbody>
            <?php if (empty($jadwals)): ?>
                <tr>
                    <td colspan="8" class="text-center muted" style="padding: 24px;">
                        Tidak ada jadwal kedatangan bus pada filter tanggal/koridor ini. Coba klik "Semua Tanggal" untuk melihat riwayat.
                    </td>
                </tr>
            <?php else: ?>
                <?php foreach ($jadwals as $row): ?>
                <tr>
                    <td>
                        <strong><?= e($row['kode_koridor']) ?></strong> — <?= e($row['nama_koridor']) ?><br>
                        <span class="muted">Arah: <?= e($row['titik_akhir']) ?> (Halte #<?= e((string)$row['urutan_halte']) ?>)</span>
                    </td>
                    <td>
                        <span class="mono"><strong><?= e($row['kode_lambung']) ?></strong></span><br>
                        <span class="muted"><?= e($row['no_polisi']) ?></span>
                    </td>
                    <td><?= e($row['nama_sopir']) ?></td>
                    <td class="mono"><?= e(date('d/m/Y H:i', strtotime($row['waktu_rencana']))) ?></td>
                    <td class="mono">
                        <?= $row['waktu_aktual'] ? e(date('d/m/Y H:i', strtotime($row['waktu_aktual']))) : '<span class="muted">Belum tiba</span>' ?>
                    </td>
                    <td class="mono"><?= e(format_selisih($row['selisih_menit'] !== null ? (int)$row['selisih_menit'] : null)) ?></td>
                    <td><?= badge_status($row['status_ketepatan']) ?></td>
                    <td><?= $row['catatan'] ? e($row['catatan']) : '<span class="muted">-</span>' ?></td>
                </tr>
                <?php endforeach; ?>
            <?php endif; ?>
            </tbody>
        </table>
    </div>
</div>

<?php require __DIR__ . '/includes/footer.php'; ?>

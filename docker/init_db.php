<?php
declare(strict_types=1);

/**
 * Inisialisasi otomatis database pada deployment cloud (Aiven / Render / Railway / Docker).
 * Aman dijalankan berulang kali: tidak akan menimpa data jika tabel `admin` sudah ada.
 */
$url = getenv('MYSQL_URL') ?: getenv('DATABASE_URL') ?: '';
$envHost = getenv('MYSQLHOST') ?: getenv('MYSQL_HOST') ?: getenv('DB_HOST') ?: '';

if ($url === '' && $envHost === '') {
    echo "[init_db] Tidak ada ENV MySQL cloud yang diset, melewati auto-init.\n";
    exit(0);
}

$sqlFile = '/opt/db/si_halte_palu.sql';
if (!is_file($sqlFile)) {
    echo "[init_db] File SQL tidak ditemukan: {$sqlFile}\n";
    exit(0);
}

$useSsl = false;
if ($url !== '' && strpos($url, 'mysql') === 0) {
    $parts = parse_url($url);
    $host = $parts['host'] ?? '127.0.0.1';
    $port = (int)($parts['port'] ?? 3306);
    $dbName = ltrim($parts['path'] ?? 'defaultdb', '/');
    $user = isset($parts['user']) ? urldecode($parts['user']) : 'root';
    $pass = isset($parts['pass']) ? urldecode($parts['pass']) : '';
    $query = $parts['query'] ?? '';
    $useSsl = (getenv('MYSQL_SSL') === 'true')
        || stripos($query, 'ssl-mode=REQUIRED') !== false
        || stripos($host, 'aivencloud.com') !== false
        || stripos($host, 'tidbcloud.com') !== false;
} else {
    $host = $envHost;
    $port = (int)(getenv('MYSQLPORT') ?: getenv('MYSQL_PORT') ?: getenv('DB_PORT') ?: 3306);
    $dbName = getenv('MYSQLDATABASE') ?: getenv('MYSQL_DATABASE') ?: getenv('DB_NAME') ?: 'defaultdb';
    $user = getenv('MYSQLUSER') ?: getenv('MYSQL_USER') ?: getenv('DB_USER') ?: 'root';
    $pass = getenv('MYSQLPASSWORD') ?: getenv('MYSQL_PASSWORD') ?: getenv('DB_PASS') ?: '';
    $useSsl = (getenv('MYSQL_SSL') === 'true')
        || stripos($host, 'aivencloud.com') !== false
        || stripos($host, 'tidbcloud.com') !== false;
}

$options = [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::MYSQL_ATTR_MULTI_STATEMENTS => true,
];
if ($useSsl) {
    $caPath = getenv('MYSQL_SSL_CA') ?: '';
    if ($caPath !== '' && is_file($caPath)) {
        $options[PDO::MYSQL_ATTR_SSL_CA] = $caPath;
    }
    $options[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = false;
}

$dsn = "mysql:host={$host};port={$port};dbname={$dbName};charset=utf8mb4";
$pdo = null;
for ($i = 1; $i <= 10; $i++) {
    try {
        $pdo = new PDO($dsn, $user, $pass, $options);
        break;
    } catch (PDOException $e) {
        echo "[init_db] Menunggu MySQL siap ({$i}/10): {$e->getMessage()}\n";
        sleep(2);
    }
}

if (!$pdo) {
    echo "[init_db] Gagal terhubung ke MySQL setelah 10 percobaan.\n";
    exit(1);
}

// Cek apakah tabel sudah ada
$check = $pdo->query("SHOW TABLES LIKE 'admin'")->fetchColumn();
if ($check) {
    echo "[init_db] Database sudah terinisialisasi (tabel 'admin' ditemukan).\n";
    exit(0);
}

echo "[init_db] Mengimpor skema & seed data ke '{$dbName}'...\n";
$lines = file($sqlFile, FILE_IGNORE_NEW_LINES);
$delimiter = ';';
$buffer = '';
$count = 0;

foreach ($lines as $rawLine) {
    $trimmed = trim($rawLine);
    if ($trimmed === '' || strpos($trimmed, '--') === 0) {
        continue;
    }
    if (preg_match('/^DELIMITER\s+(\S+)$/i', $trimmed, $m)) {
        $delimiter = $m[1];
        continue;
    }
    if (preg_match('/^(DROP\s+DATABASE|CREATE\s+DATABASE|USE\s+|CHARACTER\s+SET|COLLATE\s+)/i', $trimmed)) {
        continue;
    }

    $buffer .= $rawLine . "\n";
    $rtrimmed = rtrim($buffer);
    if (substr($rtrimmed, -strlen($delimiter)) === $delimiter) {
        $stmtSql = trim(substr($rtrimmed, 0, -strlen($delimiter)));
        $buffer = '';
        if ($stmtSql !== '') {
            $pdo->exec($stmtSql);
            $count++;
        }
    }
}

echo "[init_db] Selesai! {$count} pernyataan SQL berhasil dijalankan.\n";

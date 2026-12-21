<?php
declare(strict_types=1);

/**
 * Konfigurasi koneksi PDO ke MySQL 8.0.
 * Mendukung environment variables (Aiven / Render / Railway / Docker) serta fallback lokal Laragon.
 */
function build_pdo(string $host, int $port, string $dbName, string $user, string $pass, bool $useSsl = false): PDO
{
    $options = [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ];

    if ($useSsl) {
        $caPath = getenv('MYSQL_SSL_CA') ?: '';
        if ($caPath !== '' && is_file($caPath)) {
            $options[PDO::MYSQL_ATTR_SSL_CA] = $caPath;
        }
        $options[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = false;
    }

    $dsn = "mysql:host={$host};port={$port};dbname={$dbName};charset=utf8mb4";
    $pdo = new PDO($dsn, $user, $pass, $options);
    $pdo->exec("SET time_zone = '+08:00'");
    return $pdo;
}

function get_db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    // 1. Cek connection URL (Aiven / Railway / Render style)
    $url = getenv('MYSQL_URL') ?: getenv('DATABASE_URL') ?: '';
    if ($url !== '' && strpos($url, 'mysql') === 0) {
        $parts = parse_url($url);
        if ($parts && isset($parts['host'])) {
            $host = $parts['host'];
            $port = (int)($parts['port'] ?? 3306);
            $dbName = ltrim($parts['path'] ?? 'defaultdb', '/');
            $user = isset($parts['user']) ? urldecode($parts['user']) : 'root';
            $pass = isset($parts['pass']) ? urldecode($parts['pass']) : '';
            $query = $parts['query'] ?? '';
            $useSsl = (getenv('MYSQL_SSL') === 'true')
                || stripos($query, 'ssl-mode=REQUIRED') !== false
                || stripos($host, 'aivencloud.com') !== false
                || stripos($host, 'tidbcloud.com') !== false;
            try {
                $pdo = build_pdo($host, $port, $dbName, $user, $pass, $useSsl);
                return $pdo;
            } catch (PDOException $e) {
                http_response_code(500);
                die('Koneksi database (URL) gagal: ' . htmlspecialchars($e->getMessage()));
            }
        }
    }

    // 2. Cek individual environment variables (Aiven / Render / Railway)
    $envHost = getenv('MYSQLHOST') ?: getenv('MYSQL_HOST') ?: getenv('DB_HOST') ?: '';
    if ($envHost !== '') {
        $port = (int)(getenv('MYSQLPORT') ?: getenv('MYSQL_PORT') ?: getenv('DB_PORT') ?: 3306);
        $dbName = getenv('MYSQLDATABASE') ?: getenv('MYSQL_DATABASE') ?: getenv('DB_NAME') ?: 'defaultdb';
        $user = getenv('MYSQLUSER') ?: getenv('MYSQL_USER') ?: getenv('DB_USER') ?: 'root';
        $pass = getenv('MYSQLPASSWORD') ?: getenv('MYSQL_PASSWORD') ?: getenv('DB_PASS') ?: '';
        $useSsl = (getenv('MYSQL_SSL') === 'true')
            || stripos($envHost, 'aivencloud.com') !== false
            || stripos($envHost, 'tidbcloud.com') !== false;
        try {
            $pdo = build_pdo($envHost, $port, $dbName, $user, $pass, $useSsl);
            return $pdo;
        } catch (PDOException $e) {
            http_response_code(500);
            die('Koneksi database (ENV) gagal: ' . htmlspecialchars($e->getMessage()));
        }
    }

    // 3. Fallback lokal Laragon (port 3307 lalu 3306)
    $lastException = null;
    foreach ([3307, 3306] as $port) {
        try {
            $pdo = build_pdo('127.0.0.1', $port, 'si_halte_palu', 'root', '', false);
            return $pdo;
        } catch (PDOException $e) {
            $lastException = $e;
        }
    }

    http_response_code(500);
    die('Koneksi ke database si_halte_palu gagal: ' . htmlspecialchars($lastException ? $lastException->getMessage() : 'Unknown error'));
}

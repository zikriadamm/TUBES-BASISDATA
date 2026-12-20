<?php
declare(strict_types=1);

/**
 * Konfigurasi koneksi PDO ke MySQL 8.0.
 * Mendukung environment variables (Railway / Render / Docker) serta fallback lokal Laragon.
 */
function get_db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $options = [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ];

    // 1. Cek connection URL (Railway / Heroku / Render style)
    $url = getenv('MYSQL_URL') ?: getenv('DATABASE_URL') ?: '';
    if ($url !== '' && strpos($url, 'mysql') === 0) {
        $parts = parse_url($url);
        if ($parts && isset($parts['host'])) {
            $host = $parts['host'];
            $port = (int)($parts['port'] ?? 3306);
            $dbName = ltrim($parts['path'] ?? 'railway', '/');
            $user = isset($parts['user']) ? urldecode($parts['user']) : 'root';
            $pass = isset($parts['pass']) ? urldecode($parts['pass']) : '';
            $dsn = "mysql:host={$host};port={$port};dbname={$dbName};charset=utf8mb4";
            try {
                $pdo = new PDO($dsn, $user, $pass, $options);
                $pdo->exec("SET time_zone = '+08:00'");
                return $pdo;
            } catch (PDOException $e) {
                http_response_code(500);
                die('Koneksi database (URL) gagal: ' . htmlspecialchars($e->getMessage()));
            }
        }
    }

    // 2. Cek individual environment variables (Railway MySQL plugin / custom)
    $envHost = getenv('MYSQLHOST') ?: getenv('MYSQL_HOST') ?: getenv('DB_HOST') ?: '';
    if ($envHost !== '') {
        $port = (int)(getenv('MYSQLPORT') ?: getenv('MYSQL_PORT') ?: getenv('DB_PORT') ?: 3306);
        $dbName = getenv('MYSQLDATABASE') ?: getenv('MYSQL_DATABASE') ?: getenv('DB_NAME') ?: 'si_halte_palu';
        $user = getenv('MYSQLUSER') ?: getenv('MYSQL_USER') ?: getenv('DB_USER') ?: 'root';
        $pass = getenv('MYSQLPASSWORD') ?: getenv('MYSQL_PASSWORD') ?: getenv('DB_PASS') ?: '';
        $dsn = "mysql:host={$envHost};port={$port};dbname={$dbName};charset=utf8mb4";
        try {
            $pdo = new PDO($dsn, $user, $pass, $options);
            $pdo->exec("SET time_zone = '+08:00'");
            return $pdo;
        } catch (PDOException $e) {
            http_response_code(500);
            die('Koneksi database (ENV) gagal: ' . htmlspecialchars($e->getMessage()));
        }
    }

    // 3. Fallback lokal Laragon (port 3307 lalu 3306)
    $dbName = 'si_halte_palu';
    $user = 'root';
    $pass = '';
    $ports = [3307, 3306];

    $lastException = null;
    foreach ($ports as $port) {
        $dsn = "mysql:host=127.0.0.1;port={$port};dbname={$dbName};charset=utf8mb4";
        try {
            $pdo = new PDO($dsn, $user, $pass, $options);
            $pdo->exec("SET time_zone = '+08:00'");
            return $pdo;
        } catch (PDOException $e) {
            $lastException = $e;
        }
    }

    http_response_code(500);
    die('Koneksi ke database si_halte_palu gagal: ' . htmlspecialchars($lastException ? $lastException->getMessage() : 'Unknown error'));
}

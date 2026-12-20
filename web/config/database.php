<?php
declare(strict_types=1);

/**
 * Konfigurasi koneksi PDO ke MySQL 8.0 (si_halte_palu).
 * Mencoba port Laragon 3307 dan standar 3306 secara otomatis.
 */
function get_db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $dbName = 'si_halte_palu';
    $user = 'root';
    $pass = '';
    $ports = [3307, 3306];

    $options = [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ];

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

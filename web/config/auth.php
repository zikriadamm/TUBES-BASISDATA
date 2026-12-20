<?php
declare(strict_types=1);

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

require_once __DIR__ . '/database.php';

function e(?string $value): string
{
    return htmlspecialchars((string)$value, ENT_QUOTES, 'UTF-8');
}

function base_url(string $path = ''): string
{
    $script = str_replace('\\', '/', $_SERVER['SCRIPT_NAME'] ?? '');
    $dir = str_replace('\\', '/', dirname($script));
    // Jika berada di dalam /admin, naik 1 tingkat
    if (preg_match('#/admin$#', $dir)) {
        $dir = str_replace('\\', '/', dirname($dir));
    }
    $dir = rtrim($dir, '/');
    return ($dir === '' ? '' : $dir) . '/' . ltrim($path, '/');
}

function redirect_to(string $path): never
{
    header('Location: ' . base_url($path));
    exit;
}

function is_logged_in(): bool
{
    return isset($_SESSION['admin_id'], $_SESSION['admin_username']);
}

function require_admin(): void
{
    if (!is_logged_in()) {
        set_flash('warning', 'Silakan login terlebih dahulu untuk mengakses panel admin.');
        redirect_to('login.php');
    }
}

function csrf_token(): string
{
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function verify_csrf(): void
{
    $token = $_POST['csrf_token'] ?? '';
    if (!hash_equals($_SESSION['csrf_token'] ?? '', $token)) {
        http_response_code(403);
        die('Permintaan tidak valid (CSRF token tidak cocok).');
    }
}

function set_flash(string $type, string $message): void
{
    $_SESSION['flash'] = ['type' => $type, 'message' => $message];
}

function get_flash(): ?array
{
    if (!isset($_SESSION['flash'])) {
        return null;
    }
    $flash = $_SESSION['flash'];
    unset($_SESSION['flash']);
    return $flash;
}

function badge_status(string $status): string
{
    $map = [
        'Tepat Waktu' => 'badge-success',
        'Aktif'       => 'badge-success',
        'Selesai'     => 'badge-success',
        'Lebih Awal'  => 'badge-info',
        'Berjalan'    => 'badge-info',
        'Terjadwal'   => 'badge-neutral',
        'Perbaikan'   => 'badge-warning',
        'Perawatan'   => 'badge-warning',
        'Cuti'        => 'badge-warning',
        'Terlambat'   => 'badge-danger',
        'Nonaktif'    => 'badge-danger',
        'Dibatalkan'  => 'badge-danger',
    ];
    $cls = $map[$status] ?? 'badge-neutral';
    return '<span class="badge ' . $cls . '">' . e($status) . '</span>';
}

function format_selisih(?int $menit): string
{
    if ($menit === null) {
        return '-';
    }
    if ($menit === 0) {
        return '0 mnt';
    }
    return ($menit > 0 ? '+' : '') . $menit . ' mnt';
}

function format_rupiah(int $nominal): string
{
    return 'Rp ' . number_format($nominal, 0, ',', '.');
}

function friendly_pdo_error(PDOException $e): string
{
    $code = $e->errorInfo[1] ?? 0;
    if ($code === 1062) {
        return 'Data gagal disimpan karena terdapat kode/nomor unik yang sudah terdaftar.';
    }
    if ($code === 1451) {
        return 'Data tidak dapat dihapus karena masih digunakan oleh data jadwal, rute, atau log kedatangan.';
    }
    if ($code === 1452) {
        return 'Referensi data induk tidak ditemukan atau tidak valid.';
    }
    return 'Terjadi kesalahan basis data: ' . $e->getMessage();
}

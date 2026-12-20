<?php
declare(strict_types=1);
require_once __DIR__ . '/config/auth.php';

if (is_logged_in()) {
    redirect_to('admin/dashboard.php');
}

$error = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verify_csrf();
    $username = trim($_POST['username'] ?? '');
    $password = $_POST['password'] ?? '';

    if ($username === '' || $password === '') {
        $error = 'Username dan password wajib diisi.';
    } else {
        $pdo = get_db();
        $stmt = $pdo->prepare('SELECT id_admin, username, password_hash, nama_lengkap FROM admin WHERE username = ? LIMIT 1');
        $stmt->execute([$username]);
        $admin = $stmt->fetch();

        if ($admin && password_verify($password, $admin['password_hash'])) {
            session_regenerate_id(true);
            $_SESSION['admin_id'] = (int)$admin['id_admin'];
            $_SESSION['admin_username'] = $admin['username'];
            $_SESSION['admin_nama'] = $admin['nama_lengkap'];
            set_flash('success', 'Selamat datang, ' . $admin['nama_lengkap'] . '.');
            redirect_to('admin/dashboard.php');
        } else {
            $error = 'Username atau password salah.';
        }
    }
}

$pageTitle = 'Login Admin';
$isAdminPage = false;
require __DIR__ . '/includes/header.php';
?>

<div class="login-wrap">
    <div class="card">
        <h1 class="card-title">Login Administrator SI-HALTE Palu</h1>
        <?php if ($error !== ''): ?>
            <div class="alert alert-danger"><?= e($error) ?></div>
        <?php endif; ?>
        <form method="post">
            <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
            <div class="form-group" style="margin-bottom: 12px;">
                <label for="username">Username</label>
                <input type="text" id="username" name="username" required autofocus placeholder="Masukkan username">
            </div>
            <div class="form-group" style="margin-bottom: 16px;">
                <label for="password">Password</label>
                <input type="password" id="password" name="password" required placeholder="Masukkan password">
            </div>
            <button type="submit" class="btn btn-primary" style="width: 100%;">Masuk ke Panel Admin</button>
        </form>
        <p class="muted" style="margin-top: 14px; text-align: center;">
            Akun default demo: <span class="mono">admin</span> / <span class="mono">admin123</span>
        </p>
    </div>
</div>

<?php require __DIR__ . '/includes/footer.php'; ?>

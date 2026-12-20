<?php
declare(strict_types=1);
$pageTitle = $pageTitle ?? 'SI-HALTE Palu';
$isAdminPage = $isAdminPage ?? false;
$currentScript = basename($_SERVER['PHP_SELF'] ?? '');
$flash = get_flash();
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><?= e($pageTitle) ?> — SI-HALTE Palu</title>
    <link rel="stylesheet" href="<?= e(base_url('assets/style.css')) ?>">
</head>
<body>
<header class="topbar">
    <a class="brand" href="<?= e(base_url('index.php')) ?>">
        <span>SI-HALTE Palu</span>
        <span class="brand-badge">Trans Palu</span>
    </a>
    <nav class="topbar-nav">
        <a href="<?= e(base_url('index.php')) ?>">Papan Halte Publik</a>
        <?php if (is_logged_in()): ?>
            <a href="<?= e(base_url('admin/dashboard.php')) ?>">Panel Admin</a>
            <span>Halo, <strong><?= e($_SESSION['admin_nama'] ?? $_SESSION['admin_username']) ?></strong></span>
            <a class="btn-nav" href="<?= e(base_url('logout.php')) ?>">Keluar</a>
        <?php else: ?>
            <a class="btn-nav" href="<?= e(base_url('login.php')) ?>">Login Admin</a>
        <?php endif; ?>
    </nav>
</header>

<?php if ($isAdminPage): ?>
<div class="admin-layout">
    <aside class="sidebar no-print">
        <div class="sidebar-section">Operasional</div>
        <a href="<?= e(base_url('admin/dashboard.php')) ?>" class="<?= $currentScript === 'dashboard.php' ? 'active' : '' ?>">Dashboard</a>
        <a href="<?= e(base_url('admin/jadwal.php')) ?>" class="<?= $currentScript === 'jadwal.php' ? 'active' : '' ?>">Jadwal Perjalanan</a>
        <a href="<?= e(base_url('admin/log_kedatangan.php')) ?>" class="<?= $currentScript === 'log_kedatangan.php' ? 'active' : '' ?>">Log Kedatangan Bus</a>
        <a href="<?= e(base_url('admin/laporan.php')) ?>" class="<?= $currentScript === 'laporan.php' ? 'active' : '' ?>">Laporan OTP</a>

        <div class="sidebar-section">Data Master</div>
        <a href="<?= e(base_url('admin/halte.php')) ?>" class="<?= $currentScript === 'halte.php' ? 'active' : '' ?>">Data Halte</a>
        <a href="<?= e(base_url('admin/koridor.php')) ?>" class="<?= $currentScript === 'koridor.php' ? 'active' : '' ?>">Data Koridor</a>
        <a href="<?= e(base_url('admin/rute_halte.php')) ?>" class="<?= $currentScript === 'rute_halte.php' ? 'active' : '' ?>">Pemetaan Rute-Halte</a>
        <a href="<?= e(base_url('admin/armada.php')) ?>" class="<?= $currentScript === 'armada.php' ? 'active' : '' ?>">Armada Bus</a>
        <a href="<?= e(base_url('admin/sopir.php')) ?>" class="<?= $currentScript === 'sopir.php' ? 'active' : '' ?>">Data Sopir</a>
    </aside>
    <main class="admin-main">
        <?php if ($flash): ?>
            <div class="alert alert-<?= e($flash['type']) ?> no-print"><?= e($flash['message']) ?></div>
        <?php endif; ?>
<?php else: ?>
<main class="container">
    <?php if ($flash): ?>
        <div class="alert alert-<?= e($flash['type']) ?> no-print"><?= e($flash['message']) ?></div>
    <?php endif; ?>
<?php endif; ?>

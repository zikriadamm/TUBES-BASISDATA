<?php
declare(strict_types=1);
$isAdminPage = $isAdminPage ?? false;
?>
    </main>
<?php if ($isAdminPage): ?>
</div>
<?php endif; ?>

<footer class="footer">
    SI-HALTE Palu &copy; <?= date('Y') ?> — Sistem Informasi Monitoring Jadwal &amp; Kedatangan Bus Halte Trans Palu (PHP 8 PDO &amp; MySQL 8.0)
</footer>
</body>
</html>

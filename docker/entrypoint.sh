#!/bin/sh
set -e

PORT="${PORT:-8080}"
sed -i "s/Listen 80/Listen ${PORT}/g" /etc/apache2/ports.conf
sed -i "s/<VirtualHost \*:80>/<VirtualHost *:${PORT}>/g" /etc/apache2/sites-available/000-default.conf

# Auto-import skema & seed data jika database cloud masih kosong
php /opt/init_db.php || echo "[entrypoint] Peringatan: auto-init DB dilewati atau belum siap."

exec apache2-foreground

FROM php:8.1-apache

# Install ekstensi PDO MySQL
RUN docker-php-ext-install pdo pdo_mysql && a2enmod rewrite

# Salin source code aplikasi web ke document root Apache
COPY web/ /var/www/html/

# Salin SQL & script auto-init database
RUN mkdir -p /opt/db
COPY database/si_halte_palu.sql /opt/db/si_halte_palu.sql
COPY docker/init_db.php /opt/init_db.php
COPY docker/entrypoint.sh /opt/entrypoint.sh
RUN chmod +x /opt/entrypoint.sh && chown -R www-data:www-data /var/www/html

ENV PORT=8080
EXPOSE 8080

CMD ["/opt/entrypoint.sh"]

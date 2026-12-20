-- ============================================================================
-- SI-HALTE PALU
-- Sistem Informasi Monitoring Jadwal dan Kedatangan Bus Halte Trans Palu
-- Database: si_halte_palu (MySQL 8.0 / InnoDB)
-- ============================================================================

DROP DATABASE IF EXISTS si_halte_palu;
CREATE DATABASE si_halte_palu
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE si_halte_palu;

-- ============================================================================
-- 1. TABEL MASTER & AUTENTIKASI
-- ============================================================================

CREATE TABLE admin (
    id_admin      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    username      VARCHAR(40)  NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    nama_lengkap  VARCHAR(80)  NOT NULL,
    dibuat_pada   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE halte (
    id_halte     INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    kode_halte   VARCHAR(10)  NOT NULL UNIQUE,
    nama_halte   VARCHAR(100) NOT NULL,
    alamat       VARCHAR(180) NOT NULL,
    kecamatan    VARCHAR(60)  NOT NULL,
    fasilitas    VARCHAR(180) NOT NULL DEFAULT '-',
    status_halte ENUM('Aktif', 'Perbaikan', 'Nonaktif') NOT NULL DEFAULT 'Aktif'
) ENGINE=InnoDB;

CREATE TABLE koridor (
    id_koridor     INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    kode_koridor   VARCHAR(10)  NOT NULL UNIQUE,
    nama_koridor   VARCHAR(120) NOT NULL,
    titik_awal     VARCHAR(100) NOT NULL,
    titik_akhir    VARCHAR(100) NOT NULL,
    tarif_rp       INT UNSIGNED NOT NULL DEFAULT 5000,
    status_koridor ENUM('Aktif', 'Nonaktif') NOT NULL DEFAULT 'Aktif'
) ENGINE=InnoDB;

CREATE TABLE rute_halte (
    id_rute_halte            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_koridor               INT UNSIGNED NOT NULL,
    id_halte                 INT UNSIGNED NOT NULL,
    urutan_halte             TINYINT UNSIGNED NOT NULL,
    estimasi_menit_dari_awal SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    CONSTRAINT uq_rute_koridor_halte UNIQUE (id_koridor, id_halte),
    CONSTRAINT uq_rute_koridor_urutan UNIQUE (id_koridor, urutan_halte),
    CONSTRAINT fk_rute_koridor FOREIGN KEY (id_koridor)
        REFERENCES koridor(id_koridor) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_rute_halte FOREIGN KEY (id_halte)
        REFERENCES halte(id_halte) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE armada_bus (
    id_bus        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    no_polisi     VARCHAR(15) NOT NULL UNIQUE,
    kode_lambung  VARCHAR(15) NOT NULL UNIQUE,
    kapasitas     TINYINT UNSIGNED NOT NULL DEFAULT 30,
    tahun_operasi YEAR NOT NULL,
    status_bus    ENUM('Aktif', 'Perawatan', 'Nonaktif') NOT NULL DEFAULT 'Aktif'
) ENGINE=InnoDB;

CREATE TABLE sopir (
    id_sopir     INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    no_sim       VARCHAR(25) NOT NULL UNIQUE,
    nama_sopir   VARCHAR(80) NOT NULL,
    no_hp        VARCHAR(20) NOT NULL,
    status_sopir ENUM('Aktif', 'Cuti', 'Nonaktif') NOT NULL DEFAULT 'Aktif'
) ENGINE=InnoDB;

-- ============================================================================
-- 2. TABEL TRANSAKSI / OPERASIONAL
-- ============================================================================

CREATE TABLE jadwal_perjalanan (
    id_jadwal         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_koridor        INT UNSIGNED NOT NULL,
    id_bus            INT UNSIGNED NOT NULL,
    id_sopir          INT UNSIGNED NOT NULL,
    tanggal_operasi   DATE NOT NULL,
    jam_berangkat     TIME NOT NULL,
    status_perjalanan ENUM('Terjadwal', 'Berjalan', 'Selesai', 'Dibatalkan') NOT NULL DEFAULT 'Terjadwal',
    INDEX idx_jadwal_tanggal_status (tanggal_operasi, status_perjalanan),
    CONSTRAINT fk_jadwal_koridor FOREIGN KEY (id_koridor)
        REFERENCES koridor(id_koridor) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_jadwal_bus FOREIGN KEY (id_bus)
        REFERENCES armada_bus(id_bus) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_jadwal_sopir FOREIGN KEY (id_sopir)
        REFERENCES sopir(id_sopir) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE log_kedatangan (
    id_log           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_jadwal        INT UNSIGNED NOT NULL,
    id_halte         INT UNSIGNED NOT NULL,
    waktu_rencana    DATETIME NOT NULL,
    waktu_aktual     DATETIME NULL DEFAULT NULL,
    selisih_menit    INT NULL DEFAULT NULL,
    status_ketepatan ENUM('Terjadwal', 'Lebih Awal', 'Tepat Waktu', 'Terlambat') NOT NULL DEFAULT 'Terjadwal',
    catatan          VARCHAR(200) NULL DEFAULT NULL,
    CONSTRAINT uq_log_jadwal_halte UNIQUE (id_jadwal, id_halte),
    INDEX idx_log_waktu_status (waktu_rencana, status_ketepatan),
    CONSTRAINT fk_log_jadwal FOREIGN KEY (id_jadwal)
        REFERENCES jadwal_perjalanan(id_jadwal) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_log_halte FOREIGN KEY (id_halte)
        REFERENCES halte(id_halte) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ============================================================================
-- 3. TRIGGERS (OTOMATISASI SELISIH MENIT & STATUS KETEPATAN)
-- ============================================================================

DELIMITER //

CREATE TRIGGER trg_log_kedatangan_bi
BEFORE INSERT ON log_kedatangan
FOR EACH ROW
BEGIN
    IF NEW.waktu_aktual IS NULL THEN
        SET NEW.selisih_menit = NULL;
        SET NEW.status_ketepatan = 'Terjadwal';
    ELSE
        SET NEW.selisih_menit = TIMESTAMPDIFF(MINUTE, NEW.waktu_rencana, NEW.waktu_aktual);
        IF NEW.selisih_menit < 0 THEN
            SET NEW.status_ketepatan = 'Lebih Awal';
        ELSEIF NEW.selisih_menit <= 5 THEN
            SET NEW.status_ketepatan = 'Tepat Waktu';
        ELSE
            SET NEW.status_ketepatan = 'Terlambat';
        END IF;
    END IF;
END //

CREATE TRIGGER trg_log_kedatangan_bu
BEFORE UPDATE ON log_kedatangan
FOR EACH ROW
BEGIN
    IF NEW.waktu_aktual IS NULL THEN
        SET NEW.selisih_menit = NULL;
        SET NEW.status_ketepatan = 'Terjadwal';
    ELSE
        SET NEW.selisih_menit = TIMESTAMPDIFF(MINUTE, NEW.waktu_rencana, NEW.waktu_aktual);
        IF NEW.selisih_menit < 0 THEN
            SET NEW.status_ketepatan = 'Lebih Awal';
        ELSEIF NEW.selisih_menit <= 5 THEN
            SET NEW.status_ketepatan = 'Tepat Waktu';
        ELSE
            SET NEW.status_ketepatan = 'Terlambat';
        END IF;
    END IF;
END //

-- ============================================================================
-- 4. STORED PROCEDURE (GENERATE RENCANA KEDATANGAN PER HALTE)
-- ============================================================================

CREATE PROCEDURE sp_generate_log_jadwal(IN p_id_jadwal INT UNSIGNED)
BEGIN
    DECLARE v_id_koridor INT UNSIGNED;
    DECLARE v_tgl_operasi DATE;
    DECLARE v_jam_berangkat TIME;

    SELECT id_koridor, tanggal_operasi, jam_berangkat
      INTO v_id_koridor, v_tgl_operasi, v_jam_berangkat
      FROM jadwal_perjalanan
     WHERE id_jadwal = p_id_jadwal;

    IF v_id_koridor IS NOT NULL THEN
        INSERT IGNORE INTO log_kedatangan (id_jadwal, id_halte, waktu_rencana)
        SELECT
            p_id_jadwal,
            rh.id_halte,
            DATE_ADD(TIMESTAMP(v_tgl_operasi, v_jam_berangkat), INTERVAL rh.estimasi_menit_dari_awal MINUTE)
        FROM rute_halte rh
        WHERE rh.id_koridor = v_id_koridor
        ORDER BY rh.urutan_halte ASC;
    END IF;
END //

DELIMITER ;

-- ============================================================================
-- 5. VIEWS (PAPAN HALTE PUBLIK & REKAP ON-TIME PERFORMANCE)
-- ============================================================================

CREATE OR REPLACE VIEW v_papan_halte AS
SELECT
    lk.id_log,
    lk.id_jadwal,
    lk.id_halte,
    h.kode_halte,
    h.nama_halte,
    h.kecamatan,
    k.id_koridor,
    k.kode_koridor,
    k.nama_koridor,
    k.titik_awal,
    k.titik_akhir,
    rh.urutan_halte,
    ab.kode_lambung,
    ab.no_polisi,
    s.nama_sopir,
    jp.tanggal_operasi,
    jp.jam_berangkat,
    jp.status_perjalanan,
    lk.waktu_rencana,
    lk.waktu_aktual,
    lk.selisih_menit,
    lk.status_ketepatan,
    lk.catatan
FROM log_kedatangan lk
JOIN jadwal_perjalanan jp ON lk.id_jadwal = jp.id_jadwal
JOIN koridor k            ON jp.id_koridor = k.id_koridor
JOIN halte h              ON lk.id_halte = h.id_halte
LEFT JOIN rute_halte rh   ON rh.id_koridor = k.id_koridor AND rh.id_halte = h.id_halte
JOIN armada_bus ab        ON jp.id_bus = ab.id_bus
JOIN sopir s              ON jp.id_sopir = s.id_sopir;

CREATE OR REPLACE VIEW v_rekap_ketepatan_koridor AS
SELECT
    k.id_koridor,
    k.kode_koridor,
    k.nama_koridor,
    COUNT(lk.id_log) AS total_log,
    SUM(CASE WHEN lk.status_ketepatan <> 'Terjadwal' THEN 1 ELSE 0 END) AS total_terealisasi,
    SUM(CASE WHEN lk.status_ketepatan = 'Lebih Awal' THEN 1 ELSE 0 END) AS jml_lebih_awal,
    SUM(CASE WHEN lk.status_ketepatan = 'Tepat Waktu' THEN 1 ELSE 0 END) AS jml_tepat_waktu,
    SUM(CASE WHEN lk.status_ketepatan = 'Terlambat' THEN 1 ELSE 0 END) AS jml_terlambat,
    ROUND(AVG(CASE WHEN lk.status_ketepatan <> 'Terjadwal' THEN lk.selisih_menit END), 1) AS rata_selisih_menit,
    ROUND(
        CASE
            WHEN SUM(CASE WHEN lk.status_ketepatan <> 'Terjadwal' THEN 1 ELSE 0 END) = 0 THEN 0
            ELSE (
                SUM(CASE WHEN lk.status_ketepatan IN ('Tepat Waktu', 'Lebih Awal') THEN 1 ELSE 0 END) * 100.0
                / SUM(CASE WHEN lk.status_ketepatan <> 'Terjadwal' THEN 1 ELSE 0 END)
            )
        END, 1
    ) AS persen_otp
FROM koridor k
LEFT JOIN jadwal_perjalanan jp ON jp.id_koridor = k.id_koridor
LEFT JOIN log_kedatangan lk    ON lk.id_jadwal = jp.id_jadwal
GROUP BY k.id_koridor, k.kode_koridor, k.nama_koridor;

CREATE OR REPLACE VIEW v_rekap_ketepatan_halte AS
SELECT
    h.id_halte,
    h.kode_halte,
    h.nama_halte,
    h.kecamatan,
    COUNT(lk.id_log) AS total_log,
    SUM(CASE WHEN lk.status_ketepatan <> 'Terjadwal' THEN 1 ELSE 0 END) AS total_terealisasi,
    SUM(CASE WHEN lk.status_ketepatan IN ('Tepat Waktu', 'Lebih Awal') THEN 1 ELSE 0 END) AS jml_tepat_atau_awal,
    SUM(CASE WHEN lk.status_ketepatan = 'Terlambat' THEN 1 ELSE 0 END) AS jml_terlambat,
    ROUND(AVG(CASE WHEN lk.status_ketepatan <> 'Terjadwal' THEN lk.selisih_menit END), 1) AS rata_selisih_menit,
    ROUND(
        CASE
            WHEN SUM(CASE WHEN lk.status_ketepatan <> 'Terjadwal' THEN 1 ELSE 0 END) = 0 THEN 0
            ELSE (
                SUM(CASE WHEN lk.status_ketepatan IN ('Tepat Waktu', 'Lebih Awal') THEN 1 ELSE 0 END) * 100.0
                / SUM(CASE WHEN lk.status_ketepatan <> 'Terjadwal' THEN 1 ELSE 0 END)
            )
        END, 1
    ) AS persen_otp
FROM halte h
LEFT JOIN log_kedatangan lk ON lk.id_halte = h.id_halte
GROUP BY h.id_halte, h.kode_halte, h.nama_halte, h.kecamatan;

-- ============================================================================
-- 6. SEED DATA (KONTEKS TRANS PALU)
-- ============================================================================

-- Password default: admin123
INSERT INTO admin (username, password_hash, nama_lengkap) VALUES
('admin', '$2y$10$S1JTuNyeTgFgCLJaEbZBmOLktkyN.QgPVYv8bgAjhnGbvEy0mSUNO', 'Administrator Trans Palu'),
('operator', '$2y$10$S1JTuNyeTgFgCLJaEbZBmOLktkyN.QgPVYv8bgAjhnGbvEy0mSUNO', 'Operator Dishub Kota Palu');

INSERT INTO halte (kode_halte, nama_halte, alamat, kecamatan, fasilitas, status_halte) VALUES
('HLT-01', 'Halte Kampus UNTAD Tondo', 'Jl. Soekarno-Hatta KM 9, Tondo', 'Mantikulore', 'Shelter Tertutup, Kursi, Penerangan, Papan Rute', 'Aktif'),
('HLT-02', 'Halte RSUD Undata', 'Jl. Trans Sulawesi, Talise', 'Mantikulore', 'Shelter Tertutup, Kursi, Jalur Disabilitas', 'Aktif'),
('HLT-03', 'Halte Pantai Talise', 'Jl. Cut Mutia, Kawasan Teluk Palu', 'Palu Timur', 'Shelter, Kursi, Lampu Jalan, Papan Rute', 'Aktif'),
('HLT-04', 'Halte Taman GOR', 'Jl. Moh. Hatta, Lolu Utara', 'Palu Timur', 'Shelter Tertutup, Kursi, CCTV, Papan Rute', 'Aktif'),
('HLT-05', 'Halte Mall Tatura', 'Jl. Emy Saelan No. 19', 'Palu Selatan', 'Shelter Tertutup, Kursi, Penerangan', 'Aktif'),
('HLT-06', 'Halte Bandara Mutiara SIS Al-Jufrie', 'Jl. Abdurrahman Saleh, Birobuli Utara', 'Palu Selatan', 'Shelter AC, Kursi, CCTV, Papan Informasi', 'Aktif'),
('HLT-07', 'Halte Terminal Mamboro', 'Jl. Trans Sulawesi, Mamboro', 'Palu Utara', 'Shelter Besar, Ruang Tunggu, Toilet, Papan Rute', 'Aktif'),
('HLT-08', 'Halte Jl. Sudirman', 'Jl. Jenderal Sudirman, Besusu Tengah', 'Palu Timur', 'Shelter, Kursi, Penerangan', 'Aktif'),
('HLT-09', 'Halte Palu Grand Mall', 'Jl. Diponegoro No. 77, Lere', 'Palu Barat', 'Shelter Tertutup, Kursi, CCTV, Papan Rute', 'Aktif'),
('HLT-10', 'Halte Pasar Inpres Manonda', 'Jl. Imam Bonjol, Kamonji', 'Palu Barat', 'Shelter, Kursi, Penerangan', 'Aktif'),
('HLT-11', 'Halte Masjid Agung Darussalam', 'Jl. WR Supratman, Kamonji', 'Palu Barat', 'Shelter, Kursi, Papan Rute', 'Aktif'),
('HLT-12', 'Halte Terminal Tipo', 'Jl. Malonda, Tipo', 'Ulujadi', 'Shelter Besar, Kursi, Penerangan, Papan Rute', 'Aktif');

INSERT INTO koridor (kode_koridor, nama_koridor, titik_awal, titik_akhir, tarif_rp, status_koridor) VALUES
('K1', 'Koridor 1: Kampus UNTAD - Bandara Mutiara', 'Halte Kampus UNTAD Tondo', 'Halte Bandara Mutiara SIS Al-Jufrie', 5000, 'Aktif'),
('K2', 'Koridor 2: Terminal Mamboro - Palu Grand Mall', 'Halte Terminal Mamboro', 'Halte Palu Grand Mall', 5000, 'Aktif'),
('K3', 'Koridor 3: Pasar Inpres Manonda - Terminal Tipo', 'Halte Pasar Inpres Manonda', 'Halte Terminal Tipo', 5000, 'Aktif');

-- Pemetaan Urutan Halte & Estimasi Waktu per Koridor (M:N)
-- Koridor 1 (id=1)
INSERT INTO rute_halte (id_koridor, id_halte, urutan_halte, estimasi_menit_dari_awal) VALUES
(1, 1, 1, 0),
(1, 2, 2, 8),
(1, 3, 3, 18),
(1, 4, 4, 28),
(1, 5, 5, 38),
(1, 6, 6, 50);

-- Koridor 2 (id=2)
INSERT INTO rute_halte (id_koridor, id_halte, urutan_halte, estimasi_menit_dari_awal) VALUES
(2, 7, 1, 0),
(2, 1, 2, 14),
(2, 3, 3, 30),
(2, 8, 4, 38),
(2, 9, 5, 46);

-- Koridor 3 (id=3)
INSERT INTO rute_halte (id_koridor, id_halte, urutan_halte, estimasi_menit_dari_awal) VALUES
(3, 10, 1, 0),
(3, 11, 2, 10),
(3, 4, 3, 20),
(3, 9, 4, 30),
(3, 12, 5, 45);

INSERT INTO armada_bus (no_polisi, kode_lambung, kapasitas, tahun_operasi, status_bus) VALUES
('DN 7011 AU', 'TP-01', 32, 2022, 'Aktif'),
('DN 7012 AU', 'TP-02', 32, 2022, 'Aktif'),
('DN 7013 AU', 'TP-03', 30, 2023, 'Aktif'),
('DN 7014 AU', 'TP-04', 30, 2023, 'Aktif'),
('DN 7015 AU', 'TP-05', 32, 2024, 'Aktif'),
('DN 7016 AU', 'TP-06', 28, 2021, 'Perawatan');

INSERT INTO sopir (no_sim, nama_sopir, no_hp, status_sopir) VALUES
('SIM-B2-720101', 'Rahmat Hidayat', '081245011101', 'Aktif'),
('SIM-B2-720102', 'Hendra Wijaya', '081245011102', 'Aktif'),
('SIM-B1-720103', 'Faisal Pratama', '081245011103', 'Aktif'),
('SIM-B2-720104', 'Syarifuddin', '081245011104', 'Aktif'),
('SIM-B1-720105', 'Andi Saputra', '081245011105', 'Aktif'),
('SIM-B1-720106', 'Budiman Putra', '081245011106', 'Cuti');

-- Jadwal Perjalanan (Kemarin + Hari Ini agar selalu relevan saat demo)
INSERT INTO jadwal_perjalanan (id_koridor, id_bus, id_sopir, tanggal_operasi, jam_berangkat, status_perjalanan) VALUES
(1, 1, 1, DATE_SUB(CURDATE(), INTERVAL 1 DAY), '07:00:00', 'Selesai'),
(2, 2, 2, DATE_SUB(CURDATE(), INTERVAL 1 DAY), '08:00:00', 'Selesai'),
(3, 3, 3, DATE_SUB(CURDATE(), INTERVAL 1 DAY), '09:00:00', 'Selesai'),
(1, 4, 4, CURDATE(), '07:00:00', 'Selesai'),
(2, 5, 5, CURDATE(), '09:30:00', 'Berjalan'),
(3, 1, 1, CURDATE(), '13:00:00', 'Terjadwal');

-- Generate log kedatangan otomatis melalui Stored Procedure
CALL sp_generate_log_jadwal(1);
CALL sp_generate_log_jadwal(2);
CALL sp_generate_log_jadwal(3);
CALL sp_generate_log_jadwal(4);
CALL sp_generate_log_jadwal(5);
CALL sp_generate_log_jadwal(6);

-- Update waktu_aktual agar Trigger otomatis menghitung selisih_menit & status_ketepatan
-- Jadwal 1 (Selesai - kemarin, K1)
UPDATE log_kedatangan SET waktu_aktual = DATE_ADD(waktu_rencana, INTERVAL 0 MINUTE),  catatan = 'Berangkat tepat waktu' WHERE id_jadwal = 1 AND id_halte = 1;
UPDATE log_kedatangan SET waktu_aktual = DATE_ADD(waktu_rencana, INTERVAL 2 MINUTE),  catatan = 'Lalu lintas lancar' WHERE id_jadwal = 1 AND id_halte = 2;
UPDATE log_kedatangan SET waktu_aktual = DATE_ADD(waktu_rencana, INTERVAL 4 MINUTE),  catatan = 'Normal' WHERE id_jadwal = 1 AND id_halte = 3;
UPDATE log_kedatangan SET waktu_aktual = DATE_ADD(waktu_rencana, INTERVAL 8 MINUTE),  catatan = 'Antrean lampu merah Jl. Moh. Hatta' WHERE id_jadwal = 1 AND id_halte = 4;
UPDATE log_kedatangan SET waktu_aktual = DATE_ADD(waktu_rencana, INTERVAL 6 MINUTE),  catatan = 'Padat merayap area mall' WHERE id_jadwal = 1 AND id_halte = 5;
UPDATE log_kedatangan SET waktu_aktual = DATE_ADD(waktu_rencana, INTERVAL 3 MINUTE),  catatan = 'Tiba di tujuan akhir' WHERE id_jadwal = 1 AND id_halte = 6;

-- Jadwal 2 (Selesai - kemarin, K2)
UPDATE log_kedatangan SET waktu_aktual = DATE_ADD(waktu_rencana, INTERVAL -1 MINUTE), catatan = 'Armada siap lebih awal' WHERE id_jadwal = 2 AND id_halte = 7;
UPDATE log_kedatangan SET waktu_aktual = DATE_ADD(waktu_rencana, INTERVAL 1 MINUTE),  catatan = 'Penumpang mahasiswa ramai' WHERE id_jadwal = 2 AND id_halte = 1;
UPDATE log_kedatangan SET waktu_aktual = DATE_ADD(waktu_rencana, INTERVAL 2 MINUTE),  catatan = 'Lancar' WHERE id_jadwal = 2 AND id_halte = 3;
UPDATE log_kedatangan SET waktu_aktual = DATE_ADD(waktu_rencana, INTERVAL 7 MINUTE),  catatan = 'Kepadatan jam kerja Jl. Sudirman' WHERE id_jadwal = 2 AND id_halte = 8;
UPDATE log_kedatangan SET waktu_aktual = DATE_ADD(waktu_rencana, INTERVAL 5 MINUTE),  catatan = 'Tiba sesuai batas toleransi' WHERE id_jadwal = 2 AND id_halte = 9;

-- Jadwal 3 (Selesai - kemarin, K3)
UPDATE log_kedatangan SET waktu_aktual = DATE_ADD(waktu_rencana, INTERVAL 0 MINUTE),  catatan = 'Berangkat tepat waktu' WHERE id_jadwal = 3 AND id_halte = 10;
UPDATE log_kedatangan SET waktu_aktual = DATE_ADD(waktu_rencana, INTERVAL 3 MINUTE),  catatan = 'Normal' WHERE id_jadwal = 3 AND id_halte = 11;
UPDATE log_kedatangan SET waktu_aktual = DATE_ADD(waktu_rencana, INTERVAL 10 MINUTE), catatan = 'Hujan ringan di pusat kota' WHERE id_jadwal = 3 AND id_halte = 4;
UPDATE log_kedatangan SET waktu_aktual = DATE_ADD(waktu_rencana, INTERVAL 9 MINUTE),  catatan = 'Imbas kepadatan sebelumnya' WHERE id_jadwal = 3 AND id_halte = 9;
UPDATE log_kedatangan SET waktu_aktual = DATE_ADD(waktu_rencana, INTERVAL 4 MINUTE),  catatan = 'Lancar menuju Tipo' WHERE id_jadwal = 3 AND id_halte = 12;

-- Jadwal 4 (Selesai - hari ini, K1)
UPDATE log_kedatangan SET waktu_aktual = DATE_ADD(waktu_rencana, INTERVAL -2 MINUTE), catatan = 'Persiapan pagi cepat' WHERE id_jadwal = 4 AND id_halte = 1;
UPDATE log_kedatangan SET waktu_aktual = DATE_ADD(waktu_rencana, INTERVAL 1 MINUTE),  catatan = 'Normal' WHERE id_jadwal = 4 AND id_halte = 2;
UPDATE log_kedatangan SET waktu_aktual = DATE_ADD(waktu_rencana, INTERVAL 3 MINUTE),  catatan = 'Lancar' WHERE id_jadwal = 4 AND id_halte = 3;
UPDATE log_kedatangan SET waktu_aktual = DATE_ADD(waktu_rencana, INTERVAL 4 MINUTE),  catatan = 'Normal' WHERE id_jadwal = 4 AND id_halte = 4;
UPDATE log_kedatangan SET waktu_aktual = DATE_ADD(waktu_rencana, INTERVAL 7 MINUTE),  catatan = 'Kemacetan simpang Emy Saelan' WHERE id_jadwal = 4 AND id_halte = 5;
UPDATE log_kedatangan SET waktu_aktual = DATE_ADD(waktu_rencana, INTERVAL 4 MINUTE),  catatan = 'Tiba aman di Bandara' WHERE id_jadwal = 4 AND id_halte = 6;

-- Jadwal 5 (Berjalan - hari ini, K2: 3 halte sudah tiba, 2 halte masih Terjadwal)
UPDATE log_kedatangan SET waktu_aktual = DATE_ADD(waktu_rencana, INTERVAL 0 MINUTE),  catatan = 'Berangkat tepat waktu' WHERE id_jadwal = 5 AND id_halte = 7;
UPDATE log_kedatangan SET waktu_aktual = DATE_ADD(waktu_rencana, INTERVAL 3 MINUTE),  catatan = 'Ramai penumpang kampus' WHERE id_jadwal = 5 AND id_halte = 1;
UPDATE log_kedatangan SET waktu_aktual = DATE_ADD(waktu_rencana, INTERVAL 6 MINUTE),  catatan = 'Kendala antrean persimpangan Talise' WHERE id_jadwal = 5 AND id_halte = 3;
-- Halte 8 dan 9 dibiarkan NULL (status_ketepatan = 'Terjadwal') agar bisa didemokan tombol "Tiba Sekarang"

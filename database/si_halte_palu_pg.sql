-- ============================================================================
-- SI-HALTE PALU (PostgreSQL / PL/pgSQL — Supabase / Neon / Vercel Ready)
-- Sistem Informasi Monitoring Jadwal dan Kedatangan Bus Halte Trans Palu
-- ============================================================================

-- Bersihkan objek lama jika dijalankan ulang
DROP VIEW IF EXISTS v_rekap_ketepatan_halte;
DROP VIEW IF EXISTS v_rekap_ketepatan_koridor;
DROP VIEW IF EXISTS v_papan_halte;
DROP FUNCTION IF EXISTS sp_generate_log_jadwal(INT);
DROP TRIGGER IF EXISTS trg_log_kedatangan_bu ON log_kedatangan;
DROP TRIGGER IF EXISTS trg_log_kedatangan_bi ON log_kedatangan;
DROP FUNCTION IF EXISTS fn_log_kedatangan_hitung();

DROP TABLE IF EXISTS log_kedatangan;
DROP TABLE IF EXISTS jadwal_perjalanan;
DROP TABLE IF EXISTS rute_halte;
DROP TABLE IF EXISTS sopir;
DROP TABLE IF EXISTS armada_bus;
DROP TABLE IF EXISTS koridor;
DROP TABLE IF EXISTS halte;
DROP TABLE IF EXISTS admin;

DROP TYPE IF EXISTS status_halte_enum;
DROP TYPE IF EXISTS status_aktif_enum;
DROP TYPE IF EXISTS status_bus_enum;
DROP TYPE IF EXISTS status_sopir_enum;
DROP TYPE IF EXISTS status_perjalanan_enum;
DROP TYPE IF EXISTS status_ketepatan_enum;

-- ============================================================================
-- 1. TIPE ENUM
-- ============================================================================

CREATE TYPE status_halte_enum AS ENUM ('Aktif', 'Perbaikan', 'Nonaktif');
CREATE TYPE status_aktif_enum AS ENUM ('Aktif', 'Nonaktif');
CREATE TYPE status_bus_enum AS ENUM ('Aktif', 'Perawatan', 'Nonaktif');
CREATE TYPE status_sopir_enum AS ENUM ('Aktif', 'Cuti', 'Nonaktif');
CREATE TYPE status_perjalanan_enum AS ENUM ('Terjadwal', 'Berjalan', 'Selesai', 'Dibatalkan');
CREATE TYPE status_ketepatan_enum AS ENUM ('Terjadwal', 'Lebih Awal', 'Tepat Waktu', 'Terlambat');

-- ============================================================================
-- 2. TABEL MASTER & AUTENTIKASI (8 TABEL - 3NF)
-- ============================================================================

CREATE TABLE admin (
    id_admin      SERIAL PRIMARY KEY,
    username      VARCHAR(40)  NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    nama_lengkap  VARCHAR(80)  NOT NULL,
    dibuat_pada   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE halte (
    id_halte     SERIAL PRIMARY KEY,
    kode_halte   VARCHAR(10)       NOT NULL UNIQUE,
    nama_halte   VARCHAR(100)      NOT NULL,
    alamat       VARCHAR(180)      NOT NULL,
    kecamatan    VARCHAR(60)       NOT NULL,
    fasilitas    VARCHAR(180)      NOT NULL DEFAULT '-',
    status_halte status_halte_enum NOT NULL DEFAULT 'Aktif'
);

CREATE TABLE koridor (
    id_koridor     SERIAL PRIMARY KEY,
    kode_koridor   VARCHAR(10)       NOT NULL UNIQUE,
    nama_koridor   VARCHAR(120)      NOT NULL,
    titik_awal     VARCHAR(100)      NOT NULL,
    titik_akhir    VARCHAR(100)      NOT NULL,
    tarif_rp       INTEGER           NOT NULL DEFAULT 5000 CHECK (tarif_rp >= 0),
    status_koridor status_aktif_enum NOT NULL DEFAULT 'Aktif'
);

CREATE TABLE rute_halte (
    id_rute_halte            SERIAL PRIMARY KEY,
    id_koridor               INTEGER  NOT NULL REFERENCES koridor(id_koridor) ON UPDATE CASCADE ON DELETE CASCADE,
    id_halte                 INTEGER  NOT NULL REFERENCES halte(id_halte) ON UPDATE CASCADE ON DELETE RESTRICT,
    urutan_halte             SMALLINT NOT NULL CHECK (urutan_halte >= 1),
    estimasi_menit_dari_awal SMALLINT NOT NULL DEFAULT 0 CHECK (estimasi_menit_dari_awal >= 0),
    CONSTRAINT uq_rute_koridor_halte UNIQUE (id_koridor, id_halte),
    CONSTRAINT uq_rute_koridor_urutan UNIQUE (id_koridor, urutan_halte)
);

CREATE TABLE armada_bus (
    id_bus        SERIAL PRIMARY KEY,
    no_polisi     VARCHAR(15)     NOT NULL UNIQUE,
    kode_lambung  VARCHAR(15)     NOT NULL UNIQUE,
    kapasitas     SMALLINT        NOT NULL DEFAULT 30 CHECK (kapasitas >= 10),
    tahun_operasi SMALLINT        NOT NULL,
    status_bus    status_bus_enum NOT NULL DEFAULT 'Aktif'
);

CREATE TABLE sopir (
    id_sopir     SERIAL PRIMARY KEY,
    no_sim       VARCHAR(25)       NOT NULL UNIQUE,
    nama_sopir   VARCHAR(80)       NOT NULL,
    no_hp        VARCHAR(20)       NOT NULL,
    status_sopir status_sopir_enum NOT NULL DEFAULT 'Aktif'
);

-- ============================================================================
-- 3. TABEL TRANSAKSI / OPERASIONAL
-- ============================================================================

CREATE TABLE jadwal_perjalanan (
    id_jadwal         SERIAL PRIMARY KEY,
    id_koridor        INTEGER                NOT NULL REFERENCES koridor(id_koridor) ON UPDATE CASCADE ON DELETE RESTRICT,
    id_bus            INTEGER                NOT NULL REFERENCES armada_bus(id_bus) ON UPDATE CASCADE ON DELETE RESTRICT,
    id_sopir          INTEGER                NOT NULL REFERENCES sopir(id_sopir) ON UPDATE CASCADE ON DELETE RESTRICT,
    tanggal_operasi   DATE                   NOT NULL,
    jam_berangkat     TIME                   NOT NULL,
    status_perjalanan status_perjalanan_enum NOT NULL DEFAULT 'Terjadwal'
);

CREATE INDEX idx_jadwal_tanggal_status ON jadwal_perjalanan (tanggal_operasi, status_perjalanan);

CREATE TABLE log_kedatangan (
    id_log           SERIAL PRIMARY KEY,
    id_jadwal        INTEGER               NOT NULL REFERENCES jadwal_perjalanan(id_jadwal) ON UPDATE CASCADE ON DELETE CASCADE,
    id_halte         INTEGER               NOT NULL REFERENCES halte(id_halte) ON UPDATE CASCADE ON DELETE RESTRICT,
    waktu_rencana    TIMESTAMP             NOT NULL,
    waktu_aktual     TIMESTAMP             NULL DEFAULT NULL,
    selisih_menit    INTEGER               NULL DEFAULT NULL,
    status_ketepatan status_ketepatan_enum NOT NULL DEFAULT 'Terjadwal',
    catatan          VARCHAR(200)          NULL DEFAULT NULL,
    CONSTRAINT uq_log_jadwal_halte UNIQUE (id_jadwal, id_halte)
);

CREATE INDEX idx_log_waktu_status ON log_kedatangan (waktu_rencana, status_ketepatan);

-- ============================================================================
-- 4. PL/pgSQL TRIGGER (OTOMATISASI SELISIH MENIT & STATUS KETEPATAN)
-- ============================================================================

CREATE OR REPLACE FUNCTION fn_log_kedatangan_hitung()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.waktu_aktual IS NULL THEN
        NEW.selisih_menit := NULL;
        NEW.status_ketepatan := 'Terjadwal';
    ELSE
        NEW.selisih_menit := FLOOR(EXTRACT(EPOCH FROM (NEW.waktu_aktual - NEW.waktu_rencana)) / 60)::INTEGER;
        IF NEW.selisih_menit < 0 THEN
            NEW.status_ketepatan := 'Lebih Awal';
        ELSIF NEW.selisih_menit <= 5 THEN
            NEW.status_ketepatan := 'Tepat Waktu';
        ELSE
            NEW.status_ketepatan := 'Terlambat';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_log_kedatangan_bi
BEFORE INSERT ON log_kedatangan
FOR EACH ROW
EXECUTE FUNCTION fn_log_kedatangan_hitung();

CREATE TRIGGER trg_log_kedatangan_bu
BEFORE UPDATE ON log_kedatangan
FOR EACH ROW
EXECUTE FUNCTION fn_log_kedatangan_hitung();

-- ============================================================================
-- 5. PL/pgSQL STORED FUNCTION (GENERATE RENCANA KEDATANGAN PER HALTE)
-- ============================================================================

CREATE OR REPLACE FUNCTION sp_generate_log_jadwal(p_id_jadwal INT)
RETURNS INT
LANGUAGE plpgsql
AS $$
DECLARE
    v_id_koridor    INT;
    v_tgl_operasi   DATE;
    v_jam_berangkat TIME;
    v_inserted      INT := 0;
BEGIN
    SELECT id_koridor, tanggal_operasi, jam_berangkat
      INTO v_id_koridor, v_tgl_operasi, v_jam_berangkat
      FROM jadwal_perjalanan
     WHERE id_jadwal = p_id_jadwal;

    IF v_id_koridor IS NOT NULL THEN
        INSERT INTO log_kedatangan (id_jadwal, id_halte, waktu_rencana)
        SELECT
            p_id_jadwal,
            rh.id_halte,
            (v_tgl_operasi + v_jam_berangkat) + MAKE_INTERVAL(mins => rh.estimasi_menit_dari_awal::INT)
        FROM rute_halte rh
        WHERE rh.id_koridor = v_id_koridor
        ORDER BY rh.urutan_halte ASC
        ON CONFLICT (id_jadwal, id_halte) DO NOTHING;

        GET DIAGNOSTICS v_inserted = ROW_COUNT;
    END IF;

    RETURN v_inserted;
END;
$$;

-- ============================================================================
-- 6. VIEWS (PAPAN HALTE PUBLIK & REKAP ON-TIME PERFORMANCE)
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
    COUNT(lk.id_log)::INT AS total_log,
    COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan <> 'Terjadwal')::INT AS total_terealisasi,
    COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan = 'Lebih Awal')::INT AS jml_lebih_awal,
    COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan = 'Tepat Waktu')::INT AS jml_tepat_waktu,
    COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan = 'Terlambat')::INT AS jml_terlambat,
    ROUND(AVG(lk.selisih_menit) FILTER (WHERE lk.status_ketepatan <> 'Terjadwal'), 1) AS rata_selisih_menit,
    ROUND(
        CASE
            WHEN COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan <> 'Terjadwal') = 0 THEN 0
            ELSE (
                COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan IN ('Tepat Waktu', 'Lebih Awal')) * 100.0
                / COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan <> 'Terjadwal')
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
    COUNT(lk.id_log)::INT AS total_log,
    COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan <> 'Terjadwal')::INT AS total_terealisasi,
    COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan IN ('Tepat Waktu', 'Lebih Awal'))::INT AS jml_tepat_atau_awal,
    COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan = 'Terlambat')::INT AS jml_terlambat,
    ROUND(AVG(lk.selisih_menit) FILTER (WHERE lk.status_ketepatan <> 'Terjadwal'), 1) AS rata_selisih_menit,
    ROUND(
        CASE
            WHEN COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan <> 'Terjadwal') = 0 THEN 0
            ELSE (
                COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan IN ('Tepat Waktu', 'Lebih Awal')) * 100.0
                / COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan <> 'Terjadwal')
            )
        END, 1
    ) AS persen_otp
FROM halte h
LEFT JOIN log_kedatangan lk ON lk.id_halte = h.id_halte
GROUP BY h.id_halte, h.kode_halte, h.nama_halte, h.kecamatan;

-- ============================================================================
-- 7. SEED DATA (KONTEKS TRANS PALU)
-- ============================================================================

-- Password default: admin123 (bcrypt)
INSERT INTO admin (username, password_hash, nama_lengkap) VALUES
('admin', '$2b$10$S1JTuNyeTgFgCLJaEbZBmOLktkyN.QgPVYv8bgAjhnGbvEy0mSUNO', 'Administrator Trans Palu'),
('operator', '$2b$10$S1JTuNyeTgFgCLJaEbZBmOLktkyN.QgPVYv8bgAjhnGbvEy0mSUNO', 'Operator Dishub Kota Palu');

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
INSERT INTO rute_halte (id_koridor, id_halte, urutan_halte, estimasi_menit_dari_awal) VALUES
(1, 1, 1, 0),
(1, 2, 2, 8),
(1, 3, 3, 18),
(1, 4, 4, 28),
(1, 5, 5, 38),
(1, 6, 6, 50),
(2, 7, 1, 0),
(2, 1, 2, 14),
(2, 3, 3, 30),
(2, 8, 4, 38),
(2, 9, 5, 46),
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

-- Jadwal Perjalanan (Kemarin & Hari Ini)
INSERT INTO jadwal_perjalanan (id_koridor, id_bus, id_sopir, tanggal_operasi, jam_berangkat, status_perjalanan) VALUES
(1, 1, 1, CURRENT_DATE - INTERVAL '1 day', '07:00:00', 'Selesai'),
(2, 2, 2, CURRENT_DATE - INTERVAL '1 day', '08:00:00', 'Selesai'),
(3, 3, 3, CURRENT_DATE - INTERVAL '1 day', '09:00:00', 'Selesai'),
(1, 4, 4, CURRENT_DATE, '07:00:00', 'Selesai'),
(2, 5, 5, CURRENT_DATE, '09:30:00', 'Berjalan'),
(3, 1, 1, CURRENT_DATE, '13:00:00', 'Terjadwal');

-- Generate rencana kedatangan otomatis via PL/pgSQL Function
SELECT sp_generate_log_jadwal(1);
SELECT sp_generate_log_jadwal(2);
SELECT sp_generate_log_jadwal(3);
SELECT sp_generate_log_jadwal(4);
SELECT sp_generate_log_jadwal(5);
SELECT sp_generate_log_jadwal(6);

-- Update waktu_aktual agar PL/pgSQL Trigger menghitung selisih_menit & status_ketepatan
UPDATE log_kedatangan SET waktu_aktual = waktu_rencana + INTERVAL '0 minutes',  catatan = 'Berangkat tepat waktu' WHERE id_jadwal = 1 AND id_halte = 1;
UPDATE log_kedatangan SET waktu_aktual = waktu_rencana + INTERVAL '2 minutes',  catatan = 'Lalu lintas lancar' WHERE id_jadwal = 1 AND id_halte = 2;
UPDATE log_kedatangan SET waktu_aktual = waktu_rencana + INTERVAL '4 minutes',  catatan = 'Normal' WHERE id_jadwal = 1 AND id_halte = 3;
UPDATE log_kedatangan SET waktu_aktual = waktu_rencana + INTERVAL '8 minutes',  catatan = 'Antrean lampu merah Jl. Moh. Hatta' WHERE id_jadwal = 1 AND id_halte = 4;
UPDATE log_kedatangan SET waktu_aktual = waktu_rencana + INTERVAL '6 minutes',  catatan = 'Padat merayap area mall' WHERE id_jadwal = 1 AND id_halte = 5;
UPDATE log_kedatangan SET waktu_aktual = waktu_rencana + INTERVAL '3 minutes',  catatan = 'Tiba di tujuan akhir' WHERE id_jadwal = 1 AND id_halte = 6;

UPDATE log_kedatangan SET waktu_aktual = waktu_rencana - INTERVAL '1 minute',   catatan = 'Armada siap lebih awal' WHERE id_jadwal = 2 AND id_halte = 7;
UPDATE log_kedatangan SET waktu_aktual = waktu_rencana + INTERVAL '1 minute',   catatan = 'Penumpang mahasiswa ramai' WHERE id_jadwal = 2 AND id_halte = 1;
UPDATE log_kedatangan SET waktu_aktual = waktu_rencana + INTERVAL '2 minutes',  catatan = 'Lancar' WHERE id_jadwal = 2 AND id_halte = 3;
UPDATE log_kedatangan SET waktu_aktual = waktu_rencana + INTERVAL '7 minutes',  catatan = 'Kepadatan jam kerja Jl. Sudirman' WHERE id_jadwal = 2 AND id_halte = 8;
UPDATE log_kedatangan SET waktu_aktual = waktu_rencana + INTERVAL '5 minutes',  catatan = 'Tiba sesuai batas toleransi' WHERE id_jadwal = 2 AND id_halte = 9;

UPDATE log_kedatangan SET waktu_aktual = waktu_rencana + INTERVAL '0 minutes',  catatan = 'Berangkat tepat waktu' WHERE id_jadwal = 3 AND id_halte = 10;
UPDATE log_kedatangan SET waktu_aktual = waktu_rencana + INTERVAL '3 minutes',  catatan = 'Normal' WHERE id_jadwal = 3 AND id_halte = 11;
UPDATE log_kedatangan SET waktu_aktual = waktu_rencana + INTERVAL '10 minutes', catatan = 'Hujan ringan di pusat kota' WHERE id_jadwal = 3 AND id_halte = 4;
UPDATE log_kedatangan SET waktu_aktual = waktu_rencana + INTERVAL '9 minutes',  catatan = 'Imbas kepadatan sebelumnya' WHERE id_jadwal = 3 AND id_halte = 9;
UPDATE log_kedatangan SET waktu_aktual = waktu_rencana + INTERVAL '4 minutes',  catatan = 'Lancar menuju Tipo' WHERE id_jadwal = 3 AND id_halte = 12;

UPDATE log_kedatangan SET waktu_aktual = waktu_rencana - INTERVAL '2 minutes',  catatan = 'Persiapan pagi cepat' WHERE id_jadwal = 4 AND id_halte = 1;
UPDATE log_kedatangan SET waktu_aktual = waktu_rencana + INTERVAL '1 minute',   catatan = 'Normal' WHERE id_jadwal = 4 AND id_halte = 2;
UPDATE log_kedatangan SET waktu_aktual = waktu_rencana + INTERVAL '3 minutes',  catatan = 'Lancar' WHERE id_jadwal = 4 AND id_halte = 3;
UPDATE log_kedatangan SET waktu_aktual = waktu_rencana + INTERVAL '4 minutes',  catatan = 'Normal' WHERE id_jadwal = 4 AND id_halte = 4;
UPDATE log_kedatangan SET waktu_aktual = waktu_rencana + INTERVAL '7 minutes',  catatan = 'Kemacetan simpang Emy Saelan' WHERE id_jadwal = 4 AND id_halte = 5;
UPDATE log_kedatangan SET waktu_aktual = waktu_rencana + INTERVAL '4 minutes',  catatan = 'Tiba aman di Bandara' WHERE id_jadwal = 4 AND id_halte = 6;

UPDATE log_kedatangan SET waktu_aktual = waktu_rencana + INTERVAL '0 minutes',  catatan = 'Berangkat tepat waktu' WHERE id_jadwal = 5 AND id_halte = 7;
UPDATE log_kedatangan SET waktu_aktual = waktu_rencana + INTERVAL '3 minutes',  catatan = 'Ramai penumpang kampus' WHERE id_jadwal = 5 AND id_halte = 1;
UPDATE log_kedatangan SET waktu_aktual = waktu_rencana + INTERVAL '6 minutes',  catatan = 'Kendala antrean persimpangan Talise' WHERE id_jadwal = 5 AND id_halte = 3;

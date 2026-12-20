# Entity Relationship Diagram (ERD) & Database Design
## Database: `si_halte_palu` (MySQL 8.0 — InnoDB)

Dokumen ini menjabarkan rancangan basis data relasional untuk aplikasi **SI-HALTE Palu** (*Sistem Informasi Monitoring Jadwal dan Kedatangan Bus Halte Trans Palu Berbasis Web dan MySQL*), mencakup diagram ERD, tahapan normalisasi hingga **3NF**, kamus data 8 tabel, integritas referensial, serta rancangan **View, Trigger, dan Stored Procedure**.

---

## 1. Diagram ERD (`si_halte_palu`)

```mermaid
erDiagram
    ADMIN {
        int id_admin PK
        varchar username UK
        varchar password_hash
        varchar nama_lengkap
        timestamp dibuat_pada
    }

    HALTE {
        int id_halte PK
        varchar kode_halte UK
        varchar nama_halte
        varchar alamat
        varchar kecamatan
        varchar fasilitas
        enum status_halte
    }

    KORIDOR {
        int id_koridor PK
        varchar kode_koridor UK
        varchar nama_koridor
        varchar titik_awal
        varchar titik_akhir
        int tarif_rp
        enum status_koridor
    }

    RUTE_HALTE {
        int id_rute_halte PK
        int id_koridor FK
        int id_halte FK
        tinyint urutan_halte
        smallint estimasi_menit_dari_awal
    }

    ARMADA_BUS {
        int id_bus PK
        varchar no_polisi UK
        varchar kode_lambung UK
        tinyint kapasitas
        year tahun_operasi
        enum status_bus
    }

    SOPIR {
        int id_sopir PK
        varchar no_sim UK
        varchar nama_sopir
        varchar no_hp
        enum status_sopir
    }

    JADWAL_PERJALANAN {
        int id_jadwal PK
        int id_koridor FK
        int id_bus FK
        int id_sopir FK
        date tanggal_operasi
        time jam_berangkat
        enum status_perjalanan
    }

    LOG_KEDATANGAN {
        int id_log PK
        int id_jadwal FK
        int id_halte FK
        datetime waktu_rencana
        datetime waktu_aktual
        int selisih_menit
        enum status_ketepatan
        varchar catatan
    }

    KORIDOR ||--o{ RUTE_HALTE : "memiliki urutan"
    HALTE ||--o{ RUTE_HALTE : "dilewati oleh"
    KORIDOR ||--o{ JADWAL_PERJALANAN : "menjadwalkan"
    ARMADA_BUS ||--o{ JADWAL_PERJALANAN : "dioperasikan pada"
    SOPIR ||--o{ JADWAL_PERJALANAN : "mengemudikan"
    JADWAL_PERJALANAN ||--o{ LOG_KEDATANGAN : "menghasilkan log"
    HALTE ||--o{ LOG_KEDATANGAN : "mencatat tiba di"
```

---

## 2. Pemetaan Relasi & Kardinalitas

| Relasi | Kardinalitas | Keterangan Bisnis |
| :--- | :---: | :--- |
| `koridor` ↔ `halte` melalui `rute_halte` | **M : N** (didekomposisi menjadi 1:N & 1:N) | Satu koridor melewati banyak halte secara berurutan, dan satu halte transit (seperti *Halte Taman GOR*, *Halte Pantai Talise*, *Halte UNTAD Tondo*) dapat dilewati oleh lebih dari satu koridor. Tabel penghubung `rute_halte` menyimpan atribut relasi `urutan_halte` dan `estimasi_menit_dari_awal`. |
| `koridor` → `jadwal_perjalanan` | **1 : N** | Satu koridor memiliki banyak jadwal perjalanan (berbagai tanggal dan jam keberangkatan). |
| `armada_bus` → `jadwal_perjalanan` | **1 : N** | Satu armada bus dapat ditugaskan pada banyak jadwal perjalanan berbeda. |
| `sopir` → `jadwal_perjalanan` | **1 : N** | Satu sopir dapat mengemudikan banyak jadwal perjalanan berbeda. |
| `jadwal_perjalanan` → `log_kedatangan` | **1 : N** | Satu jadwal perjalanan menghasilkan banyak catatan kedatangan (1 baris untuk setiap halte sepanjang koridor tersebut). |
| `halte` → `log_kedatangan` | **1 : N** | Satu halte mencatat banyak riwayat kedatangan bus dari berbagai jadwal perjalanan. |
| `admin` *(entitas autentikasi)* | Independen | Menyimpan akun administrator yang login untuk mengelola data dan operasional sistem. |

---

## 3. Tahapan Normalisasi (UNF → 3NF)

### 3.1 Bentuk Tidak Normal (*Unnormalized Form* / UNF)
Pada lembar catatan operasional harian halte manual, seluruh data masih bercampur dalam satu tabel besar dengan atribut berulang (*repeating groups*):

> `Lembar_Monitoring(id_jadwal, tanggal_operasi, jam_berangkat, kode_koridor, nama_koridor, titik_awal, titik_akhir, tarif_rp, no_polisi, kode_lambung, kapasitas, no_sim, nama_sopir, no_hp, {urutan_halte, kode_halte, nama_halte, alamat, kecamatan, fasilitas, estimasi_menit, waktu_rencana, waktu_aktual, selisih_menit, status_ketepatan, catatan})`

### 3.2 Bentuk Normal Pertama (1NF)
- Menghilangkan *repeating groups* daftar halte sehingga setiap sel bernilai atomik (1 baris = 1 kejadian kedatangan bus di 1 halte pada 1 jadwal).
- Kunci komposit sementara: `(id_jadwal, kode_halte)`.
- **Masalah tersisa:** Terjadi ketergantungan parsial (misalnya `nama_halte` hanya bergantung pada `kode_halte`, sedangkan `tanggal_operasi`, `no_polisi`, dan `nama_sopir` hanya bergantung pada `id_jadwal`).

### 3.3 Bentuk Normal Kedua (2NF)
Memisahkan atribut yang bergantung secara parsial ke entitas masing-masing:
1. `halte(id_halte, kode_halte, nama_halte, alamat, kecamatan, fasilitas, status_halte)`
2. `rute_halte(id_rute_halte, id_koridor, id_halte, urutan_halte, estimasi_menit_dari_awal)`
3. `jadwal_sementara(id_jadwal, tanggal_operasi, jam_berangkat, status_perjalanan, kode_koridor, nama_koridor, titik_awal, titik_akhir, tarif_rp, no_polisi, kode_lambung, kapasitas, tahun_operasi, no_sim, nama_sopir, no_hp)`
4. `log_kedatangan(id_log, id_jadwal, id_halte, waktu_rencana, waktu_aktual, selisih_menit, status_ketepatan, catatan)`
- **Masalah tersisa pada `jadwal_sementara`:** Terdapat ketergantungan transitif (`id_jadwal → kode_koridor → nama_koridor, tarif_rp`; `id_jadwal → no_polisi → kapasitas`; `id_jadwal → no_sim → nama_sopir`).

### 3.4 Bentuk Normal Ketiga (3NF)
Menghilangkan seluruh ketergantungan transitif dengan memecah entitas koridor, armada bus, dan sopir, serta menambahkan entitas `admin` untuk autentikasi sistem:
1. `admin`
2. `halte`
3. `koridor`
4. `rute_halte`
5. `armada_bus`
6. `sopir`
7. `jadwal_perjalanan`
8. `log_kedatangan`

Seluruh atribut non-kunci pada 8 tabel di atas kini bergantung penuh dan langsung hanya pada *Primary Key* tabel masing-masing (**memenuhi 3NF**).

---

## 4. Kamus Data (*Data Dictionary*)

### 4.1 Tabel `admin`
Menyimpan kredensial administrator sistem.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id_admin` | `INT UNSIGNED` | `PK, AUTO_INCREMENT` | ID unik admin |
| `username` | `VARCHAR(40)` | `NOT NULL, UNIQUE` | Nama pengguna untuk login |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | Hash BCRYPT dari PHP `password_hash()` |
| `nama_lengkap` | `VARCHAR(80)` | `NOT NULL` | Nama lengkap operator/admin |
| `dibuat_pada` | `TIMESTAMP` | `NOT NULL, DEFAULT CURRENT_TIMESTAMP` | Waktu pembuatan akun |

### 4.2 Tabel `halte`
Menyimpan data master titik halte Trans Palu.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id_halte` | `INT UNSIGNED` | `PK, AUTO_INCREMENT` | ID unik halte |
| `kode_halte` | `VARCHAR(10)` | `NOT NULL, UNIQUE` | Kode halte, misal `HLT-01` |
| `nama_halte` | `VARCHAR(100)` | `NOT NULL` | Nama halte, misal `Halte Kampus UNTAD Tondo` |
| `alamat` | `VARCHAR(180)` | `NOT NULL` | Lokasi jalan halte |
| `kecamatan` | `VARCHAR(60)` | `NOT NULL` | Kecamatan di Kota Palu |
| `fasilitas` | `VARCHAR(180)` | `DEFAULT '-'` | Fasilitas halte (Shelter, Kursi, Penerangan, Papan Rute) |
| `status_halte` | `ENUM('Aktif','Perbaikan','Nonaktif')` | `NOT NULL, DEFAULT 'Aktif'` | Status operasional halte |

### 4.3 Tabel `koridor`
Menyimpan data rute/koridor layanan bus.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id_koridor` | `INT UNSIGNED` | `PK, AUTO_INCREMENT` | ID unik koridor |
| `kode_koridor` | `VARCHAR(10)` | `NOT NULL, UNIQUE` | Kode koridor, misal `K1`, `K2`, `K3` |
| `nama_koridor` | `VARCHAR(120)` | `NOT NULL` | Nama jalur koridor |
| `titik_awal` | `VARCHAR(100)` | `NOT NULL` | Titik keberangkatan awal |
| `titik_akhir` | `VARCHAR(100)` | `NOT NULL` | Titik tujuan akhir |
| `tarif_rp` | `INT UNSIGNED` | `NOT NULL, DEFAULT 5000` | Informasi tarif standar koridor (Rupiah) |
| `status_koridor` | `ENUM('Aktif','Nonaktif')` | `NOT NULL, DEFAULT 'Aktif'` | Status operasional koridor |

### 4.4 Tabel `rute_halte`
Tabel asosiasi *Many-to-Many* yang memetakan urutan halte dan estimasi waktu tempuh per koridor.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id_rute_halte` | `INT UNSIGNED` | `PK, AUTO_INCREMENT` | ID unik pemetaan |
| `id_koridor` | `INT UNSIGNED` | `FK → koridor(id_koridor), NOT NULL` | Referensi koridor |
| `id_halte` | `INT UNSIGNED` | `FK → halte(id_halte), NOT NULL` | Referensi halte |
| `urutan_halte` | `TINYINT UNSIGNED` | `NOT NULL` | Urutan halte pada koridor (`1, 2, 3, ...`) |
| `estimasi_menit_dari_awal` | `SMALLINT UNSIGNED` | `NOT NULL, DEFAULT 0` | Estimasi menit tiba dari jam berangkat titik awal |

**Unique Constraints pada `rute_halte`:**
- `uq_rute_koridor_halte (id_koridor, id_halte)` — satu halte tidak boleh terdaftar ganda pada koridor yang sama.
- `uq_rute_koridor_urutan (id_koridor, urutan_halte)` — tidak boleh ada dua halte menempati nomor urutan yang sama pada satu koridor.

### 4.5 Tabel `armada_bus`
Menyimpan data kendaraan bus operasional.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id_bus` | `INT UNSIGNED` | `PK, AUTO_INCREMENT` | ID unik bus |
| `no_polisi` | `VARCHAR(15)` | `NOT NULL, UNIQUE` | Nomor polisi kendaraan, misal `DN 7011 AU` |
| `kode_lambung` | `VARCHAR(15)` | `NOT NULL, UNIQUE` | Kode lambung bus, misal `TP-01` |
| `kapasitas` | `TINYINT UNSIGNED` | `NOT NULL, DEFAULT 30` | Kapasitas penumpang (kursi) |
| `tahun_operasi` | `YEAR` | `NOT NULL` | Tahun mulai beroperasi |
| `status_bus` | `ENUM('Aktif','Perawatan','Nonaktif')` | `NOT NULL, DEFAULT 'Aktif'` | Status kelaikan armada |

### 4.6 Tabel `sopir`
Menyimpan data pengemudi bus.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id_sopir` | `INT UNSIGNED` | `PK, AUTO_INCREMENT` | ID unik sopir |
| `no_sim` | `VARCHAR(25)` | `NOT NULL, UNIQUE` | Nomor SIM B1/B2 Umum |
| `nama_sopir` | `VARCHAR(80)` | `NOT NULL` | Nama lengkap pengemudi |
| `no_hp` | `VARCHAR(20)` | `NOT NULL` | Nomor kontak aktif |
| `status_sopir` | `ENUM('Aktif','Cuti','Nonaktif')` | `NOT NULL, DEFAULT 'Aktif'` | Status ketersediaan sopir |

### 4.7 Tabel `jadwal_perjalanan`
Menyimpan penugasan trip keberangkatan harian.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id_jadwal` | `INT UNSIGNED` | `PK, AUTO_INCREMENT` | ID unik jadwal perjalanan |
| `id_koridor` | `INT UNSIGNED` | `FK → koridor(id_koridor), NOT NULL` | Koridor yang dijalankan |
| `id_bus` | `INT UNSIGNED` | `FK → armada_bus(id_bus), NOT NULL` | Armada bus yang ditugaskan |
| `id_sopir` | `INT UNSIGNED` | `FK → sopir(id_sopir), NOT NULL` | Sopir yang mengemudi |
| `tanggal_operasi` | `DATE` | `NOT NULL` | Tanggal keberangkatan |
| `jam_berangkat` | `TIME` | `NOT NULL` | Jam berangkat dari halte pertama |
| `status_perjalanan` | `ENUM('Terjadwal','Berjalan','Selesai','Dibatalkan')` | `NOT NULL, DEFAULT 'Terjadwal'` | Status trip saat ini |

### 4.8 Tabel `log_kedatangan`
Menyimpan rencana dan realisasi kedatangan bus di tiap halte untuk setiap jadwal perjalanan.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id_log` | `INT UNSIGNED` | `PK, AUTO_INCREMENT` | ID unik log kedatangan |
| `id_jadwal` | `INT UNSIGNED` | `FK → jadwal_perjalanan(id_jadwal), NOT NULL` | Referensi jadwal perjalanan |
| `id_halte` | `INT UNSIGNED` | `FK → halte(id_halte), NOT NULL` | Referensi halte tempat bus tiba |
| `waktu_rencana` | `DATETIME` | `NOT NULL` | Jadwal rencana tiba di halte ini |
| `waktu_aktual` | `DATETIME` | `NULL` | Waktu aktual bus tiba (`NULL` jika belum tiba) |
| `selisih_menit` | `INT` | `NULL` | Diisi otomatis oleh Trigger (`aktual - rencana` dalam menit) |
| `status_ketepatan` | `ENUM('Terjadwal','Lebih Awal','Tepat Waktu','Terlambat')` | `NOT NULL, DEFAULT 'Terjadwal'` | Diisi otomatis oleh Trigger |
| `catatan` | `VARCHAR(200)` | `NULL` | Keterangan kondisi lapangan (misal macet, hujan deras) |

**Unique Constraint pada `log_kedatangan`:**
- `uq_log_jadwal_halte (id_jadwal, id_halte)` — memastikan 1 jadwal perjalanan hanya memiliki 1 catatan kedatangan per halte.

---

## 5. Aturan Integritas Referensial (*Foreign Key Rules*)

| Tabel Anak | Kolom FK | Tabel Induk | `ON UPDATE` | `ON DELETE` | Alasan Desain |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `rute_halte` | `id_koridor` | `koridor` | `CASCADE` | `CASCADE` | Jika koridor dihapus (selama belum ada jadwal), pemetaan rutenya ikut bersih. |
| `rute_halte` | `id_halte` | `halte` | `CASCADE` | `RESTRICT` | Mencegah halte yang masih menjadi bagian koridor terhapus tak sengaja. |
| `jadwal_perjalanan` | `id_koridor` | `koridor` | `CASCADE` | `RESTRICT` | Menjaga integritas histori operasional koridor. |
| `jadwal_perjalanan` | `id_bus` | `armada_bus` | `CASCADE` | `RESTRICT` | Menjaga riwayat penugasan armada bus. |
| `jadwal_perjalanan` | `id_sopir` | `sopir` | `CASCADE` | `RESTRICT` | Menjaga riwayat penugasan pengemudi. |
| `log_kedatangan` | `id_jadwal` | `jadwal_perjalanan` | `CASCADE` | `CASCADE` | Log kedatangan adalah entitas turunan langsung dari satu jadwal perjalanan. |
| `log_kedatangan` | `id_halte` | `halte` | `CASCADE` | `RESTRICT` | Menjaga keutuhan riwayat kedatangan di setiap halte. |

---

## 6. Rancangan Fitur Lanjut MySQL 8.0

### 6.1 Index Strategis
Selain indeks otomatis pada `PRIMARY KEY`, `UNIQUE`, dan `FOREIGN KEY`, ditambahkan indeks performa:
- `idx_jadwal_tanggal_status` pada `jadwal_perjalanan(tanggal_operasi, status_perjalanan)` — mempercepat filter jadwal harian di Papan Publik & Dashboard.
- `idx_log_waktu_status` pada `log_kedatangan(waktu_rencana, status_ketepatan)` — mempercepat pengurutan papan kedatangan dan agregasi laporan OTP.

### 6.2 Trigger Otomatisasi Ketepatan Waktu
Dua trigger dipasang pada tabel `log_kedatangan`:
1. **`trg_log_kedatangan_bi`** (`BEFORE INSERT ON log_kedatangan`)
2. **`trg_log_kedatangan_bu`** (`BEFORE UPDATE ON log_kedatangan`)

**Logika Bisnis Trigger:**
```sql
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
```
Dengan trigger ini, baik data yang masuk lewat seed SQL, tombol **"Tiba Sekarang"** di web, maupun query langsung dari MySQL CLI, nilai `selisih_menit` dan `status_ketepatan` dijamin 100% konsisten.

### 6.3 Stored Procedure Pembangkit Rencana Kedatangan
- **Nama:** `sp_generate_log_jadwal(IN p_id_jadwal INT UNSIGNED)`
- **Fungsi:** Membaca `id_koridor`, `tanggal_operasi`, dan `jam_berangkat` dari `jadwal_perjalanan`, lalu menyisipkan baris ke `log_kedatangan` untuk seluruh halte dalam `rute_halte` milik koridor tersebut secara berurutan:
  - `waktu_rencana = TIMESTAMP(tanggal_operasi, jam_berangkat) + INTERVAL estimasi_menit_dari_awal MINUTE`
  - Menggunakan `INSERT IGNORE` agar aman (*idempotent*) jika dipanggil ulang.
- **Integrasi Aplikasi:** Dipanggil otomatis oleh `admin/jadwal.php` segera setelah admin menyimpan jadwal baru.

### 6.4 Views (Tabel Virtual)
Tiga view disediakan dan dipakai langsung oleh query PHP:

1. **`v_papan_halte`**
   - Menggabungkan `log_kedatangan`, `jadwal_perjalanan`, `koridor`, `halte`, `rute_halte`, `armada_bus`, dan `sopir`.
   - Menyediakan kolom siap pakai untuk **Papan Informasi Halte Publik**, halaman **Log Kedatangan**, dan **Export CSV**.
2. **`v_rekap_ketepatan_koridor`**
   - Mengagregasi data dari `koridor`, `jadwal_perjalanan`, dan `log_kedatangan`:
     `total_log`, `total_terealisasi`, `jml_lebih_awal`, `jml_tepat_waktu`, `jml_terlambat`, `rata_selisih_menit`, dan `persen_otp`.
   - Dipakai di **Dashboard Admin** dan **Laporan OTP**.
3. **`v_rekap_ketepatan_halte`**
   - Mengagregasi kinerja ketepatan waktu per halte (`kode_halte`, `nama_halte`, `kecamatan`, `total_terealisasi`, `jml_tepat_atau_awal`, `jml_terlambat`, `rata_selisih_menit`, `persen_otp`).
   - Dipakai di **Laporan OTP per Halte**.

---

## 7. Ringkasan Pemetaan Koridor & Halte Seed Data (Trans Palu)

| Koridor | Urutan Halte (Estimasi Menit dari Awal) |
| :--- | :--- |
| **K1 — UNTAD Tondo – Bandara Mutiara** | 1. Halte Kampus UNTAD Tondo (`0m`) → 2. Halte RSUD Undata (`8m`) → 3. Halte Pantai Talise (`18m`) → 4. Halte Taman GOR (`28m`) → 5. Halte Mall Tatura (`38m`) → 6. Halte Bandara Mutiara SIS Al-Jufrie (`50m`) |
| **K2 — Terminal Mamboro – Palu Grand Mall** | 1. Halte Terminal Mamboro (`0m`) → 2. Halte Kampus UNTAD Tondo (`14m`) → 3. Halte Pantai Talise (`30m`) → 4. Halte Jl. Sudirman (`38m`) → 5. Halte Palu Grand Mall (`46m`) |
| **K3 — Pasar Inpres Manonda – Terminal Tipo** | 1. Halte Pasar Inpres Manonda (`0m`) → 2. Halte Masjid Agung Darussalam (`10m`) → 3. Halte Taman GOR (`20m`) → 4. Halte Palu Grand Mall (`30m`) → 5. Halte Terminal Tipo (`45m`) |

*Catatan: Halte transit yang dilewati lebih dari satu koridor (Kampus UNTAD Tondo, Pantai Talise, Taman GOR, dan Palu Grand Mall) secara nyata mendemonstrasikan relasi Many-to-Many pada tabel `rute_halte`.*

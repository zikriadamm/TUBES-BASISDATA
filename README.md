# SI-HALTE Palu

**Sistem Informasi Monitoring Jadwal dan Kedatangan Bus Halte Trans Palu Berbasis Web dan MySQL**

Proyek Tugas Besar mata kuliah **Sistem Basis Data** — Program Studi S1 Teknik Informatika, Jurusan Teknologi Informasi, Fakultas Teknik, Universitas Tadulako (2026).

## Tim Penyusun

| Nama | NIM |
| :--- | :--- |
| MUH. FACHRI. N | F5512520094 |
| MUH. ZIKRI ADAM | F5512530117 |
| SEAN CHRISTIAN | F5512520095 |
| DIMAS MAULANA Y. | F5512520085 |

## Teknologi

- **Backend:** PHP 8.1+ (Native, PDO Prepared Statements)
- **Database:** MySQL 8.0.30 (`InnoDB`, `utf8mb4_unicode_ci`)
- **Frontend:** HTML5, CSS3 modular (tanpa ketergantungan CDN)
- **Lingkungan Lokal:** Laragon

## Struktur Repositori

```text
├── database/
│   └── si_halte_palu.sql          # Skema 8 tabel, Trigger, Stored Procedure, View, & seed data
├── diagrams/
│   └── erd_si_halte_palu.png      # Diagram ERD (3NF)
├── screenshots/                   # Tangkapan layar halaman aplikasi
├── web/                           # Source code aplikasi web PHP 8 (PDO)
│   ├── config/                    # Koneksi database & helper autentikasi/CSRF
│   ├── includes/                  # Header & footer
│   ├── assets/                    # Stylesheet CSS
│   ├── admin/                     # Dashboard, CRUD master, jadwal, log, laporan OTP, export CSV
│   ├── index.php                  # Papan Informasi Halte Publik
│   ├── login.php                  # Login Admin
│   └── logout.php                 # Logout Admin
├── PRD.md                         # Product Requirements Document
├── ERD.md                         # Dokumentasi ERD & Normalisasi UNF–3NF
├── generate_erd_si_halte_palu.py  # Script pembuat diagram ERD
└── test_and_capture.py            # Script uji fungsional & tangkapan layar
```

## Objek Basis Data (`si_halte_palu`)

- **8 Tabel (3NF):** `admin`, `halte`, `koridor`, `rute_halte` *(M:N)*, `armada_bus`, `sopir`, `jadwal_perjalanan`, `log_kedatangan`
- **2 Trigger:** `trg_log_kedatangan_bi`, `trg_log_kedatangan_bu` (menghitung `selisih_menit` & `status_ketepatan` otomatis, toleransi `<= 5` menit = *Tepat Waktu*)
- **1 Stored Procedure:** `sp_generate_log_jadwal` (otomatis membangkitkan rencana kedatangan tiap halte saat jadwal baru ditambahkan)
- **3 View:** `v_papan_halte`, `v_rekap_ketepatan_koridor`, `v_rekap_ketepatan_halte`

## Cara Menjalankan (Laragon)

1. Impor file `database/si_halte_palu.sql` ke MySQL 8.0.
2. Salin isi folder `web/` ke `C:\laragon\www\si-halte-palu\`.
3. Pastikan konfigurasi koneksi di `web/config/database.php` sesuai port MySQL lokal (mendukung otomatis port `3307` dan `3306`).
4. Jalankan **Apache** dan **MySQL** di Laragon, lalu buka:
   - Halaman publik: `http://localhost/si-halte-palu`
   - Panel admin: `http://localhost/si-halte-palu/login.php` (akun demo: `admin` / `admin123`)

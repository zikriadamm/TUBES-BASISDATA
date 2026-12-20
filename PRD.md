# Product Requirements Document (PRD)
## SI-HALTE Palu — Sistem Informasi Monitoring Jadwal dan Kedatangan Bus Halte Trans Palu Berbasis Web dan MySQL

---

## 1. Informasi Dokumen & Tim Penyusun

| Atribut | Detail |
| :--- | :--- |
| **Nama Aplikasi** | `SI-HALTE Palu` |
| **Judul Tugas Besar** | Sistem Informasi Monitoring Jadwal dan Kedatangan Bus Halte Trans Palu Berbasis Web dan MySQL |
| **Mata Kuliah** | Sistem Basis Data |
| **Institusi** | Program Studi S1 Teknik Informatika, Jurusan Teknologi Informasi, Fakultas Teknik, Universitas Tadulako |
| **Nama Database** | `si_halte_palu` (MySQL 8.0 — Laragon) |
| **Versi Dokumen** | 1.0 |

### Tim Penyusun
| No | Nama Mahasiswa | NIM |
| :-: | :--- | :--- |
| 1 | MUH. FACHRI. N | `F5512520094` |
| 2 | MUH. ZIKRI ADAM | `F5512530117` |
| 3 | SEAN CHRISTIAN | `F5512520095` |
| 4 | DIMAS MAULANA Y. | `F5512520085` |

---

## 2. Latar Belakang & Tujuan

### 2.1 Latar Belakang
Operasional angkutan bus perkotaan (seperti Trans Palu) melibatkan koordinasi lintas koridor, puluhan titik halte, armada bus, pengemudi, serta jadwal perjalanan harian. Tanpa pencatatan berbasis basis data relasional yang terstruktur, dua masalah utama sering terjadi:
1. **Ketidakpastian bagi penumpang di halte** mengenai koridor mana yang melintas, jam rencana kedatangan bus, serta apakah bus sedang tepat waktu atau terlambat.
2. **Kesulitan evaluasi operasional bagi pengelola**, khususnya menghitung metrik ketepatan waktu (*On-Time Performance* / OTP) per koridor maupun per halte secara akurat dan cepat.

### 2.2 Tujuan Sistem
1. Menyediakan **Papan Informasi Halte Publik** berbasis web yang memudahkan masyarakat mengecek jadwal dan status kedatangan bus di tiap halte tanpa harus login.
2. Menyediakan **Panel Administrasi** untuk mengelola data master (halte, koridor, rute-halte, armada bus, sopir), menyusun jadwal perjalanan harian, dan mencatat realisasi kedatangan bus secara cepat.
3. Mengimplementasikan rancangan basis data relasional **3NF** di **MySQL 8.0** yang memanfaatkan **Foreign Key, View, Trigger, dan Stored Procedure** secara nyata di dalam alur aplikasi.
4. Menghasilkan **Laporan Rekap Ketepatan Waktu (OTP)** yang dapat difilter, dicetak ke PDF, maupun diekspor ke format CSV.

---

## 3. Ruang Lingkup Produk

### 3.1 Termasuk dalam Ruang Lingkup (*In-Scope*)
- Halaman publik **Papan Informasi Halte** (pilih halte, filter koridor, daftar jadwal & status kedatangan bus).
- Sistem autentikasi **Single-Role Admin** (Login/Logout berbasis session PHP & `password_hash`).
- Dashboard ringkasan operasional harian bagi Admin.
- CRUD penuh untuk 6 modul: **Halte**, **Koridor**, **Rute-Halte (urutan & estimasi waktu)**, **Armada Bus**, **Sopir**, dan **Jadwal Perjalanan**.
- Pembuatan otomatis jadwal kedatangan per halte saat jadwal perjalanan baru dibuat menggunakan **Stored Procedure** (`sp_generate_log_jadwal`).
- Pencatatan **Log Kedatangan** secara manual maupun via tombol 1-klik **"Tiba Sekarang"** yang secara otomatis menghitung selisih menit dan status ketepatan melalui **Trigger** MySQL (`trg_log_kedatangan_bi` / `trg_log_kedatangan_bu`).
- Halaman **Laporan Rekap *On-Time Performance* (OTP)** berbasis **View** MySQL (`v_rekap_ketepatan_koridor`, `v_rekap_ketepatan_halte`) dengan fitur filter tanggal/koridor, **Cetak/Save PDF**, dan **Export CSV**.

### 3.2 Di Luar Ruang Lingkup (*Out-of-Scope*)
- Transaksi penjualan tiket, pembayaran digital (*e-money* / QRIS), atau pemesanan kursi penumpang.
- Integrasi perangkat keras GPS *real-time* di dalam bus.
- Multi-role terpisah untuk petugas lapangan/penumpang terdaftar (autentikasi hanya 1 role Admin).
- Aplikasi mobile native (Android/iOS); antarmuka web tetap dibuat responsif agar nyaman dibuka di layar ponsel maupun desktop.

---

## 4. Peran Pengguna (*User Personas & Roles*)

| Peran | Akses | Tanggung Jawab Utama |
| :--- | :--- | :--- |
| **Publik / Penumpang** | Tanpa Login (`/index.php`) | Memilih halte Trans Palu, melihat koridor yang melintas, memantau jam rencana/aktual kedatangan bus, dan mengecek status ketepatan (*Tepat Waktu*, *Terlambat*, *Lebih Awal*, *Terjadwal*). |
| **Admin / Operator** | Login (`/login.php` → `/admin/*`) | Mengelola data master halte, koridor, pemetaan rute-halte, armada bus, dan sopir; membuat jadwal perjalanan harian; mencatat kedatangan bus di halte; serta meninjau & mencetak laporan OTP. |

---

## 5. Kebutuhan Fungsional (*Functional Requirements*)

| Kode | Modul | Deskripsi Fungsional | Ketergantungan DB |
| :--- | :--- | :--- | :--- |
| **FR-01** | Papan Informasi Halte (Publik) | Menampilkan daftar halte aktif yang dapat dipilih, ringkasan info halte (alamat, kecamatan, fasilitas), filter koridor & tanggal operasi, serta tabel jadwal bus yang melewati halte tersebut lengkap dengan badge warna status ketepatan. | `halte`, `koridor`, `v_papan_halte` |
| **FR-02** | Autentikasi Admin | Form login dengan validasi `username` dan `password_verify()`, session hardening, proteksi CSRF token pada form POST, dan tombol logout. | `admin` |
| **FR-03** | Dashboard Admin | Menampilkan kartu statistik ringkas (total halte aktif, koridor aktif, armada siap operasi, jumlah jadwal hari ini, persentase OTP keseluruhan) dan daftar log kedatangan terbaru. | `halte`, `koridor`, `armada_bus`, `jadwal_perjalanan`, `log_kedatangan`, `v_rekap_ketepatan_koridor` |
| **FR-04** | CRUD Halte | Tambah, lihat, cari/filter, ubah, dan hapus data halte (`kode_halte`, `nama_halte`, `alamat`, `kecamatan`, `fasilitas`, `status_halte`). Penghapusan ditolak secara aman jika halte masih dipakai di rute/log. | `halte` |
| **FR-05** | CRUD Koridor | Tambah, lihat, ubah, dan hapus data koridor bus (`kode_koridor`, `nama_koridor`, `titik_awal`, `titik_akhir`, `tarif_rp`, `status_koridor`). | `koridor` |
| **FR-06** | Manajemen Rute-Halte (M:N) | Memilih satu koridor lalu menyusun urutan halte yang dilewati (`urutan_halte`) beserta `estimasi_menit_dari_awal`. Mendukung tambah, ubah urutan/estimasi, dan hapus titik halte dari koridor. Validasi mencegah duplikasi halte atau urutan ganda pada koridor yang sama. | `rute_halte`, `koridor`, `halte` |
| **FR-07** | CRUD Armada Bus | Tambah, lihat, ubah, dan hapus armada (`no_polisi`, `kode_lambung`, `kapasitas`, `tahun_operasi`, `status_bus`: `Aktif`, `Perawatan`, `Nonaktif`). | `armada_bus` |
| **FR-08** | CRUD Sopir | Tambah, lihat, ubah, dan hapus pengemudi (`no_sim`, `nama_sopir`, `no_hp`, `status_sopir`: `Aktif`, `Cuti`, `Nonaktif`). | `sopir` |
| **FR-09** | Manajemen Jadwal Perjalanan | Tambah jadwal baru (pilih koridor, bus aktif, sopir aktif, tanggal operasi, jam berangkat). Begitu jadwal disimpan, aplikasi otomatis memanggil `CALL sp_generate_log_jadwal(id_jadwal)` untuk membuat baris rencana kedatangan di semua halte koridor tersebut. Mendukung ubah status perjalanan (`Terjadwal`, `Berjalan`, `Selesai`, `Dibatalkan`) dan hapus jadwal. | `jadwal_perjalanan`, `sp_generate_log_jadwal`, `log_kedatangan` |
| **FR-10** | Pencatatan Log Kedatangan | Menampilkan daftar titik halte untuk setiap jadwal perjalanan (bisa difilter per jadwal/tanggal/koridor/status). Admin dapat: (a) menekan tombol 1-klik **"Tiba Sekarang"** untuk mengisi `waktu_aktual = NOW()`, atau (b) mengubah `waktu_aktual` & `catatan` secara manual. Trigger database otomatis menghitung `selisih_menit` dan `status_ketepatan`. | `log_kedatangan`, `trg_log_kedatangan_bi`, `trg_log_kedatangan_bu` |
| **FR-11** | Laporan *On-Time Performance* (OTP) | Menampilkan ringkasan kinerja ketepatan waktu per koridor dan per halte (jumlah tepat waktu, lebih awal, terlambat, rata-rata keterlambatan dalam menit, dan persentase OTP). Mendukung filter rentang tanggal dan koridor. | `v_rekap_ketepatan_koridor`, `v_rekap_ketepatan_halte`, `v_papan_halte` |
| **FR-12** | Cetak Laporan & Export CSV | Pada halaman Laporan OTP, tersedia tombol **Cetak / Simpan PDF** (`@media print` bersih tanpa sidebar/tombol navigasi) dan tombol **Export CSV** yang mengunduh file `.csv` sesuai filter aktif. | `v_papan_halte` / query terfilter |

---

## 6. Aturan Bisnis Ketepatan Waktu (*Business Rules*)

1. **Perhitungan Rencana Tiba di Halte:**
   $$\text{waktu\_rencana} = \text{TIMESTAMP}(\text{tanggal\_operasi}, \text{jam\_berangkat}) + \text{estimasi\_menit\_dari\_awal}$$
2. **Perhitungan Selisih Kedatangan (dijalankan oleh Trigger MySQL):**
   - Jika `waktu_aktual IS NULL` → `selisih_menit = NULL`, `status_ketepatan = 'Terjadwal'`.
   - Jika `waktu_aktual IS NOT NULL` → `selisih_menit = TIMESTAMPDIFF(MINUTE, waktu_rencana, waktu_aktual)`:
     - `selisih_menit < 0` → **`Lebih Awal`**
     - `0 <= selisih_menit <= 5` → **`Tepat Waktu`** (toleransi operasional 5 menit)
     - `selisih_menit > 5` → **`Terlambat`**
3. **Perhitungan Persentase OTP (*On-Time Performance*):**
   $$\text{OTP (\%)} = \frac{\text{Jumlah Tepat Waktu} + \text{Jumlah Lebih Awal}}{\text{Total Kedatangan Terealisasi (non-Terjadwal)}} \times 100\%$$
4. **Integritas Data Master:**
   - Halte, koridor, armada bus, atau sopir yang masih dirujuk oleh jadwal aktif atau riwayat log tidak boleh dihapus paksa (`ON DELETE RESTRICT`); admin diarahkan mengubah statusnya menjadi `Nonaktif` / `Perawatan`.
   - Menghapus satu baris `jadwal_perjalanan` akan menghapus seluruh `log_kedatangan` turunannya secara otomatis (`ON DELETE CASCADE`).

---

## 7. Alur Pengguna (*User Flows*)

```mermaid
flowchart TD
    Start([Pengguna Buka SI-HALTE Palu]) --> Public[Halaman Publik: Papan Informasi Halte]
    Public --> SelectHalte[Pilih Halte & Filter Koridor/Tanggal]
    SelectHalte --> ViewBoard[Lihat Jadwal Bus & Badge Status Ketepatan]
    Public --> ClickLogin[Klik Masuk Admin]

    ClickLogin --> LoginForm[Form Login Admin]
    LoginForm -->|Valid| Dashboard[Dashboard Admin]
    LoginForm -->|Tidak Valid| LoginForm

    Dashboard --> Master[Kelola Master: Halte, Koridor, Rute-Halte, Bus, Sopir]
    Dashboard --> Jadwal[Buat Jadwal Perjalanan Baru]
    Jadwal --> SP[[MySQL Stored Procedure: sp_generate_log_jadwal]]
    SP --> LogPage[Halaman Monitoring Log Kedatangan]
    LogPage --> ActionTiba[Klik 'Tiba Sekarang' / Input Jam Aktual]
    ActionTiba --> Trigger[[MySQL Trigger: Hitung Selisih & Status Otomatis]]
    Trigger --> PublicSync[Tampil Langsung di Papan Halte Publik]

    Dashboard --> Report[Laporan Rekap OTP]
    Report --> Export[Cetak PDF / Export CSV]
```

---

## 8. Kebutuhan Non-Fungsional & Arsitektur Teknis

| Aspek | Spesifikasi |
| :--- | :--- |
| **Backend** | PHP 8.1+ (Native terstruktur dengan PDO, tanpa framework berat agar kode SQL transparan untuk laporan). |
| **Database** | MySQL 8.0.30 (Engine `InnoDB`, charset `utf8mb4_unicode_ci`) via Laragon. |
| **Frontend** | HTML5, CSS3 custom modular (desain terang, kontras tinggi, responsif, bekerja 100% **offline** tanpa ketergantungan CDN saat demo di kelas). |
| **Keamanan** | PDO Prepared Statements (anti SQL Injection), `htmlspecialchars()` (anti XSS), `password_hash()` BCRYPT, dan token CSRF untuk semua aksi mutasi data. |
| **Lokasi Master Proyek** | `D:\Tugas semester 3\DB\TUGAS_BESAR_SI_HALTE_PALU\` |
| **Sinkronisasi Web Laragon** | `C:\laragon\www\si-halte-palu\` (diakses melalui `http://localhost/si-halte-palu`) |

### Rencana Struktur Folder Proyek
```text
D:\Tugas semester 3\DB\TUGAS_BESAR_SI_HALTE_PALU\
├── PRD.md
├── ERD.md
├── database\
│   └── si_halte_palu.sql               # DDL, View, Trigger, Stored Procedure, & Seed Data Palu
├── diagrams\
│   └── erd_si_halte_palu.png           # Gambar ERD bersih untuk laporan
├── screenshots\                        # Screenshot nyata aplikasi berjalan untuk BAB III Laporan
├── web\                                # Disinkronkan ke C:\laragon\www\si-halte-palu\
│   ├── config\
│   │   ├── database.php                # Koneksi PDO MySQL 8.0
│   │   └── auth.php                    # Session, guard login, CSRF, flash message, helper
│   ├── includes\
│   │   ├── header.php
│   │   └── footer.php
│   ├── assets\
│   │   └── style.css                   # Styling papan publik, dashboard admin, dan @media print
│   ├── index.php                       # Halaman Publik: Papan Informasi Halte
│   ├── login.php                       # Halaman Login Admin
│   ├── logout.php                      # Proses Logout
│   └── admin\
│       ├── dashboard.php               # Ringkasan KPI & aktivitas kedatangan
│       ├── halte.php                   # CRUD Halte
│       ├── koridor.php                 # CRUD Koridor
│       ├── rute_halte.php              # Manajemen Urutan Rute-Halte (M:N)
│       ├── armada.php                  # CRUD Armada Bus
│       ├── sopir.php                   # CRUD Sopir
│       ├── jadwal.php                  # CRUD Jadwal + panggil sp_generate_log_jadwal
│       ├── log_kedatangan.php          # Monitoring & catat kedatangan (1-klik Tiba Sekarang)
│       ├── laporan.php                 # Laporan Rekap OTP + tombol Cetak PDF
│       └── export_csv.php              # Unduh data laporan OTP ke CSV
├── Laporan_Tugas_Besar_SI_HALTE_PALU.docx
└── Laporan_Tugas_Besar_SI_HALTE_PALU.pdf
```

---

## 9. Konteks Data Dummy Lokal (Trans Palu)

Data awal (*seed data*) menggunakan lokasi riil di Kota Palu agar realistis saat demonstrasi:
- **3 Koridor:**
  1. `K1` — **Koridor 1: Kampus UNTAD – Bandara Mutiara** (UNTAD Tondo → RSUD Undata → Pantai Talise → Taman GOR → Mall Tatura → Bandara Mutiara SIS Al-Jufrie)
  2. `K2` — **Koridor 2: Terminal Mamboro – Palu Grand Mall** (Terminal Mamboro → Kampus UNTAD Tondo → Pantai Talise → Jl. Sudirman → Palu Grand Mall)
  3. `K3` — **Koridor 3: Pasar Inpres Manonda – Terminal Tipo** (Pasar Inpres Manonda → Masjid Agung Darussalam → Taman GOR → Palu Grand Mall → Terminal Tipo)
- **12 Halte** tersebar di kecamatan Mantikulore, Palu Timur, Palu Selatan, Palu Barat, Palu Utara, dan Ulujadi.
- **6 Armada Bus** (kode lambung `TP-01` s.d. `TP-06`, plat nomor seri `DN xxxx AU`).
- **6 Sopir** dengan data SIM B1/B2 Umum realistis.
- **6+ Jadwal Perjalanan** mencakup kombinasi status `Selesai`, `Berjalan`, dan `Terjadwal` beserta puluhan baris `log_kedatangan` yang memamerkan status `Tepat Waktu`, `Terlambat`, `Lebih Awal`, dan `Terjadwal`.

---

## 10. Kriteria Penerimaan & Rencana Pengujian (*Acceptance Criteria*)

1. **Import SQL Bersih:** File `database/si_halte_palu.sql` dapat diimpor ulang tanpa error pada MySQL 8.0 (membuat 8 tabel, 3 view, 2 trigger, 1 stored procedure, dan seluruh seed data).
2. **Papan Publik Akurat:** Memilih halte di `index.php` langsung menampilkan jadwal bus yang relevan dari `v_papan_halte` lengkap dengan status warna.
3. **Stored Procedure Terbukti:** Menambah 1 jadwal baru di `admin/jadwal.php` otomatis menghasilkan $N$ baris `log_kedatangan` sesuai jumlah halte pada koridor terpilih dengan `waktu_rencana` yang tepat.
4. **Trigger Terbukti:** Mengisi `waktu_aktual` (manual atau tombol "Tiba Sekarang") di `admin/log_kedatangan.php` langsung mengisi kolom `selisih_menit` dan mengubah `status_ketepatan` sesuai aturan toleransi 5 menit tanpa dihitung manual di PHP.
5. **Integritas FK Terjaga:** Upaya menghapus halte/koridor yang masih berelasi ditangani elegan dengan pesan notifikasi ramah (tidak menampilkan stack trace fatal).
6. **Laporan & Export Berfungsi:** Halaman `admin/laporan.php` menampilkan persentase OTP yang cocok dengan data aktual, dapat dicetak bersih, dan `export_csv.php` mengunduh CSV valid.

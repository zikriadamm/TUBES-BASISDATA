# SI-HALTE Palu

**Sistem Informasi Monitoring Jadwal dan Kedatangan Bus Halte Trans Palu Berbasis Web dan PostgreSQL**

Proyek Tugas Besar mata kuliah **Sistem Basis Data** — Program Studi S1 Teknik Informatika, Jurusan Teknologi Informasi, Fakultas Teknik, Universitas Tadulako (2026).

## Tim Penyusun

| Nama | NIM |
| :--- | :--- |
| MUH. FACHRI. N | F5512520094 |
| MUH. ZIKRI ADAM | F5512530117 |
| SEAN CHRISTIAN | F5512520095 |
| DIMAS MAULANA Y. | F5512520085 |

## Teknologi

- **Framework & Bahasa:** Next.js 15 (App Router) + TypeScript + React 19
- **Database:** PostgreSQL (`PL/pgSQL`) — kompatibel penuh dengan **Supabase** / **Neon**
- **Styling:** CSS3 modular (`src/app/globals.css`)
- **Deployment:** **Vercel** (Gratis, tanpa konfigurasi server)

## Struktur Repositori

```text
├── database/
│   └── si_halte_palu_pg.sql       # Skema 8 tabel (3NF), PL/pgSQL Trigger, Function, View, & seed data
├── diagrams/
│   └── erd_si_halte_palu.png      # Diagram ERD (3NF)
├── screenshots/                   # Tangkapan layar halaman aplikasi
├── src/
│   ├── app/
│   │   ├── page.tsx               # Halaman Publik: Papan Informasi Halte
│   │   ├── login/page.tsx         # Halaman Login Admin
│   │   ├── api/export-csv/        # Endpoint unduh CSV laporan OTP
│   │   ├── admin/                 # Dashboard, CRUD master, jadwal, log, laporan OTP
│   │   ├── globals.css            # Styling global & @media print
│   │   └── layout.tsx
│   ├── components/                # Topbar, AdminShell, PrintButton, AutoSubmitSelect, ConfirmButton
│   └── lib/
│       ├── db.ts                  # Koneksi Pool PostgreSQL (`pg`)
│       ├── auth.ts                # Signed HTTP-only session cookie (stateless untuk Vercel)
│       ├── actions.ts             # Server Actions CRUD, Stored Function, & Trigger
│       └── format.ts              # Helper badge status, waktu WITA, dan format rupiah
├── PRD.md                         # Product Requirements Document
├── ERD.md                         # Dokumentasi ERD & Normalisasi UNF–3NF
├── generate_erd_si_halte_palu.py  # Script Python pembuat diagram ERD
└── test_and_capture.py            # Script Python pengujian & tangkapan layar
```

## Objek Basis Data (`si_halte_palu_pg.sql`)

- **8 Tabel (3NF):** `admin`, `halte`, `koridor`, `rute_halte` *(M:N)*, `armada_bus`, `sopir`, `jadwal_perjalanan`, `log_kedatangan`
- **2 Trigger PL/pgSQL:** `trg_log_kedatangan_bi`, `trg_log_kedatangan_bu` (memanggil `fn_log_kedatangan_hitung()` untuk menghitung `selisih_menit` & `status_ketepatan` otomatis, toleransi `<= 5` menit = *Tepat Waktu*)
- **1 Function PL/pgSQL:** `sp_generate_log_jadwal(p_id_jadwal INT)` (otomatis membangkitkan rencana kedatangan tiap halte saat jadwal baru ditambahkan)
- **3 View:** `v_papan_halte`, `v_rekap_ketepatan_koridor`, `v_rekap_ketepatan_halte`

## Cara Deploy Gratis (Vercel + Supabase / Neon)

1. **Buat Database PostgreSQL Gratis:**
   - Buka [Supabase](https://supabase.com) atau [Neon](https://neon.tech) → buat project baru.
   - Jalankan seluruh isi file `database/si_halte_palu_pg.sql` di **SQL Editor** Supabase/Neon.
   - Salin connection string PostgreSQL (`DATABASE_URL`).
2. **Deploy ke Vercel:**
   - Buka [Vercel](https://vercel.com) → **Add New Project** → pilih repo **`zikriadamm/TUBES-BASISDATA`**.
   - Tambahkan **Environment Variables**:
     - `DATABASE_URL` = *(paste connection string PostgreSQL)*
     - `SESSION_SECRET` = *(string acak panjang, minimal 32 karakter)*
   - Klik **Deploy**.

*Akun demo panel admin:* `admin` / `admin123`

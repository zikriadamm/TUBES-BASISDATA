import Link from "next/link";
import { query } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { todayPaluDate } from "@/lib/format";
import { AdminShell } from "@/components/AdminShell";
import { PrintButton } from "@/components/PrintButton";

export const dynamic = "force-dynamic";

interface RekapKoridor {
  id_koridor: number;
  kode_koridor: string;
  nama_koridor: string;
  total_log: number;
  total_terealisasi: number;
  jml_lebih_awal: number;
  jml_tepat_waktu: number;
  jml_terlambat: number;
  rata_selisih_menit: string | null;
  persen_otp: string;
}

interface RekapHalte {
  id_halte: number;
  kode_halte: string;
  nama_halte: string;
  kecamatan: string;
  total_log: number;
  total_terealisasi: number;
  jml_tepat_atau_awal: number;
  jml_terlambat: number;
  rata_selisih_menit: string | null;
  persen_otp: string;
}

export default async function LaporanPage({
  searchParams,
}: {
  searchParams: Promise<{ tgl_mulai?: string; tgl_selesai?: string; id_koridor?: string }>;
}) {
  const session = await requireAdmin();
  const sp = await searchParams;

  const tglMulai = sp.tgl_mulai ?? "";
  const tglSelesai = sp.tgl_selesai ?? "";
  const idKoridor = sp.id_koridor ? Number(sp.id_koridor) : 0;

  const koridors = await query<{ id_koridor: number; kode_koridor: string; nama_koridor: string }>(
    "SELECT id_koridor, kode_koridor, nama_koridor FROM koridor ORDER BY kode_koridor ASC"
  );

  const hasFilter = tglMulai !== "" || tglSelesai !== "" || idKoridor > 0;
  let rekapKoridor: RekapKoridor[] = [];
  let rekapHalte: RekapHalte[] = [];

  if (!hasFilter) {
    rekapKoridor = await query<RekapKoridor>("SELECT * FROM v_rekap_ketepatan_koridor ORDER BY kode_koridor ASC");
    rekapHalte = await query<RekapHalte>("SELECT * FROM v_rekap_ketepatan_halte ORDER BY persen_otp DESC, kode_halte ASC");
  } else {
    const conds: string[] = ["1=1"];
    const params: unknown[] = [];
    if (tglMulai) {
      params.push(tglMulai);
      conds.push(`jp.tanggal_operasi >= $${params.length}`);
    }
    if (tglSelesai) {
      params.push(tglSelesai);
      conds.push(`jp.tanggal_operasi <= $${params.length}`);
    }
    if (idKoridor > 0) {
      params.push(idKoridor);
      conds.push(`k.id_koridor = $${params.length}`);
    }
    const whereSql = conds.join(" AND ");

    rekapKoridor = await query<RekapKoridor>(
      `SELECT
         k.id_koridor, k.kode_koridor, k.nama_koridor,
         COUNT(lk.id_log)::INT AS total_log,
         COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan <> 'Terjadwal')::INT AS total_terealisasi,
         COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan = 'Lebih Awal')::INT AS jml_lebih_awal,
         COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan = 'Tepat Waktu')::INT AS jml_tepat_waktu,
         COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan = 'Terlambat')::INT AS jml_terlambat,
         ROUND(AVG(lk.selisih_menit) FILTER (WHERE lk.status_ketepatan <> 'Terjadwal'), 1) AS rata_selisih_menit,
         ROUND(
           CASE WHEN COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan <> 'Terjadwal') = 0 THEN 0
           ELSE (COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan IN ('Tepat Waktu', 'Lebih Awal')) * 100.0
                 / COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan <> 'Terjadwal'))
           END, 1
         ) AS persen_otp
       FROM koridor k
       LEFT JOIN jadwal_perjalanan jp ON jp.id_koridor = k.id_koridor
       LEFT JOIN log_kedatangan lk ON lk.id_jadwal = jp.id_jadwal
       WHERE ${whereSql}
       GROUP BY k.id_koridor, k.kode_koridor, k.nama_koridor
       ORDER BY k.kode_koridor ASC`,
      params
    );

    rekapHalte = await query<RekapHalte>(
      `SELECT
         h.id_halte, h.kode_halte, h.nama_halte, h.kecamatan,
         COUNT(lk.id_log)::INT AS total_log,
         COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan <> 'Terjadwal')::INT AS total_terealisasi,
         COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan IN ('Tepat Waktu', 'Lebih Awal'))::INT AS jml_tepat_atau_awal,
         COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan = 'Terlambat')::INT AS jml_terlambat,
         ROUND(AVG(lk.selisih_menit) FILTER (WHERE lk.status_ketepatan <> 'Terjadwal'), 1) AS rata_selisih_menit,
         ROUND(
           CASE WHEN COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan <> 'Terjadwal') = 0 THEN 0
           ELSE (COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan IN ('Tepat Waktu', 'Lebih Awal')) * 100.0
                 / COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan <> 'Terjadwal'))
           END, 1
         ) AS persen_otp
       FROM halte h
       JOIN log_kedatangan lk ON lk.id_halte = h.id_halte
       JOIN jadwal_perjalanan jp ON lk.id_jadwal = jp.id_jadwal
       JOIN koridor k ON jp.id_koridor = k.id_koridor
       WHERE ${whereSql}
       GROUP BY h.id_halte, h.kode_halte, h.nama_halte, h.kecamatan
       ORDER BY persen_otp DESC, h.kode_halte ASC`,
      params
    );
  }

  const exportQs = new URLSearchParams({
    tgl_mulai: tglMulai,
    tgl_selesai: tglSelesai,
    id_koridor: String(idKoridor),
  }).toString();

  return (
    <AdminShell session={session} activePath="/admin/laporan">
      <div className="print-only">
        <h2 style={{ margin: 0 }}>LAPORAN ON-TIME PERFORMANCE (OTP) TRANS PALU</h2>
        <p style={{ margin: "4px 0 0" }}>
          Dicetak oleh: {session.nama} | Tanggal Cetak: {todayPaluDate()}
        </p>
      </div>

      <div className="page-header no-print">
        <div>
          <h1>Laporan Rekap <em>On-Time Performance</em> (OTP)</h1>
          <p className="page-subtitle">Evaluasi ketepatan waktu kedatangan bus Trans Palu per koridor dan per halte.</p>
        </div>
        <div className="actions-row">
          <PrintButton />
          <a href={`/api/export-csv?${exportQs}`} className="btn btn-success">
            Export CSV
          </a>
        </div>
      </div>

      <div className="card no-print">
        <form method="get" action="/admin/laporan" className="filter-bar" style={{ marginBottom: 0 }}>
          <div className="form-group">
            <label>Dari Tanggal</label>
            <input type="date" name="tgl_mulai" defaultValue={tglMulai} />
          </div>
          <div className="form-group">
            <label>Sampai Tanggal</label>
            <input type="date" name="tgl_selesai" defaultValue={tglSelesai} />
          </div>
          <div className="form-group">
            <label>Koridor</label>
            <select name="id_koridor" defaultValue={String(idKoridor)}>
              <option value="0">Semua Koridor</option>
              {koridors.map((k) => (
                <option key={k.id_koridor} value={k.id_koridor}>
                  {k.kode_koridor} — {k.nama_koridor}
                </option>
              ))}
            </select>
          </div>
          <div className="actions-row">
            <button type="submit" className="btn btn-primary">Filter Laporan</button>
            <Link href="/admin/laporan" className="btn btn-outline">Reset</Link>
          </div>
        </form>
      </div>

      <div className="card">
        <h2 className="card-title">1. Rekapitulasi Ketepatan Waktu per Koridor</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Kode</th>
                <th>Nama Koridor</th>
                <th className="text-center">Total Log</th>
                <th className="text-center">Terealisasi</th>
                <th className="text-center">Lebih Awal</th>
                <th className="text-center">Tepat Waktu</th>
                <th className="text-center">Terlambat</th>
                <th className="text-center">Rata Selisih</th>
                <th className="text-center">OTP (%)</th>
              </tr>
            </thead>
            <tbody>
              {rekapKoridor.map((rk) => (
                <tr key={rk.id_koridor}>
                  <td className="mono"><strong>{rk.kode_koridor}</strong></td>
                  <td>{rk.nama_koridor}</td>
                  <td className="text-center">{rk.total_log}</td>
                  <td className="text-center">{rk.total_terealisasi}</td>
                  <td className="text-center">{rk.jml_lebih_awal}</td>
                  <td className="text-center">{rk.jml_tepat_waktu}</td>
                  <td className="text-center">{rk.jml_terlambat}</td>
                  <td className="text-center mono">
                    {rk.rata_selisih_menit !== null ? `${rk.rata_selisih_menit} mnt` : "-"}
                  </td>
                  <td className="text-center"><strong>{rk.persen_otp}%</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">2. Rekapitulasi Ketepatan Waktu per Halte</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Kode</th>
                <th>Nama Halte</th>
                <th>Kecamatan</th>
                <th className="text-center">Terealisasi</th>
                <th className="text-center">Tepat / Awal</th>
                <th className="text-center">Terlambat</th>
                <th className="text-center">Rata Selisih</th>
                <th className="text-center">OTP (%)</th>
              </tr>
            </thead>
            <tbody>
              {rekapHalte.map((rh) => (
                <tr key={rh.id_halte}>
                  <td className="mono"><strong>{rh.kode_halte}</strong></td>
                  <td>{rh.nama_halte}</td>
                  <td>{rh.kecamatan}</td>
                  <td className="text-center">{rh.total_terealisasi}</td>
                  <td className="text-center">{rh.jml_tepat_atau_awal}</td>
                  <td className="text-center">{rh.jml_terlambat}</td>
                  <td className="text-center mono">
                    {rh.rata_selisih_menit !== null ? `${rh.rata_selisih_menit} mnt` : "-"}
                  </td>
                  <td className="text-center"><strong>{rh.persen_otp}%</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}

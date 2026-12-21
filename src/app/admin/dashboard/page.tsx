import Link from "next/link";
import { query } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { badgeClass, formatDateInput, formatSelisih, formatTimeOnly, todayPaluDate } from "@/lib/format";
import { AdminShell } from "@/components/AdminShell";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await requireAdmin();

  const [halteCnt] = await query<{ c: number }>("SELECT COUNT(*)::INT AS c FROM halte WHERE status_halte = 'Aktif'");
  const [koridorCnt] = await query<{ c: number }>("SELECT COUNT(*)::INT AS c FROM koridor WHERE status_koridor = 'Aktif'");
  const [busCnt] = await query<{ c: number }>("SELECT COUNT(*)::INT AS c FROM armada_bus WHERE status_bus = 'Aktif'");
  const [jadwalCnt] = await query<{ c: number }>("SELECT COUNT(*)::INT AS c FROM jadwal_perjalanan WHERE tanggal_operasi = CURRENT_DATE");

  const [otpRow] = await query<{ realisasi: number; tepat: number }>(
    `SELECT COALESCE(SUM(total_terealisasi),0)::INT AS realisasi,
            COALESCE(SUM(jml_tepat_waktu + jml_lebih_awal),0)::INT AS tepat
     FROM v_rekap_ketepatan_koridor`
  );
  const realisasi = otpRow?.realisasi ?? 0;
  const tepat = otpRow?.tepat ?? 0;
  const persenOtpGlobal = realisasi > 0 ? ((tepat * 100.0) / realisasi).toFixed(1) : "0.0";

  const rekapKoridor = await query<{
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
  }>("SELECT * FROM v_rekap_ketepatan_koridor ORDER BY kode_koridor ASC");

  const recentLogs = await query<{
    id_log: number;
    tanggal_operasi: string;
    kode_koridor: string;
    nama_halte: string;
    kode_lambung: string;
    waktu_rencana: string;
    waktu_aktual: string | null;
    selisih_menit: number | null;
    status_ketepatan: string;
  }>(
    "SELECT * FROM v_papan_halte ORDER BY tanggal_operasi DESC, waktu_rencana DESC LIMIT 10"
  );

  return (
    <AdminShell session={session} activePath="/admin/dashboard">
      <div className="page-header">
        <div>
          <h1>Dashboard Operasional Trans Palu</h1>
          <p className="page-subtitle">
            Ringkasan data master, jadwal harian, dan performa ketepatan waktu kedatangan bus.
          </p>
        </div>
        <div className="actions-row">
          <Link href="/admin/jadwal" className="btn btn-primary">
            + Buat Jadwal Baru
          </Link>
          <Link href="/admin/log-kedatangan" className="btn btn-outline">
            Catat Log Kedatangan
          </Link>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Halte Aktif</div>
          <div className="kpi-value">{halteCnt?.c ?? 0}</div>
          <div className="kpi-sub">Titik halte beroperasi</div>
        </div>
        <div className="kpi-card info">
          <div className="kpi-label">Koridor Aktif</div>
          <div className="kpi-value">{koridorCnt?.c ?? 0}</div>
          <div className="kpi-sub">Rute Trans Palu</div>
        </div>
        <div className="kpi-card warning">
          <div className="kpi-label">Armada Siap</div>
          <div className="kpi-value">{busCnt?.c ?? 0}</div>
          <div className="kpi-sub">Bus status Aktif</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Jadwal Hari Ini</div>
          <div className="kpi-value">{jadwalCnt?.c ?? 0}</div>
          <div className="kpi-sub">Trip tanggal {todayPaluDate()}</div>
        </div>
        <div className="kpi-card success">
          <div className="kpi-label">OTP Global</div>
          <div className="kpi-value">{persenOtpGlobal}%</div>
          <div className="kpi-sub">
            {tepat} dari {realisasi} kedatangan
          </div>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">
          Ringkasan Ketepatan Waktu per Koridor (View: <span className="mono">v_rekap_ketepatan_koridor</span>)
        </h2>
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
        <h2 className="card-title">Log Kedatangan Terbaru</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Koridor</th>
                <th>Halte</th>
                <th>Bus</th>
                <th>Rencana</th>
                <th>Aktual</th>
                <th>Selisih</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {recentLogs.map((lg) => (
                <tr key={lg.id_log}>
                  <td className="mono">{formatDateInput(lg.tanggal_operasi)}</td>
                  <td><strong>{lg.kode_koridor}</strong></td>
                  <td>{lg.nama_halte}</td>
                  <td className="mono">{lg.kode_lambung}</td>
                  <td className="mono">{formatTimeOnly(lg.waktu_rencana)}</td>
                  <td className="mono">
                    {lg.waktu_aktual ? formatTimeOnly(lg.waktu_aktual) : <span className="muted">-</span>}
                  </td>
                  <td className="mono">{formatSelisih(lg.selisih_menit)}</td>
                  <td>
                    <span className={badgeClass(lg.status_ketepatan)}>{lg.status_ketepatan}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}

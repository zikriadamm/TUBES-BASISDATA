import Link from "next/link";
import { query } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { arriveNowAction, updateLogManualAction } from "@/lib/actions";
import {
  badgeClass,
  formatDateInput,
  formatDateTime,
  formatDateTimeLocal,
  formatSelisih,
  formatTimeOnly,
} from "@/lib/format";
import { AdminShell } from "@/components/AdminShell";

export const dynamic = "force-dynamic";

export default async function LogKedatanganPage({
  searchParams,
}: {
  searchParams: Promise<{ id_jadwal?: string; tanggal?: string; status?: string; msg?: string; type?: string }>;
}) {
  const session = await requireAdmin();
  const sp = await searchParams;

  const filterJadwal = sp.id_jadwal ? Number(sp.id_jadwal) : 0;
  const filterTanggal = sp.tanggal ?? "";
  const filterStatus = sp.status ?? "";

  const jadwalList = await query<{
    id_jadwal: number;
    tanggal_operasi: string;
    jam_berangkat: string;
    kode_koridor: string;
    kode_lambung: string;
  }>(
    `SELECT jp.id_jadwal, jp.tanggal_operasi, jp.jam_berangkat, k.kode_koridor, ab.kode_lambung
     FROM jadwal_perjalanan jp
     JOIN koridor k ON jp.id_koridor = k.id_koridor
     JOIN armada_bus ab ON jp.id_bus = ab.id_bus
     ORDER BY jp.tanggal_operasi DESC, jp.jam_berangkat DESC`
  );

  const conds: string[] = ["1=1"];
  const params: unknown[] = [];

  if (filterJadwal > 0) {
    params.push(filterJadwal);
    conds.push(`id_jadwal = $${params.length}`);
  }
  if (filterTanggal !== "") {
    params.push(filterTanggal);
    conds.push(`tanggal_operasi = $${params.length}`);
  }
  if (filterStatus !== "") {
    params.push(filterStatus);
    conds.push(`status_ketepatan = $${params.length}::status_ketepatan_enum`);
  }

  const logs = await query<{
    id_log: number;
    id_jadwal: number;
    kode_koridor: string;
    kode_lambung: string;
    tanggal_operasi: string;
    urutan_halte: number | null;
    kode_halte: string;
    nama_halte: string;
    waktu_rencana: string;
    waktu_aktual: string | null;
    selisih_menit: number | null;
    status_ketepatan: string;
    catatan: string | null;
  }>(
    `SELECT * FROM v_papan_halte WHERE ${conds.join(" AND ")} ORDER BY tanggal_operasi DESC, id_jadwal DESC, urutan_halte ASC`,
    params
  );

  return (
    <AdminShell session={session} activePath="/admin/log-kedatangan" flashMsg={sp.msg} flashType={sp.type}>
      <div className="page-header">
        <div>
          <h1>Pencatatan Log Kedatangan Bus</h1>
          <p className="page-subtitle">
            Gunakan tombol <strong>Tiba Sekarang</strong> atau ubah jam aktual manual. Trigger PL/pgSQL{" "}
            <span className="mono">trg_log_kedatangan_bu</span> otomatis menghitung selisih &amp; status (toleransi &le; 5 menit = Tepat Waktu).
          </p>
        </div>
      </div>

      <div className="card">
        <form method="get" action="/admin/log-kedatangan" className="filter-bar" style={{ marginBottom: 0 }}>
          <div className="form-group">
            <label>Filter Jadwal Trip</label>
            <select name="id_jadwal" defaultValue={String(filterJadwal)}>
              <option value="0">Semua Jadwal</option>
              {jadwalList.map((jl) => (
                <option key={jl.id_jadwal} value={jl.id_jadwal}>
                  #{jl.id_jadwal} | {formatDateInput(jl.tanggal_operasi)} {formatTimeOnly(jl.jam_berangkat)} ({jl.kode_koridor} / {jl.kode_lambung})
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>Tanggal Operasi</label>
            <input type="date" name="tanggal" defaultValue={filterTanggal} />
          </div>
          <div className="form-group">
            <label>Status Ketepatan</label>
            <select name="status" defaultValue={filterStatus}>
              <option value="">Semua Status</option>
              <option value="Terjadwal">Terjadwal</option>
              <option value="Lebih Awal">Lebih Awal</option>
              <option value="Tepat Waktu">Tepat Waktu</option>
              <option value="Terlambat">Terlambat</option>
            </select>
          </div>
          <div className="actions-row">
            <button type="submit" className="btn btn-primary">Terapkan Filter</button>
            <Link href="/admin/log-kedatangan" className="btn btn-outline">Reset</Link>
          </div>
        </form>
      </div>

      <div className="card">
        <h2 className="card-title">Daftar Log Kedatangan ({logs.length} Baris)</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Jadwal / Koridor</th>
                <th>Halte</th>
                <th>Rencana Tiba</th>
                <th>Input Waktu Aktual &amp; Catatan</th>
                <th>Selisih</th>
                <th>Status</th>
                <th>Aksi Cepat</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center muted">
                    Tidak ada log kedatangan untuk filter yang dipilih.
                  </td>
                </tr>
              ) : (
                logs.map((lg) => (
                  <tr key={lg.id_log}>
                    <td>
                      <span className="mono">
                        <strong>#{lg.id_jadwal} ({lg.kode_koridor})</strong>
                      </span>
                      <br />
                      <span className="muted">
                        {lg.kode_lambung} &bull; {formatDateInput(lg.tanggal_operasi)}
                      </span>
                    </td>
                    <td>
                      <strong>#{lg.urutan_halte ?? "-"} {lg.nama_halte}</strong>
                      <br />
                      <span className="muted">{lg.kode_halte}</span>
                    </td>
                    <td className="mono">{formatDateTime(lg.waktu_rencana)}</td>
                    <td style={{ minWidth: 260 }}>
                      <form
                        action={updateLogManualAction}
                        key={`${lg.id_log}-${lg.waktu_aktual ?? "null"}-${lg.catatan ?? ""}`}
                        style={{ display: "flex", flexDirection: "column", gap: 6 }}
                      >
                        <input type="hidden" name="id_log" value={lg.id_log} />
                        <input type="hidden" name="redirect_jadwal" value={filterJadwal > 0 ? filterJadwal : ""} />
                        <input type="hidden" name="redirect_tanggal" value={filterTanggal} />
                        <input type="hidden" name="redirect_status" value={filterStatus} />
                        <input type="datetime-local" name="waktu_aktual" defaultValue={formatDateTimeLocal(lg.waktu_aktual)} />
                        <div className="actions-row">
                          <input type="text" name="catatan" placeholder="Catatan lapangan..." defaultValue={lg.catatan ?? ""} style={{ flex: 1 }} />
                          <button type="submit" className="btn btn-primary btn-sm">Simpan</button>
                        </div>
                      </form>
                    </td>
                    <td className="mono">{formatSelisih(lg.selisih_menit)}</td>
                    <td><span className={badgeClass(lg.status_ketepatan)}>{lg.status_ketepatan}</span></td>
                    <td>
                      <form action={arriveNowAction}>
                        <input type="hidden" name="id_log" value={lg.id_log} />
                        <input type="hidden" name="redirect_jadwal" value={filterJadwal > 0 ? filterJadwal : ""} />
                        <input type="hidden" name="redirect_tanggal" value={filterTanggal} />
                        <input type="hidden" name="redirect_status" value={filterStatus} />
                        <button type="submit" className="btn btn-success btn-sm">Tiba Sekarang</button>
                      </form>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}

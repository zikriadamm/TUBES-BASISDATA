import { query } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { addRuteHalteAction, updateRuteHalteAction, deleteRuteHalteAction } from "@/lib/actions";
import { AdminShell } from "@/components/AdminShell";
import { AutoSubmitSelect } from "@/components/AutoSubmitSelect";

export const dynamic = "force-dynamic";

export default async function RuteHaltePage({
  searchParams,
}: {
  searchParams: Promise<{ id_koridor?: string; msg?: string; type?: string }>;
}) {
  const session = await requireAdmin();
  const sp = await searchParams;

  const koridors = await query<{ id_koridor: number; kode_koridor: string; nama_koridor: string }>(
    "SELECT id_koridor, kode_koridor, nama_koridor FROM koridor ORDER BY kode_koridor ASC"
  );
  const haltes = await query<{ id_halte: number; kode_halte: string; nama_halte: string }>(
    "SELECT id_halte, kode_halte, nama_halte FROM halte WHERE status_halte <> 'Nonaktif' ORDER BY kode_halte ASC"
  );

  const selectedKoridor = sp.id_koridor ? Number(sp.id_koridor) : koridors[0]?.id_koridor ?? 0;

  const rutes = await query<{
    id_rute_halte: number;
    id_halte: number;
    urutan_halte: number;
    estimasi_menit_dari_awal: number;
    kode_halte: string;
    nama_halte: string;
    kecamatan: string;
  }>(
    `SELECT rh.*, h.kode_halte, h.nama_halte, h.kecamatan
     FROM rute_halte rh
     JOIN halte h ON rh.id_halte = h.id_halte
     WHERE rh.id_koridor = $1
     ORDER BY rh.urutan_halte ASC`,
    [selectedKoridor]
  );

  const nextUrutan = rutes.length === 0 ? 1 : rutes[rutes.length - 1].urutan_halte + 1;
  const nextEstimasi = rutes.length === 0 ? 0 : rutes[rutes.length - 1].estimasi_menit_dari_awal + 10;

  return (
    <AdminShell session={session} activePath="/admin/rute-halte" flashMsg={sp.msg} flashType={sp.type}>
      <div className="page-header">
        <div>
          <h1>Pemetaan Rute-Halte (Relasi M:N)</h1>
          <p className="page-subtitle">
            Atur urutan halte dan estimasi waktu tempuh dari titik awal. Data ini dipakai oleh fungsi PL/pgSQL{" "}
            <span className="mono">sp_generate_log_jadwal</span>.
          </p>
        </div>
      </div>

      <div className="card">
        <form method="get" action="/admin/rute-halte" className="filter-bar" style={{ marginBottom: 0 }}>
          <div className="form-group" style={{ maxWidth: 480 }}>
            <label htmlFor="id_koridor">Pilih Koridor untuk Dikelola</label>
            <AutoSubmitSelect name="id_koridor" id="id_koridor" defaultValue={selectedKoridor}>
              {koridors.map((k) => (
                <option key={k.id_koridor} value={k.id_koridor}>
                  {k.kode_koridor} — {k.nama_koridor}
                </option>
              ))}
            </AutoSubmitSelect>
          </div>
        </form>
      </div>

      <div className="card">
        <h2 className="card-title">Tambah Titik Halte ke Koridor</h2>
        <form action={addRuteHalteAction}>
          <input type="hidden" name="id_koridor" value={selectedKoridor} />
          <div className="form-grid">
            <div className="form-group">
              <label>Halte</label>
              <select name="id_halte" required>
                {haltes.map((h) => (
                  <option key={h.id_halte} value={h.id_halte}>
                    {h.kode_halte} — {h.nama_halte}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Urutan Halte</label>
              <input type="number" name="urutan_halte" min={1} required defaultValue={nextUrutan} key={`u-${nextUrutan}`} />
            </div>
            <div className="form-group">
              <label>Estimasi Menit dari Titik Awal</label>
              <input type="number" name="estimasi_menit_dari_awal" min={0} required defaultValue={nextEstimasi} key={`e-${nextEstimasi}`} />
            </div>
          </div>
          <div style={{ marginTop: 14 }}>
            <button type="submit" className="btn btn-primary">+ Tambah ke Rute</button>
          </div>
        </form>
      </div>

      <div className="card">
        <h2 className="card-title">Urutan Halte pada Koridor Terpilih</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Urutan</th>
                <th>Kode Halte</th>
                <th>Nama Halte</th>
                <th>Kecamatan</th>
                <th>Estimasi (Menit)</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {rutes.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center muted">
                    Belum ada halte dipetakan untuk koridor ini.
                  </td>
                </tr>
              ) : (
                rutes.map((rt) => (
                  <tr key={rt.id_rute_halte}>
                    <td colSpan={6} style={{ padding: 0, border: "none" }}>
                      <div style={{ display: "grid", gridTemplateColumns: "90px 120px 1fr 140px 130px 160px", alignItems: "center", borderBottom: "1px solid var(--border)" }}>
                        <form action={updateRuteHalteAction} style={{ display: "contents" }}>
                          <input type="hidden" name="id_koridor" value={selectedKoridor} />
                          <input type="hidden" name="id_rute_halte" value={rt.id_rute_halte} />
                          <div style={{ padding: "8px 12px" }}>
                            <input type="number" name="urutan_halte" min={1} defaultValue={rt.urutan_halte} />
                          </div>
                          <div style={{ padding: "8px 12px" }} className="mono"><strong>{rt.kode_halte}</strong></div>
                          <div style={{ padding: "8px 12px" }}>{rt.nama_halte}</div>
                          <div style={{ padding: "8px 12px" }}>{rt.kecamatan}</div>
                          <div style={{ padding: "8px 12px" }}>
                            <input type="number" name="estimasi_menit_dari_awal" min={0} defaultValue={rt.estimasi_menit_dari_awal} />
                          </div>
                          <div style={{ padding: "8px 12px" }} className="actions-row">
                            <button type="submit" className="btn btn-primary btn-sm">Simpan</button>
                            <button
                              type="submit"
                              formAction={deleteRuteHalteAction}
                              className="btn btn-danger btn-sm"
                            >
                              Hapus
                            </button>
                          </div>
                        </form>
                      </div>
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

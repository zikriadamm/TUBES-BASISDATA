import Link from "next/link";
import { query } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { saveKoridorAction, deleteKoridorAction } from "@/lib/actions";
import { badgeClass, formatRupiah } from "@/lib/format";
import { AdminShell } from "@/components/AdminShell";
import { ConfirmButton } from "@/components/ConfirmButton";

export const dynamic = "force-dynamic";

interface Koridor {
  id_koridor: number;
  kode_koridor: string;
  nama_koridor: string;
  titik_awal: string;
  titik_akhir: string;
  tarif_rp: number;
  status_koridor: string;
  jumlah_halte?: number;
}

export default async function KoridorPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; msg?: string; type?: string }>;
}) {
  const session = await requireAdmin();
  const sp = await searchParams;

  const editRow = sp.edit
    ? (await query<Koridor>("SELECT * FROM koridor WHERE id_koridor = $1", [Number(sp.edit)]))[0] ?? null
    : null;

  const rows = await query<Koridor>(
    `SELECT k.*, COUNT(rh.id_rute_halte)::INT AS jumlah_halte
     FROM koridor k
     LEFT JOIN rute_halte rh ON rh.id_koridor = k.id_koridor
     GROUP BY k.id_koridor
     ORDER BY k.kode_koridor ASC`
  );

  return (
    <AdminShell session={session} activePath="/admin/koridor" flashMsg={sp.msg} flashType={sp.type}>
      <div className="page-header">
        <div>
          <h1>Manajemen Data Koridor</h1>
          <p className="page-subtitle">Kelola jalur layanan bus Trans Palu beserta tarif standar dan status operasinya.</p>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">{editRow ? "Ubah Data Koridor" : "Tambah Koridor Baru"}</h2>
        <form action={saveKoridorAction} key={editRow?.id_koridor ?? "new"}>
          <input type="hidden" name="id_koridor" value={editRow?.id_koridor ?? 0} />
          <div className="form-grid">
            <div className="form-group">
              <label>Kode Koridor</label>
              <input type="text" name="kode_koridor" required maxLength={10} placeholder="K4" defaultValue={editRow?.kode_koridor ?? ""} />
            </div>
            <div className="form-group">
              <label>Nama Koridor</label>
              <input type="text" name="nama_koridor" required maxLength={120} defaultValue={editRow?.nama_koridor ?? ""} />
            </div>
            <div className="form-group">
              <label>Titik Awal</label>
              <input type="text" name="titik_awal" required maxLength={100} defaultValue={editRow?.titik_awal ?? ""} />
            </div>
            <div className="form-group">
              <label>Titik Akhir</label>
              <input type="text" name="titik_akhir" required maxLength={100} defaultValue={editRow?.titik_akhir ?? ""} />
            </div>
            <div className="form-group">
              <label>Tarif (Rp)</label>
              <input type="number" name="tarif_rp" required min={0} step={500} defaultValue={editRow?.tarif_rp ?? 5000} />
            </div>
            <div className="form-group">
              <label>Status</label>
              <select name="status_koridor" defaultValue={editRow?.status_koridor ?? "Aktif"}>
                <option value="Aktif">Aktif</option>
                <option value="Nonaktif">Nonaktif</option>
              </select>
            </div>
          </div>
          <div className="actions-row" style={{ marginTop: 14 }}>
            <button type="submit" className="btn btn-primary">
              {editRow ? "Simpan Perubahan" : "Tambah Koridor"}
            </button>
            {editRow && (
              <Link href="/admin/koridor" className="btn btn-outline">Batal Ubah</Link>
            )}
          </div>
        </form>
      </div>

      <div className="card">
        <h2 className="card-title">Daftar Koridor ({rows.length})</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Kode</th>
                <th>Nama Koridor</th>
                <th>Titik Awal &rarr; Akhir</th>
                <th className="text-center">Jumlah Halte</th>
                <th>Tarif</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id_koridor}>
                  <td className="mono"><strong>{r.kode_koridor}</strong></td>
                  <td><strong>{r.nama_koridor}</strong></td>
                  <td>{r.titik_awal} &rarr; {r.titik_akhir}</td>
                  <td className="text-center">
                    <Link href={`/admin/rute-halte?id_koridor=${r.id_koridor}`}>
                      <strong>{r.jumlah_halte ?? 0} Halte</strong>
                    </Link>
                  </td>
                  <td>{formatRupiah(r.tarif_rp)}</td>
                  <td><span className={badgeClass(r.status_koridor)}>{r.status_koridor}</span></td>
                  <td>
                    <div className="actions-row">
                      <Link href={`/admin/rute-halte?id_koridor=${r.id_koridor}`} className="btn btn-outline btn-sm">Atur Rute</Link>
                      <Link href={`/admin/koridor?edit=${r.id_koridor}`} className="btn btn-outline btn-sm">Ubah</Link>
                      <form action={deleteKoridorAction} style={{ display: "inline" }}>
                        <input type="hidden" name="id_koridor" value={r.id_koridor} />
                        <ConfirmButton message="Yakin ingin menghapus koridor ini?" className="btn btn-danger btn-sm">
                          Hapus
                        </ConfirmButton>
                      </form>
                    </div>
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

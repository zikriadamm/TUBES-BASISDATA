import Link from "next/link";
import { query } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { saveSopirAction, deleteSopirAction } from "@/lib/actions";
import { badgeClass } from "@/lib/format";
import { AdminShell } from "@/components/AdminShell";
import { ConfirmButton } from "@/components/ConfirmButton";

export const dynamic = "force-dynamic";

interface Sopir {
  id_sopir: number;
  no_sim: string;
  nama_sopir: string;
  no_hp: string;
  status_sopir: string;
}

export default async function SopirPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; msg?: string; type?: string }>;
}) {
  const session = await requireAdmin();
  const sp = await searchParams;

  const editRow = sp.edit
    ? (await query<Sopir>("SELECT * FROM sopir WHERE id_sopir = $1", [Number(sp.edit)]))[0] ?? null
    : null;

  const rows = await query<Sopir>("SELECT * FROM sopir ORDER BY nama_sopir ASC");

  return (
    <AdminShell session={session} activePath="/admin/sopir" flashMsg={sp.msg} flashType={sp.type}>
      <div className="page-header">
        <div>
          <h1>Manajemen Data Sopir</h1>
          <p className="page-subtitle">Kelola data pengemudi bus Trans Palu beserta nomor SIM dan status tugas.</p>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">{editRow ? "Ubah Data Sopir" : "Tambah Sopir Baru"}</h2>
        <form action={saveSopirAction} key={editRow?.id_sopir ?? "new"}>
          <input type="hidden" name="id_sopir" value={editRow?.id_sopir ?? 0} />
          <div className="form-grid">
            <div className="form-group">
              <label>No. SIM</label>
              <input type="text" name="no_sim" required maxLength={25} placeholder="SIM-B2-720107" defaultValue={editRow?.no_sim ?? ""} />
            </div>
            <div className="form-group">
              <label>Nama Lengkap Sopir</label>
              <input type="text" name="nama_sopir" required maxLength={80} defaultValue={editRow?.nama_sopir ?? ""} />
            </div>
            <div className="form-group">
              <label>No. HP</label>
              <input type="text" name="no_hp" required maxLength={20} placeholder="0812xxxxxxxx" defaultValue={editRow?.no_hp ?? ""} />
            </div>
            <div className="form-group">
              <label>Status Sopir</label>
              <select name="status_sopir" defaultValue={editRow?.status_sopir ?? "Aktif"}>
                <option value="Aktif">Aktif</option>
                <option value="Cuti">Cuti</option>
                <option value="Nonaktif">Nonaktif</option>
              </select>
            </div>
          </div>
          <div className="actions-row" style={{ marginTop: 14 }}>
            <button type="submit" className="btn btn-primary">
              {editRow ? "Simpan Perubahan" : "Tambah Sopir"}
            </button>
            {editRow && <Link href="/admin/sopir" className="btn btn-outline">Batal Ubah</Link>}
          </div>
        </form>
      </div>

      <div className="card">
        <h2 className="card-title">Daftar Sopir ({rows.length})</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>No. SIM</th>
                <th>Nama Sopir</th>
                <th>No. HP</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id_sopir}>
                  <td className="mono"><strong>{r.no_sim}</strong></td>
                  <td>{r.nama_sopir}</td>
                  <td className="mono">{r.no_hp}</td>
                  <td><span className={badgeClass(r.status_sopir)}>{r.status_sopir}</span></td>
                  <td>
                    <div className="actions-row">
                      <Link href={`/admin/sopir?edit=${r.id_sopir}`} className="btn btn-outline btn-sm">Ubah</Link>
                      <form action={deleteSopirAction} style={{ display: "inline" }}>
                        <input type="hidden" name="id_sopir" value={r.id_sopir} />
                        <ConfirmButton message="Yakin ingin menghapus data sopir ini?" className="btn btn-danger btn-sm">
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

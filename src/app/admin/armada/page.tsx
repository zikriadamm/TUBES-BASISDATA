import Link from "next/link";
import { query } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { saveArmadaAction, deleteArmadaAction } from "@/lib/actions";
import { badgeClass } from "@/lib/format";
import { AdminShell } from "@/components/AdminShell";
import { ConfirmButton } from "@/components/ConfirmButton";

export const dynamic = "force-dynamic";

interface Armada {
  id_bus: number;
  no_polisi: string;
  kode_lambung: string;
  kapasitas: number;
  tahun_operasi: number;
  status_bus: string;
}

export default async function ArmadaPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; msg?: string; type?: string }>;
}) {
  const session = await requireAdmin();
  const sp = await searchParams;

  const editRow = sp.edit
    ? (await query<Armada>("SELECT * FROM armada_bus WHERE id_bus = $1", [Number(sp.edit)]))[0] ?? null
    : null;

  const rows = await query<Armada>("SELECT * FROM armada_bus ORDER BY kode_lambung ASC");

  return (
    <AdminShell session={session} activePath="/admin/armada" flashMsg={sp.msg} flashType={sp.type}>
      <div className="page-header">
        <div>
          <h1>Manajemen Armada Bus</h1>
          <p className="page-subtitle">Kelola data kendaraan Trans Palu, kapasitas kursi, dan status kelaikan.</p>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">{editRow ? "Ubah Data Armada" : "Tambah Armada Baru"}</h2>
        <form action={saveArmadaAction} key={editRow?.id_bus ?? "new"}>
          <input type="hidden" name="id_bus" value={editRow?.id_bus ?? 0} />
          <div className="form-grid">
            <div className="form-group">
              <label>Kode Lambung</label>
              <input type="text" name="kode_lambung" required maxLength={15} placeholder="TP-07" defaultValue={editRow?.kode_lambung ?? ""} />
            </div>
            <div className="form-group">
              <label>No. Polisi</label>
              <input type="text" name="no_polisi" required maxLength={15} placeholder="DN 7017 AU" defaultValue={editRow?.no_polisi ?? ""} />
            </div>
            <div className="form-group">
              <label>Kapasitas (Kursi)</label>
              <input type="number" name="kapasitas" required min={10} max={120} defaultValue={editRow?.kapasitas ?? 30} />
            </div>
            <div className="form-group">
              <label>Tahun Operasi</label>
              <input type="number" name="tahun_operasi" required min={2010} max={2035} defaultValue={editRow?.tahun_operasi ?? new Date().getFullYear()} />
            </div>
            <div className="form-group">
              <label>Status Bus</label>
              <select name="status_bus" defaultValue={editRow?.status_bus ?? "Aktif"}>
                <option value="Aktif">Aktif</option>
                <option value="Perawatan">Perawatan</option>
                <option value="Nonaktif">Nonaktif</option>
              </select>
            </div>
          </div>
          <div className="actions-row" style={{ marginTop: 14 }}>
            <button type="submit" className="btn btn-primary">
              {editRow ? "Simpan Perubahan" : "Tambah Armada"}
            </button>
            {editRow && <Link href="/admin/armada" className="btn btn-outline">Batal Ubah</Link>}
          </div>
        </form>
      </div>

      <div className="card">
        <h2 className="card-title">Daftar Armada Bus ({rows.length})</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Kode Lambung</th>
                <th>No. Polisi</th>
                <th className="text-center">Kapasitas</th>
                <th className="text-center">Tahun</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id_bus}>
                  <td className="mono"><strong>{r.kode_lambung}</strong></td>
                  <td className="mono">{r.no_polisi}</td>
                  <td className="text-center">{r.kapasitas} Kursi</td>
                  <td className="text-center">{r.tahun_operasi}</td>
                  <td><span className={badgeClass(r.status_bus)}>{r.status_bus}</span></td>
                  <td>
                    <div className="actions-row">
                      <Link href={`/admin/armada?edit=${r.id_bus}`} className="btn btn-outline btn-sm">Ubah</Link>
                      <form action={deleteArmadaAction} style={{ display: "inline" }}>
                        <input type="hidden" name="id_bus" value={r.id_bus} />
                        <ConfirmButton message="Yakin ingin menghapus armada ini?" className="btn btn-danger btn-sm">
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

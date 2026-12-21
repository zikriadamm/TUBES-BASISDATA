import Link from "next/link";
import { query } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { saveHalteAction, deleteHalteAction } from "@/lib/actions";
import { badgeClass } from "@/lib/format";
import { AdminShell } from "@/components/AdminShell";
import { ConfirmButton } from "@/components/ConfirmButton";

export const dynamic = "force-dynamic";

interface Halte {
  id_halte: number;
  kode_halte: string;
  nama_halte: string;
  alamat: string;
  kecamatan: string;
  fasilitas: string;
  status_halte: string;
}

export default async function HaltePage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; q?: string; msg?: string; type?: string }>;
}) {
  const session = await requireAdmin();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();

  const editRow = sp.edit
    ? (await query<Halte>("SELECT * FROM halte WHERE id_halte = $1", [Number(sp.edit)]))[0] ?? null
    : null;

  const rows = q
    ? await query<Halte>(
        `SELECT * FROM halte
         WHERE kode_halte ILIKE $1 OR nama_halte ILIKE $1 OR kecamatan ILIKE $1
         ORDER BY kode_halte ASC`,
        [`%${q}%`]
      )
    : await query<Halte>("SELECT * FROM halte ORDER BY kode_halte ASC");

  return (
    <AdminShell session={session} activePath="/admin/halte" flashMsg={sp.msg} flashType={sp.type}>
      <div className="page-header">
        <div>
          <h1>Manajemen Data Halte</h1>
          <p className="page-subtitle">Kelola titik halte Trans Palu beserta alamat, kecamatan, dan fasilitasnya.</p>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">{editRow ? "Ubah Data Halte" : "Tambah Halte Baru"}</h2>
        <form action={saveHalteAction} key={editRow?.id_halte ?? "new"}>
          <input type="hidden" name="id_halte" value={editRow?.id_halte ?? 0} />
          <div className="form-grid">
            <div className="form-group">
              <label>Kode Halte</label>
              <input type="text" name="kode_halte" required maxLength={10} placeholder="misal HLT-13" defaultValue={editRow?.kode_halte ?? ""} />
            </div>
            <div className="form-group">
              <label>Nama Halte</label>
              <input type="text" name="nama_halte" required maxLength={100} placeholder="Halte ..." defaultValue={editRow?.nama_halte ?? ""} />
            </div>
            <div className="form-group">
              <label>Kecamatan</label>
              <input type="text" name="kecamatan" required maxLength={60} placeholder="Mantikulore / Palu Timur" defaultValue={editRow?.kecamatan ?? ""} />
            </div>
            <div className="form-group">
              <label>Status Halte</label>
              <select name="status_halte" defaultValue={editRow?.status_halte ?? "Aktif"}>
                <option value="Aktif">Aktif</option>
                <option value="Perbaikan">Perbaikan</option>
                <option value="Nonaktif">Nonaktif</option>
              </select>
            </div>
            <div className="form-group span-2">
              <label>Alamat Lengkap</label>
              <input type="text" name="alamat" required maxLength={180} defaultValue={editRow?.alamat ?? ""} />
            </div>
            <div className="form-group span-2">
              <label>Fasilitas</label>
              <input type="text" name="fasilitas" maxLength={180} placeholder="Shelter, Kursi, Penerangan, Papan Rute" defaultValue={editRow?.fasilitas ?? ""} />
            </div>
          </div>
          <div className="actions-row" style={{ marginTop: 14 }}>
            <button type="submit" className="btn btn-primary">
              {editRow ? "Simpan Perubahan" : "Tambah Halte"}
            </button>
            {editRow && (
              <Link href="/admin/halte" className="btn btn-outline">
                Batal Ubah
              </Link>
            )}
          </div>
        </form>
      </div>

      <div className="card">
        <div className="page-header" style={{ marginBottom: 12 }}>
          <h2 className="card-title" style={{ border: "none", padding: 0, margin: 0 }}>
            Daftar Halte ({rows.length})
          </h2>
          <form method="get" action="/admin/halte" className="actions-row">
            <input type="text" name="q" placeholder="Cari kode, nama, atau kecamatan..." defaultValue={q} style={{ width: 240 }} />
            <button type="submit" className="btn btn-outline btn-sm">Cari</button>
            {q && (
              <Link href="/admin/halte" className="btn btn-outline btn-sm">Reset</Link>
            )}
          </form>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Kode</th>
                <th>Nama Halte</th>
                <th>Alamat</th>
                <th>Kecamatan</th>
                <th>Fasilitas</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id_halte}>
                  <td className="mono"><strong>{r.kode_halte}</strong></td>
                  <td><strong>{r.nama_halte}</strong></td>
                  <td>{r.alamat}</td>
                  <td>{r.kecamatan}</td>
                  <td className="muted">{r.fasilitas}</td>
                  <td><span className={badgeClass(r.status_halte)}>{r.status_halte}</span></td>
                  <td>
                    <div className="actions-row">
                      <Link href={`/admin/halte?edit=${r.id_halte}`} className="btn btn-outline btn-sm">Ubah</Link>
                      <form action={deleteHalteAction} style={{ display: "inline" }}>
                        <input type="hidden" name="id_halte" value={r.id_halte} />
                        <ConfirmButton message="Yakin ingin menghapus halte ini?" className="btn btn-danger btn-sm">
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

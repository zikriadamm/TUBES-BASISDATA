import Link from "next/link";
import { query } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { createJadwalAction, updateJadwalStatusAction, deleteJadwalAction } from "@/lib/actions";
import { formatDateInput, formatTimeOnly, todayPaluDate } from "@/lib/format";
import { AdminShell } from "@/components/AdminShell";
import { AutoSubmitSelect } from "@/components/AutoSubmitSelect";
import { ConfirmButton } from "@/components/ConfirmButton";

export const dynamic = "force-dynamic";

export default async function JadwalPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string; type?: string }>;
}) {
  const session = await requireAdmin();
  const sp = await searchParams;

  const koridors = await query<{ id_koridor: number; kode_koridor: string; nama_koridor: string }>(
    "SELECT id_koridor, kode_koridor, nama_koridor FROM koridor WHERE status_koridor = 'Aktif' ORDER BY kode_koridor ASC"
  );
  const buses = await query<{ id_bus: number; kode_lambung: string; no_polisi: string }>(
    "SELECT id_bus, kode_lambung, no_polisi FROM armada_bus WHERE status_bus = 'Aktif' ORDER BY kode_lambung ASC"
  );
  const sopirs = await query<{ id_sopir: number; nama_sopir: string }>(
    "SELECT id_sopir, nama_sopir FROM sopir WHERE status_sopir = 'Aktif' ORDER BY nama_sopir ASC"
  );

  const jadwals = await query<{
    id_jadwal: number;
    tanggal_operasi: string;
    jam_berangkat: string;
    status_perjalanan: string;
    kode_koridor: string;
    nama_koridor: string;
    kode_lambung: string;
    no_polisi: string;
    nama_sopir: string;
    total_halte: number;
    halte_tercatat: number;
  }>(
    `SELECT
       jp.id_jadwal, jp.tanggal_operasi, jp.jam_berangkat, jp.status_perjalanan,
       k.kode_koridor, k.nama_koridor,
       ab.kode_lambung, ab.no_polisi,
       s.nama_sopir,
       COUNT(lk.id_log)::INT AS total_halte,
       COUNT(lk.id_log) FILTER (WHERE lk.status_ketepatan <> 'Terjadwal')::INT AS halte_tercatat
     FROM jadwal_perjalanan jp
     JOIN koridor k ON jp.id_koridor = k.id_koridor
     JOIN armada_bus ab ON jp.id_bus = ab.id_bus
     JOIN sopir s ON jp.id_sopir = s.id_sopir
     LEFT JOIN log_kedatangan lk ON lk.id_jadwal = jp.id_jadwal
     GROUP BY jp.id_jadwal, k.kode_koridor, k.nama_koridor, ab.kode_lambung, ab.no_polisi, s.nama_sopir
     ORDER BY jp.tanggal_operasi DESC, jp.jam_berangkat DESC`
  );

  return (
    <AdminShell session={session} activePath="/admin/jadwal" flashMsg={sp.msg} flashType={sp.type}>
      <div className="page-header">
        <div>
          <h1>Manajemen Jadwal Perjalanan</h1>
          <p className="page-subtitle">
            Menambahkan jadwal baru akan otomatis memanggil fungsi PL/pgSQL{" "}
            <span className="mono">sp_generate_log_jadwal</span> untuk membuat rencana kedatangan tiap halte.
          </p>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">Buat Jadwal Perjalanan Baru</h2>
        <form action={createJadwalAction}>
          <div className="form-grid">
            <div className="form-group">
              <label>Koridor</label>
              <select name="id_koridor" required>
                {koridors.map((k) => (
                  <option key={k.id_koridor} value={k.id_koridor}>
                    {k.kode_koridor} — {k.nama_koridor}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Armada Bus</label>
              <select name="id_bus" required>
                {buses.map((b) => (
                  <option key={b.id_bus} value={b.id_bus}>
                    {b.kode_lambung} ({b.no_polisi})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Sopir</label>
              <select name="id_sopir" required>
                {sopirs.map((s) => (
                  <option key={s.id_sopir} value={s.id_sopir}>
                    {s.nama_sopir}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Tanggal Operasi</label>
              <input type="date" name="tanggal_operasi" required defaultValue={todayPaluDate()} />
            </div>
            <div className="form-group">
              <label>Jam Berangkat</label>
              <input type="time" name="jam_berangkat" required defaultValue="07:00" />
            </div>
            <div className="form-group">
              <label>Status Awal</label>
              <select name="status_perjalanan" defaultValue="Terjadwal">
                <option value="Terjadwal">Terjadwal</option>
                <option value="Berjalan">Berjalan</option>
              </select>
            </div>
          </div>
          <div style={{ marginTop: 14 }}>
            <button type="submit" className="btn btn-primary">
              + Simpan Jadwal &amp; Generate Log Halte
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <h2 className="card-title">Daftar Jadwal Perjalanan ({jadwals.length})</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Tanggal &amp; Jam</th>
                <th>Koridor</th>
                <th>Bus &amp; Sopir</th>
                <th className="text-center">Progres Halte</th>
                <th>Status Perjalanan</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {jadwals.map((j) => (
                <tr key={j.id_jadwal}>
                  <td className="mono">#{j.id_jadwal}</td>
                  <td className="mono">
                    <strong>{formatDateInput(j.tanggal_operasi)}</strong>
                    <br />
                    <span className="muted">Berangkat {formatTimeOnly(j.jam_berangkat)}</span>
                  </td>
                  <td>
                    <strong>{j.kode_koridor}</strong>
                    <br />
                    <span className="muted">{j.nama_koridor}</span>
                  </td>
                  <td>
                    <span className="mono"><strong>{j.kode_lambung}</strong></span> ({j.no_polisi})
                    <br />
                    <span className="muted">Sopir: {j.nama_sopir}</span>
                  </td>
                  <td className="text-center">
                    <strong>{j.halte_tercatat} / {j.total_halte}</strong> Halte
                  </td>
                  <td>
                    <form action={updateJadwalStatusAction}>
                      <input type="hidden" name="id_jadwal" value={j.id_jadwal} />
                      <AutoSubmitSelect
                        name="status_perjalanan"
                        defaultValue={j.status_perjalanan}
                        style={{ width: 125, padding: "5px 8px" }}
                      >
                        <option value="Terjadwal">Terjadwal</option>
                        <option value="Berjalan">Berjalan</option>
                        <option value="Selesai">Selesai</option>
                        <option value="Dibatalkan">Dibatalkan</option>
                      </AutoSubmitSelect>
                    </form>
                  </td>
                  <td>
                    <div className="actions-row">
                      <Link href={`/admin/log-kedatangan?id_jadwal=${j.id_jadwal}`} className="btn btn-primary btn-sm">
                        Log Halte
                      </Link>
                      <form action={deleteJadwalAction} style={{ display: "inline" }}>
                        <input type="hidden" name="id_jadwal" value={j.id_jadwal} />
                        <ConfirmButton
                          message="Hapus jadwal ini beserta seluruh log kedatangannya?"
                          className="btn btn-danger btn-sm"
                        >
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

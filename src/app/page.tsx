import Link from "next/link";
import { query } from "@/lib/db";
import { getAdminSession } from "@/lib/auth";
import { badgeClass, formatDateTime, formatSelisih, todayPaluDate } from "@/lib/format";
import { Topbar } from "@/components/Topbar";
import { AutoSubmitSelect } from "@/components/AutoSubmitSelect";

export const dynamic = "force-dynamic";

interface HalteRow {
  id_halte: number;
  kode_halte: string;
  nama_halte: string;
  alamat: string;
  kecamatan: string;
  fasilitas: string;
  status_halte: string;
}

interface KoridorRow {
  id_koridor: number;
  kode_koridor: string;
  nama_koridor: string;
}

interface KoridorMelintasRow {
  kode_koridor: string;
  nama_koridor: string;
  urutan_halte: number;
  tarif_rp: number;
}

interface PapanRow {
  id_log: number;
  kode_koridor: string;
  nama_koridor: string;
  titik_akhir: string;
  urutan_halte: number | null;
  kode_lambung: string;
  no_polisi: string;
  nama_sopir: string;
  waktu_rencana: string;
  waktu_aktual: string | null;
  selisih_menit: number | null;
  status_ketepatan: string;
  catatan: string | null;
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ id_halte?: string; id_koridor?: string; tanggal?: string }>;
}) {
  const sp = await searchParams;
  const session = await getAdminSession();

  const haltes = await query<HalteRow>(
    "SELECT id_halte, kode_halte, nama_halte, alamat, kecamatan, fasilitas, status_halte FROM halte WHERE status_halte <> 'Nonaktif' ORDER BY kode_halte ASC"
  );
  const koridors = await query<KoridorRow>(
    "SELECT id_koridor, kode_koridor, nama_koridor FROM koridor WHERE status_koridor = 'Aktif' ORDER BY kode_koridor ASC"
  );

  const selectedHalteId = sp.id_halte ? Number(sp.id_halte) : haltes[0]?.id_halte ?? 0;
  const selectedKoridorId = sp.id_koridor ? Number(sp.id_koridor) : 0;
  const selectedTanggal = sp.tanggal !== undefined ? sp.tanggal : todayPaluDate();

  const selectedHalte = haltes.find((h) => h.id_halte === selectedHalteId) ?? null;

  const koridorMelintas = selectedHalte
    ? await query<KoridorMelintasRow>(
        `SELECT k.kode_koridor, k.nama_koridor, rh.urutan_halte, k.tarif_rp
         FROM rute_halte rh
         JOIN koridor k ON rh.id_koridor = k.id_koridor
         WHERE rh.id_halte = $1 AND k.status_koridor = 'Aktif'
         ORDER BY k.kode_koridor ASC`,
        [selectedHalteId]
      )
    : [];

  const conds = ["id_halte = $1"];
  const params: unknown[] = [selectedHalteId];

  if (selectedTanggal !== "") {
    params.push(selectedTanggal);
    conds.push(`tanggal_operasi = $${params.length}`);
  }
  if (selectedKoridorId > 0) {
    params.push(selectedKoridorId);
    conds.push(`id_koridor = $${params.length}`);
  }

  const jadwals = await query<PapanRow>(
    `SELECT * FROM v_papan_halte WHERE ${conds.join(" AND ")} ORDER BY waktu_rencana ASC`,
    params
  );

  return (
    <>
      <Topbar session={session} />
      <main className="container">
        <section className="hero-halte">
          <h1>Papan Informasi Jadwal &amp; Kedatangan Bus Trans Palu</h1>
          <p>
            Pantau jadwal rencana, jam kedatangan aktual, dan status ketepatan bus di setiap halte Kota Palu secara langsung.
          </p>
          {koridorMelintas.length > 0 && (
            <div className="corridor-pills">
              {koridorMelintas.map((km) => (
                <span className="corridor-pill" key={km.kode_koridor}>
                  {km.kode_koridor} — {km.nama_koridor} (Urutan Halte #{km.urutan_halte})
                </span>
              ))}
            </div>
          )}
        </section>

        <div className="card">
          <form method="get" action="/" className="filter-bar" style={{ marginBottom: 0 }}>
            <div className="form-group" style={{ flex: 2 }}>
              <label htmlFor="id_halte">Pilih Halte</label>
              <AutoSubmitSelect name="id_halte" id="id_halte" defaultValue={selectedHalteId}>
                {haltes.map((h) => (
                  <option key={h.id_halte} value={h.id_halte}>
                    {h.kode_halte} — {h.nama_halte} ({h.kecamatan})
                  </option>
                ))}
              </AutoSubmitSelect>
            </div>

            <div className="form-group">
              <label htmlFor="id_koridor">Filter Koridor</label>
              <select name="id_koridor" id="id_koridor" defaultValue={String(selectedKoridorId)}>
                <option value="0">Semua Koridor</option>
                {koridors.map((k) => (
                  <option key={k.id_koridor} value={k.id_koridor}>
                    {k.kode_koridor} — {k.nama_koridor}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="tanggal">Tanggal Operasi</label>
              <input type="date" name="tanggal" id="tanggal" defaultValue={selectedTanggal} />
            </div>

            <div className="actions-row">
              <button type="submit" className="btn btn-primary">
                Tampilkan Jadwal
              </button>
              <Link href={`/?id_halte=${selectedHalteId}&tanggal=`} className="btn btn-outline">
                Semua Tanggal
              </Link>
            </div>
          </form>
        </div>

        {selectedHalte && (
          <div className="halte-info-strip">
            <div>
              <strong>Halte:</strong> {selectedHalte.kode_halte} — {selectedHalte.nama_halte}
            </div>
            <div>
              <strong>Alamat:</strong> {selectedHalte.alamat}, Kec. {selectedHalte.kecamatan}
            </div>
            <div>
              <strong>Fasilitas:</strong> {selectedHalte.fasilitas}
            </div>
            <div>
              <strong>Status Halte:</strong>{" "}
              <span className={badgeClass(selectedHalte.status_halte)}>{selectedHalte.status_halte}</span>
            </div>
          </div>
        )}

        <div className="card">
          <h2 className="card-title">
            Jadwal Kedatangan Bus {selectedHalte ? `di ${selectedHalte.nama_halte}` : ""}{" "}
            {selectedTanggal !== "" ? `(${selectedTanggal})` : "(Semua Tanggal)"}
          </h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Koridor &amp; Tujuan</th>
                  <th>Armada Bus</th>
                  <th>Sopir</th>
                  <th>Rencana Tiba</th>
                  <th>Aktual Tiba</th>
                  <th>Selisih</th>
                  <th>Status Ketepatan</th>
                  <th>Catatan</th>
                </tr>
              </thead>
              <tbody>
                {jadwals.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center muted" style={{ padding: 24 }}>
                      Tidak ada jadwal kedatangan bus pada filter tanggal/koridor ini. Coba klik &quot;Semua Tanggal&quot; untuk melihat riwayat.
                    </td>
                  </tr>
                ) : (
                  jadwals.map((row) => (
                    <tr key={row.id_log}>
                      <td>
                        <strong>{row.kode_koridor}</strong> — {row.nama_koridor}
                        <br />
                        <span className="muted">
                          Arah: {row.titik_akhir} (Halte #{row.urutan_halte ?? "-"})
                        </span>
                      </td>
                      <td>
                        <span className="mono">
                          <strong>{row.kode_lambung}</strong>
                        </span>
                        <br />
                        <span className="muted">{row.no_polisi}</span>
                      </td>
                      <td>{row.nama_sopir}</td>
                      <td className="mono">{formatDateTime(row.waktu_rencana)}</td>
                      <td className="mono">
                        {row.waktu_aktual ? formatDateTime(row.waktu_aktual) : <span className="muted">Belum tiba</span>}
                      </td>
                      <td className="mono">{formatSelisih(row.selisih_menit)}</td>
                      <td>
                        <span className={badgeClass(row.status_ketepatan)}>{row.status_ketepatan}</span>
                      </td>
                      <td>{row.catatan || <span className="muted">-</span>}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </>
  );
}

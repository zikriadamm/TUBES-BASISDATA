import Link from "next/link";
import { query } from "@/lib/db";
import { getAdminSession } from "@/lib/auth";
import { badgeClass, formatDateTime, formatSelisih, todayPaluDate } from "@/lib/format";
import { Topbar } from "@/components/Topbar";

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

  const [halteCnt] = await query<{ c: number }>(
    "SELECT COUNT(*)::INT AS c FROM halte WHERE status_halte = 'Aktif'"
  );
  const [koridorCnt] = await query<{ c: number }>(
    "SELECT COUNT(*)::INT AS c FROM koridor WHERE status_koridor = 'Aktif'"
  );
  const [busCnt] = await query<{ c: number }>(
    "SELECT COUNT(*)::INT AS c FROM armada_bus WHERE status_bus = 'Aktif'"
  );
  const [jadwalCnt] = await query<{ c: number }>(
    "SELECT COUNT(*)::INT AS c FROM jadwal_perjalanan WHERE tanggal_operasi = CURRENT_DATE"
  );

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

      <section className="hero-section">
        <div className="hero-inner">
          <div>
            <span className="hero-kicker">Papan Informasi Halte Publik</span>
            <h1 className="hero-title">Naik Bus Trans Palu Jadi Lebih Mudah</h1>
            <p className="hero-desc">
              Pilih titik halte untuk memantau jadwal rencana, waktu kedatangan aktual, koridor yang melintas, serta status ketepatan waktu bus secara terstruktur.
            </p>

            <form method="get" action="/#jadwal-halte" className="hero-search">
              <select
                name="id_halte"
                aria-label="Pilih Halte Trans Palu"
                defaultValue={String(selectedHalteId)}
              >
                {haltes.map((h) => (
                  <option key={h.id_halte} value={h.id_halte}>
                    {h.kode_halte} — {h.nama_halte} ({h.kecamatan})
                  </option>
                ))}
              </select>
              <button type="submit" className="btn-search">
                Tampilkan Jadwal
              </button>
            </form>

            {koridorMelintas.length > 0 && (
              <div className="hero-corridors">
                {koridorMelintas.map((km) => (
                  <span className="corridor-chip" key={km.kode_koridor}>
                    {km.kode_koridor} &middot; Urutan Halte #{km.urutan_halte}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="hero-media">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/hero-halte.jpg"
              alt="Halte bus modern Trans Palu dengan armada bus tiba"
            />
          </div>
        </div>
      </section>

      <section className="stats-strip" aria-label="Ringkasan Layanan Trans Palu">
        <div className="stats-strip-inner">
          <div className="strip-item">
            <span className="strip-icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
            </span>
            <div>
              <div className="strip-value">{halteCnt?.c ?? 0} Halte Aktif</div>
              <div className="strip-label">Tersebar di seluruh Kota Palu</div>
            </div>
          </div>

          <div className="strip-item">
            <span className="strip-icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="6" cy="19" r="3" />
                <path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15" />
                <circle cx="18" cy="5" r="3" />
              </svg>
            </span>
            <div>
              <div className="strip-value">{koridorCnt?.c ?? 0} Koridor Rute</div>
              <div className="strip-label">Pemetaan urutan halte (M:N)</div>
            </div>
          </div>

          <div className="strip-item">
            <span className="strip-icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 6v6" />
                <path d="M16 6v6" />
                <path d="M4 12h16" />
                <path d="M6 18h12a2 2 0 0 0 2-2V7a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v9a2 2 0 0 0 2 2Z" />
              </svg>
            </span>
            <div>
              <div className="strip-value">{busCnt?.c ?? 0} Armada Siap</div>
              <div className="strip-label">Unit bus berstatus aktif</div>
            </div>
          </div>

          <div className="strip-item">
            <span className="strip-icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
            </span>
            <div>
              <div className="strip-value">{jadwalCnt?.c ?? 0} Jadwal Hari Ini</div>
              <div className="strip-label">Toleransi tepat waktu &le; 5 menit</div>
            </div>
          </div>
        </div>
      </section>

      <main className="container" id="jadwal-halte">
        <div className="section-header">
          <div>
            <h2 className="section-title">
              Jadwal Kedatangan {selectedHalte ? `— ${selectedHalte.nama_halte}` : ""}
            </h2>
            <p className="section-subtitle">
              Data langsung dari view <span className="mono">v_papan_halte</span> untuk tanggal{" "}
              {selectedTanggal !== "" ? selectedTanggal : "seluruh riwayat"}.
            </p>
          </div>
        </div>

        <form method="get" action="/#jadwal-halte" className="filter-bar">
          <input type="hidden" name="id_halte" value={selectedHalteId} />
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
              Terapkan Filter
            </button>
            <Link href={`/?id_halte=${selectedHalteId}&tanggal=#jadwal-halte`} className="btn btn-outline">
              Semua Tanggal
            </Link>
          </div>
        </form>

        {selectedHalte && (
          <div className="halte-info-strip">
            <div>
              <div className="info-meta-label">Kode &amp; Nama Halte</div>
              <div className="info-meta-val">
                <span className="mono">{selectedHalte.kode_halte}</span> — {selectedHalte.nama_halte}
              </div>
            </div>
            <div>
              <div className="info-meta-label">Alamat Lokasi</div>
              <div className="info-meta-val">
                {selectedHalte.alamat}, Kec. {selectedHalte.kecamatan}
              </div>
            </div>
            <div>
              <div className="info-meta-label">Fasilitas Halte</div>
              <div className="info-meta-val">{selectedHalte.fasilitas}</div>
            </div>
            <div>
              <div className="info-meta-label">Status Operasional</div>
              <div className="info-meta-val">
                <span className={badgeClass(selectedHalte.status_halte)}>{selectedHalte.status_halte}</span>
              </div>
            </div>
          </div>
        )}

        <div className="panel-border">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Koridor &amp; Arah Tujuan</th>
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
                    <td colSpan={8} className="text-center muted" style={{ padding: 32 }}>
                      Tidak ada jadwal kedatangan bus pada filter tanggal/koridor ini. Klik &quot;Semua Tanggal&quot; untuk melihat seluruh riwayat.
                    </td>
                  </tr>
                ) : (
                  jadwals.map((row) => (
                    <tr key={row.id_log}>
                      <td>
                        <span className="koridor-tag">{row.kode_koridor}</span>
                        <strong>{row.nama_koridor}</strong>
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

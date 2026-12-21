import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { formatDateInput, formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

function csvCell(val: unknown): string {
  const s = val === null || val === undefined ? "-" : String(val);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const sp = req.nextUrl.searchParams;
  const tglMulai = sp.get("tgl_mulai") ?? "";
  const tglSelesai = sp.get("tgl_selesai") ?? "";
  const idKoridor = Number(sp.get("id_koridor") ?? 0);

  const conds: string[] = ["1=1"];
  const params: unknown[] = [];

  if (tglMulai) {
    params.push(tglMulai);
    conds.push(`tanggal_operasi >= $${params.length}`);
  }
  if (tglSelesai) {
    params.push(tglSelesai);
    conds.push(`tanggal_operasi <= $${params.length}`);
  }
  if (idKoridor > 0) {
    params.push(idKoridor);
    conds.push(`id_koridor = $${params.length}`);
  }

  const rows = await query<{
    id_log: number;
    id_jadwal: number;
    tanggal_operasi: string;
    kode_koridor: string;
    nama_koridor: string;
    urutan_halte: number | null;
    kode_halte: string;
    nama_halte: string;
    kode_lambung: string;
    no_polisi: string;
    nama_sopir: string;
    waktu_rencana: string;
    waktu_aktual: string | null;
    selisih_menit: number | null;
    status_ketepatan: string;
    catatan: string | null;
  }>(
    `SELECT * FROM v_papan_halte WHERE ${conds.join(" AND ")} ORDER BY tanggal_operasi DESC, id_jadwal ASC, urutan_halte ASC`,
    params
  );

  const header = [
    "ID Log",
    "ID Jadwal",
    "Tanggal Operasi",
    "Kode Koridor",
    "Nama Koridor",
    "Urutan Halte",
    "Kode Halte",
    "Nama Halte",
    "Armada Bus",
    "Sopir",
    "Waktu Rencana",
    "Waktu Aktual",
    "Selisih Menit",
    "Status Ketepatan",
    "Catatan",
  ];

  const lines = [
    header.map(csvCell).join(","),
    ...rows.map((r) =>
      [
        r.id_log,
        r.id_jadwal,
        formatDateInput(r.tanggal_operasi),
        r.kode_koridor,
        r.nama_koridor,
        r.urutan_halte ?? "-",
        r.kode_halte,
        r.nama_halte,
        `${r.kode_lambung} (${r.no_polisi})`,
        r.nama_sopir,
        formatDateTime(r.waktu_rencana),
        r.waktu_aktual ? formatDateTime(r.waktu_aktual) : "-",
        r.selisih_menit ?? "-",
        r.status_ketepatan,
        r.catatan ?? "-",
      ]
        .map(csvCell)
        .join(",")
    ),
  ];

  const csvBody = "\uFEFF" + lines.join("\r\n");
  return new NextResponse(csvBody, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="laporan_otp_si_halte_palu.csv"`,
    },
  });
}

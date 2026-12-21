export function badgeClass(status: string): string {
  const map: Record<string, string> = {
    "Tepat Waktu": "badge-success",
    Aktif: "badge-success",
    Selesai: "badge-success",
    "Lebih Awal": "badge-info",
    Berjalan: "badge-info",
    Terjadwal: "badge-neutral",
    Perbaikan: "badge-warning",
    Perawatan: "badge-warning",
    Cuti: "badge-warning",
    Terlambat: "badge-danger",
    Nonaktif: "badge-danger",
    Dibatalkan: "badge-danger",
  };
  return `badge ${map[status] ?? "badge-neutral"}`;
}

export function formatSelisih(menit: number | null | undefined): string {
  if (menit === null || menit === undefined) return "-";
  if (menit === 0) return "0 mnt";
  return `${menit > 0 ? "+" : ""}${menit} mnt`;
}

export function formatRupiah(nominal: number): string {
  return `Rp ${Number(nominal).toLocaleString("id-ID")}`;
}

export function formatDateTime(val: Date | string | null | undefined): string {
  if (!val) return "";
  const s = typeof val === "string" ? val : val.toISOString();
  // Ambil bagian YYYY-MM-DD HH:MM agar tidak bergeser timezone
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  if (!m) return String(val);
  return `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}`;
}

export function formatTimeOnly(val: Date | string | null | undefined): string {
  if (!val) return "-";
  const s = typeof val === "string" ? val : val.toISOString();
  const m = s.match(/(\d{2}):(\d{2})/);
  return m ? `${m[1]}:${m[2]}` : String(val);
}

export function formatDateInput(val: Date | string | null | undefined): string {
  if (!val) return "";
  const s = typeof val === "string" ? val : val.toISOString();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : "";
}

export function formatDateTimeLocal(val: Date | string | null | undefined): string {
  if (!val) return "";
  const s = typeof val === "string" ? val : val.toISOString();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}` : "";
}

export function nowPaluSqlTimestamp(): string {
  // Waktu WITA (UTC+8) dalam format YYYY-MM-DD HH:MM:SS
  const d = new Date(Date.now() + 8 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 19).replace("T", " ");
}

export function todayPaluDate(): string {
  const d = new Date(Date.now() + 8 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { query, friendlyPgError } from "./db";
import {
  clearAdminSessionCookie,
  requireAdmin,
  setAdminSessionCookie,
} from "./auth";
import { nowPaluSqlTimestamp } from "./format";

function buildRedirect(base: string, msg: string, type: "success" | "danger" | "warning" | "info" = "success", extra?: Record<string, string>): never {
  const qs = new URLSearchParams({ ...(extra ?? {}), msg, type });
  redirect(`${base}?${qs.toString()}`);
}

export async function loginAction(formData: FormData): Promise<void> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!username || !password) {
    buildRedirect("/login", "Username dan password wajib diisi.", "danger");
  }

  let rows: { id_admin: number; username: string; password_hash: string; nama_lengkap: string }[] = [];
  try {
    rows = await query(
      "SELECT id_admin, username, password_hash, nama_lengkap FROM admin WHERE username = $1 LIMIT 1",
      [username]
    );
  } catch (err) {
    buildRedirect("/login", friendlyPgError(err), "danger");
  }

  const admin = rows[0];
  const normalizedHash = admin ? admin.password_hash.replace(/^\$2y\$/, "$2b$") : "";
  const ok = admin ? await bcrypt.compare(password, normalizedHash) : false;

  if (!ok) {
    buildRedirect("/login", "Username atau password salah.", "danger");
  }

  await setAdminSessionCookie({
    id: admin.id_admin,
    username: admin.username,
    nama: admin.nama_lengkap,
  });

  redirect("/admin/dashboard");
}

export async function logoutAction(): Promise<void> {
  await clearAdminSessionCookie();
  buildRedirect("/login", "Anda telah keluar dari panel admin.", "info");
}

// ============================================================================
// HALTE
// ============================================================================
export async function saveHalteAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(formData.get("id_halte") ?? 0);
  const kode = String(formData.get("kode_halte") ?? "").trim().toUpperCase();
  const nama = String(formData.get("nama_halte") ?? "").trim();
  const alamat = String(formData.get("alamat") ?? "").trim();
  const kecamatan = String(formData.get("kecamatan") ?? "").trim();
  const fasilitas = String(formData.get("fasilitas") ?? "").trim() || "-";
  const status = String(formData.get("status_halte") ?? "Aktif");

  if (!kode || !nama || !alamat || !kecamatan) {
    buildRedirect("/admin/halte", "Kode, Nama Halte, Alamat, dan Kecamatan wajib diisi.", "danger");
  }

  try {
    if (id > 0) {
      await query(
        "UPDATE halte SET kode_halte=$1, nama_halte=$2, alamat=$3, kecamatan=$4, fasilitas=$5, status_halte=$6::status_halte_enum WHERE id_halte=$7",
        [kode, nama, alamat, kecamatan, fasilitas, status, id]
      );
      revalidatePath("/admin/halte");
      revalidatePath("/");
      buildRedirect("/admin/halte", "Data halte berhasil diperbarui.", "success");
    } else {
      await query(
        "INSERT INTO halte (kode_halte, nama_halte, alamat, kecamatan, fasilitas, status_halte) VALUES ($1,$2,$3,$4,$5,$6::status_halte_enum)",
        [kode, nama, alamat, kecamatan, fasilitas, status]
      );
      revalidatePath("/admin/halte");
      revalidatePath("/");
      buildRedirect("/admin/halte", "Halte baru berhasil ditambahkan.", "success");
    }
  } catch (err) {
    buildRedirect("/admin/halte", friendlyPgError(err), "danger");
  }
}

export async function deleteHalteAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(formData.get("id_halte") ?? 0);
  try {
    await query("DELETE FROM halte WHERE id_halte = $1", [id]);
    revalidatePath("/admin/halte");
    revalidatePath("/");
    buildRedirect("/admin/halte", "Data halte berhasil dihapus.", "success");
  } catch (err) {
    buildRedirect("/admin/halte", friendlyPgError(err), "danger");
  }
}

// ============================================================================
// KORIDOR
// ============================================================================
export async function saveKoridorAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(formData.get("id_koridor") ?? 0);
  const kode = String(formData.get("kode_koridor") ?? "").trim().toUpperCase();
  const nama = String(formData.get("nama_koridor") ?? "").trim();
  const awal = String(formData.get("titik_awal") ?? "").trim();
  const akhir = String(formData.get("titik_akhir") ?? "").trim();
  const tarif = Math.max(0, Number(formData.get("tarif_rp") ?? 5000));
  const status = String(formData.get("status_koridor") ?? "Aktif");

  if (!kode || !nama || !awal || !akhir) {
    buildRedirect("/admin/koridor", "Semua kolom koridor wajib diisi.", "danger");
  }

  try {
    if (id > 0) {
      await query(
        "UPDATE koridor SET kode_koridor=$1, nama_koridor=$2, titik_awal=$3, titik_akhir=$4, tarif_rp=$5, status_koridor=$6::status_aktif_enum WHERE id_koridor=$7",
        [kode, nama, awal, akhir, tarif, status, id]
      );
      revalidatePath("/admin/koridor");
      buildRedirect("/admin/koridor", "Data koridor berhasil diperbarui.", "success");
    } else {
      await query(
        "INSERT INTO koridor (kode_koridor, nama_koridor, titik_awal, titik_akhir, tarif_rp, status_koridor) VALUES ($1,$2,$3,$4,$5,$6::status_aktif_enum)",
        [kode, nama, awal, akhir, tarif, status]
      );
      revalidatePath("/admin/koridor");
      buildRedirect("/admin/koridor", "Koridor baru berhasil ditambahkan.", "success");
    }
  } catch (err) {
    buildRedirect("/admin/koridor", friendlyPgError(err), "danger");
  }
}

export async function deleteKoridorAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(formData.get("id_koridor") ?? 0);
  try {
    await query("DELETE FROM koridor WHERE id_koridor = $1", [id]);
    revalidatePath("/admin/koridor");
    buildRedirect("/admin/koridor", "Koridor berhasil dihapus.", "success");
  } catch (err) {
    buildRedirect("/admin/koridor", friendlyPgError(err), "danger");
  }
}

// ============================================================================
// RUTE HALTE (M:N)
// ============================================================================
export async function addRuteHalteAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const idKoridor = Number(formData.get("id_koridor") ?? 0);
  const idHalte = Number(formData.get("id_halte") ?? 0);
  const urutan = Math.max(1, Number(formData.get("urutan_halte") ?? 1));
  const estimasi = Math.max(0, Number(formData.get("estimasi_menit_dari_awal") ?? 0));

  try {
    await query(
      "INSERT INTO rute_halte (id_koridor, id_halte, urutan_halte, estimasi_menit_dari_awal) VALUES ($1,$2,$3,$4)",
      [idKoridor, idHalte, urutan, estimasi]
    );
    revalidatePath("/admin/rute-halte");
    buildRedirect("/admin/rute-halte", "Halte berhasil ditambahkan ke rute koridor.", "success", {
      id_koridor: String(idKoridor),
    });
  } catch (err) {
    buildRedirect("/admin/rute-halte", friendlyPgError(err), "danger", {
      id_koridor: String(idKoridor),
    });
  }
}

export async function updateRuteHalteAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const idKoridor = Number(formData.get("id_koridor") ?? 0);
  const idRute = Number(formData.get("id_rute_halte") ?? 0);
  const urutan = Math.max(1, Number(formData.get("urutan_halte") ?? 1));
  const estimasi = Math.max(0, Number(formData.get("estimasi_menit_dari_awal") ?? 0));

  try {
    await query(
      "UPDATE rute_halte SET urutan_halte=$1, estimasi_menit_dari_awal=$2 WHERE id_rute_halte=$3",
      [urutan, estimasi, idRute]
    );
    revalidatePath("/admin/rute-halte");
    buildRedirect("/admin/rute-halte", "Urutan dan estimasi waktu rute diperbarui.", "success", {
      id_koridor: String(idKoridor),
    });
  } catch (err) {
    buildRedirect("/admin/rute-halte", friendlyPgError(err), "danger", {
      id_koridor: String(idKoridor),
    });
  }
}

export async function deleteRuteHalteAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const idKoridor = Number(formData.get("id_koridor") ?? 0);
  const idRute = Number(formData.get("id_rute_halte") ?? 0);
  try {
    await query("DELETE FROM rute_halte WHERE id_rute_halte = $1", [idRute]);
    revalidatePath("/admin/rute-halte");
    buildRedirect("/admin/rute-halte", "Titik halte dihapus dari rute koridor.", "success", {
      id_koridor: String(idKoridor),
    });
  } catch (err) {
    buildRedirect("/admin/rute-halte", friendlyPgError(err), "danger", {
      id_koridor: String(idKoridor),
    });
  }
}

// ============================================================================
// ARMADA BUS
// ============================================================================
export async function saveArmadaAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(formData.get("id_bus") ?? 0);
  const nopol = String(formData.get("no_polisi") ?? "").trim().toUpperCase();
  const lambung = String(formData.get("kode_lambung") ?? "").trim().toUpperCase();
  const kapasitas = Math.max(10, Number(formData.get("kapasitas") ?? 30));
  const tahun = Number(formData.get("tahun_operasi") ?? new Date().getFullYear());
  const status = String(formData.get("status_bus") ?? "Aktif");

  if (!nopol || !lambung) {
    buildRedirect("/admin/armada", "No. Polisi dan Kode Lambung wajib diisi.", "danger");
  }

  try {
    if (id > 0) {
      await query(
        "UPDATE armada_bus SET no_polisi=$1, kode_lambung=$2, kapasitas=$3, tahun_operasi=$4, status_bus=$5::status_bus_enum WHERE id_bus=$6",
        [nopol, lambung, kapasitas, tahun, status, id]
      );
      revalidatePath("/admin/armada");
      buildRedirect("/admin/armada", "Data armada bus berhasil diperbarui.", "success");
    } else {
      await query(
        "INSERT INTO armada_bus (no_polisi, kode_lambung, kapasitas, tahun_operasi, status_bus) VALUES ($1,$2,$3,$4,$5::status_bus_enum)",
        [nopol, lambung, kapasitas, tahun, status]
      );
      revalidatePath("/admin/armada");
      buildRedirect("/admin/armada", "Armada bus baru berhasil ditambahkan.", "success");
    }
  } catch (err) {
    buildRedirect("/admin/armada", friendlyPgError(err), "danger");
  }
}

export async function deleteArmadaAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(formData.get("id_bus") ?? 0);
  try {
    await query("DELETE FROM armada_bus WHERE id_bus = $1", [id]);
    revalidatePath("/admin/armada");
    buildRedirect("/admin/armada", "Data armada bus berhasil dihapus.", "success");
  } catch (err) {
    buildRedirect("/admin/armada", friendlyPgError(err), "danger");
  }
}

// ============================================================================
// SOPIR
// ============================================================================
export async function saveSopirAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(formData.get("id_sopir") ?? 0);
  const noSim = String(formData.get("no_sim") ?? "").trim().toUpperCase();
  const nama = String(formData.get("nama_sopir") ?? "").trim();
  const noHp = String(formData.get("no_hp") ?? "").trim();
  const status = String(formData.get("status_sopir") ?? "Aktif");

  if (!noSim || !nama || !noHp) {
    buildRedirect("/admin/sopir", "No. SIM, Nama Sopir, dan No. HP wajib diisi.", "danger");
  }

  try {
    if (id > 0) {
      await query(
        "UPDATE sopir SET no_sim=$1, nama_sopir=$2, no_hp=$3, status_sopir=$4::status_sopir_enum WHERE id_sopir=$5",
        [noSim, nama, noHp, status, id]
      );
      revalidatePath("/admin/sopir");
      buildRedirect("/admin/sopir", "Data sopir berhasil diperbarui.", "success");
    } else {
      await query(
        "INSERT INTO sopir (no_sim, nama_sopir, no_hp, status_sopir) VALUES ($1,$2,$3,$4::status_sopir_enum)",
        [noSim, nama, noHp, status]
      );
      revalidatePath("/admin/sopir");
      buildRedirect("/admin/sopir", "Data sopir baru berhasil ditambahkan.", "success");
    }
  } catch (err) {
    buildRedirect("/admin/sopir", friendlyPgError(err), "danger");
  }
}

export async function deleteSopirAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(formData.get("id_sopir") ?? 0);
  try {
    await query("DELETE FROM sopir WHERE id_sopir = $1", [id]);
    revalidatePath("/admin/sopir");
    buildRedirect("/admin/sopir", "Data sopir berhasil dihapus.", "success");
  } catch (err) {
    buildRedirect("/admin/sopir", friendlyPgError(err), "danger");
  }
}

// ============================================================================
// JADWAL PERJALANAN (+ PL/pgSQL sp_generate_log_jadwal)
// ============================================================================
export async function createJadwalAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const idKoridor = Number(formData.get("id_koridor") ?? 0);
  const idBus = Number(formData.get("id_bus") ?? 0);
  const idSopir = Number(formData.get("id_sopir") ?? 0);
  const tanggal = String(formData.get("tanggal_operasi") ?? "");
  const jam = String(formData.get("jam_berangkat") ?? "07:00");
  const status = String(formData.get("status_perjalanan") ?? "Terjadwal");

  try {
    const inserted = await query<{ id_jadwal: number }>(
      `INSERT INTO jadwal_perjalanan (id_koridor, id_bus, id_sopir, tanggal_operasi, jam_berangkat, status_perjalanan)
       VALUES ($1,$2,$3,$4,$5,$6::status_perjalanan_enum)
       RETURNING id_jadwal`,
      [idKoridor, idBus, idSopir, tanggal, jam, status]
    );
    const newId = inserted[0].id_jadwal;

    const spRes = await query<{ jml: number }>(
      "SELECT sp_generate_log_jadwal($1) AS jml",
      [newId]
    );
    const jmlLog = spRes[0]?.jml ?? 0;

    revalidatePath("/admin/jadwal");
    revalidatePath("/admin/log-kedatangan");
    revalidatePath("/");
    buildRedirect(
      "/admin/jadwal",
      `Jadwal perjalanan #${newId} dibuat dan fungsi PL/pgSQL sp_generate_log_jadwal otomatis menghasilkan ${jmlLog} rencana kedatangan halte.`,
      "success"
    );
  } catch (err) {
    buildRedirect("/admin/jadwal", friendlyPgError(err), "danger");
  }
}

export async function updateJadwalStatusAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(formData.get("id_jadwal") ?? 0);
  const status = String(formData.get("status_perjalanan") ?? "Terjadwal");
  try {
    await query(
      "UPDATE jadwal_perjalanan SET status_perjalanan = $1::status_perjalanan_enum WHERE id_jadwal = $2",
      [status, id]
    );
    revalidatePath("/admin/jadwal");
    buildRedirect("/admin/jadwal", "Status perjalanan berhasil diperbarui.", "success");
  } catch (err) {
    buildRedirect("/admin/jadwal", friendlyPgError(err), "danger");
  }
}

export async function deleteJadwalAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(formData.get("id_jadwal") ?? 0);
  try {
    await query("DELETE FROM jadwal_perjalanan WHERE id_jadwal = $1", [id]);
    revalidatePath("/admin/jadwal");
    revalidatePath("/admin/log-kedatangan");
    revalidatePath("/");
    buildRedirect("/admin/jadwal", "Jadwal perjalanan dan log kedatangan turunannya berhasil dihapus.", "success");
  } catch (err) {
    buildRedirect("/admin/jadwal", friendlyPgError(err), "danger");
  }
}

// ============================================================================
// LOG KEDATANGAN (+ PL/pgSQL Trigger trg_log_kedatangan_bu)
// ============================================================================
export async function arriveNowAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const idLog = Number(formData.get("id_log") ?? 0);
  const extra: Record<string, string> = {};
  const rj = String(formData.get("redirect_jadwal") ?? "");
  const rt = String(formData.get("redirect_tanggal") ?? "");
  const rs = String(formData.get("redirect_status") ?? "");
  if (rj) extra.id_jadwal = rj;
  if (rt) extra.tanggal = rt;
  if (rs) extra.status = rs;

  try {
    await query(
      "UPDATE log_kedatangan SET waktu_aktual = $1::timestamp, catatan = COALESCE(NULLIF(catatan, ''), 'Tercatat tiba via tombol cepat') WHERE id_log = $2",
      [nowPaluSqlTimestamp(), idLog]
    );
    revalidatePath("/admin/log-kedatangan");
    revalidatePath("/admin/dashboard");
    revalidatePath("/admin/laporan");
    revalidatePath("/");
    buildRedirect(
      "/admin/log-kedatangan",
      "Kedatangan bus dicatat pada waktu sekarang (WITA). Trigger PL/pgSQL otomatis menghitung selisih menit dan status ketepatan.",
      "success",
      extra
    );
  } catch (err) {
    buildRedirect("/admin/log-kedatangan", friendlyPgError(err), "danger", extra);
  }
}

export async function updateLogManualAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const idLog = Number(formData.get("id_log") ?? 0);
  const waktuRaw = String(formData.get("waktu_aktual") ?? "").trim();
  const waktuSql = waktuRaw
    ? `${waktuRaw.replace("T", " ")}${waktuRaw.length === 16 ? ":00" : ""}`
    : null;
  const catatan = String(formData.get("catatan") ?? "").trim() || null;

  const extra: Record<string, string> = {};
  const rj = String(formData.get("redirect_jadwal") ?? "");
  const rt = String(formData.get("redirect_tanggal") ?? "");
  const rs = String(formData.get("redirect_status") ?? "");
  if (rj) extra.id_jadwal = rj;
  if (rt) extra.tanggal = rt;
  if (rs) extra.status = rs;

  try {
    await query(
      "UPDATE log_kedatangan SET waktu_aktual = $1::timestamp, catatan = $2 WHERE id_log = $3",
      [waktuSql, catatan, idLog]
    );
    revalidatePath("/admin/log-kedatangan");
    revalidatePath("/admin/dashboard");
    revalidatePath("/admin/laporan");
    revalidatePath("/");
    buildRedirect(
      "/admin/log-kedatangan",
      "Log kedatangan diperbarui. Trigger PL/pgSQL otomatis menyinkronkan status ketepatan.",
      "success",
      extra
    );
  } catch (err) {
    buildRedirect("/admin/log-kedatangan", friendlyPgError(err), "danger", extra);
  }
}

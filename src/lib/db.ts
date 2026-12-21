import { Pool } from "pg";

const globalForPg = globalThis as unknown as { pgPool?: Pool };

function createPool(): Pool {
  const connectionString =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    "";

  if (!connectionString) {
    throw new Error(
      "DATABASE_URL belum diatur. Tambahkan environment variable DATABASE_URL di .env.local atau Vercel."
    );
  }

  const isLocal =
    connectionString.includes("localhost") ||
    connectionString.includes("127.0.0.1");

  return new Pool({
    connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });
}

export function getPool(): Pool {
  if (!globalForPg.pgPool) {
    globalForPg.pgPool = createPool();
  }
  return globalForPg.pgPool;
}

export async function query<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  const pool = getPool();
  const result = await pool.query(text, params);
  return result.rows as T[];
}

export function friendlyPgError(err: unknown): string {
  const pgErr = err as { code?: string; message?: string };
  if (pgErr?.code === "23505") {
    return "Data gagal disimpan karena terdapat kode atau nomor unik yang sudah terdaftar.";
  }
  if (pgErr?.code === "23503") {
    return "Data tidak dapat dihapus karena masih digunakan oleh data rute, jadwal, atau log kedatangan.";
  }
  if (pgErr?.code === "23514") {
    return "Nilai yang dimasukkan tidak memenuhi aturan validasi basis data.";
  }
  return `Terjadi kesalahan basis data: ${pgErr?.message ?? "Unknown error"}`;
}

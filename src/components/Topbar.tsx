import Link from "next/link";
import { AdminSession } from "@/lib/auth";
import { logoutAction } from "@/lib/actions";

export function Topbar({ session }: { session: AdminSession | null }) {
  return (
    <header className="topbar">
      <Link className="brand" href="/">
        <span>SI-HALTE Palu</span>
        <span className="brand-badge">Trans Palu</span>
      </Link>
      <nav className="topbar-nav">
        <Link href="/">Papan Halte Publik</Link>
        {session ? (
          <>
            <Link href="/admin/dashboard">Panel Admin</Link>
            <span>
              Halo, <strong>{session.nama || session.username}</strong>
            </span>
            <form action={logoutAction} style={{ display: "inline" }}>
              <button type="submit" className="btn-nav">
                Keluar
              </button>
            </form>
          </>
        ) : (
          <Link className="btn-nav" href="/login">
            Login Admin
          </Link>
        )}
      </nav>
    </header>
  );
}

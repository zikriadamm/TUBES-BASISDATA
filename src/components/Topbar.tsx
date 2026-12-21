import Link from "next/link";
import { AdminSession } from "@/lib/auth";
import { logoutAction } from "@/lib/actions";

export function Topbar({ session }: { session: AdminSession | null }) {
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link className="brand" href="/">
          <span className="brand-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 6v6" />
              <path d="M16 6v6" />
              <path d="M4 12h16" />
              <path d="M6 18h12a2 2 0 0 0 2-2V7a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v9a2 2 0 0 0 2 2Z" />
              <circle cx="8" cy="15" r="0.8" fill="currentColor" />
              <circle cx="16" cy="15" r="0.8" fill="currentColor" />
              <path d="M7 18v2" />
              <path d="M17 18v2" />
            </svg>
          </span>
          <span>SI-HALTE Palu</span>
          <span className="brand-sub">Trans Palu</span>
        </Link>

        <nav className="topbar-nav">
          <Link className="topbar-link" href="/">
            Papan Halte
          </Link>
          {session ? (
            <>
              <Link className="topbar-link" href="/admin/dashboard">
                Dashboard
              </Link>
              <Link className="topbar-link" href="/admin/jadwal">
                Jadwal
              </Link>
              <Link className="topbar-link" href="/admin/laporan">
                Laporan OTP
              </Link>
              <span className="topbar-user">{session.nama || session.username}</span>
              <form action={logoutAction} style={{ display: "inline" }}>
                <button type="submit" className="btn-nav-outline">
                  Keluar
                </button>
              </form>
            </>
          ) : (
            <Link className="btn-nav" href="/login">
              Masuk Admin
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

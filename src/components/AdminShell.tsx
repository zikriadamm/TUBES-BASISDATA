import Link from "next/link";
import { AdminSession } from "@/lib/auth";
import { Topbar } from "./Topbar";

const OPS_LINKS = [
  { href: "/admin/dashboard", label: "Dashboard" },
  { href: "/admin/jadwal", label: "Jadwal Perjalanan" },
  { href: "/admin/log-kedatangan", label: "Log Kedatangan Bus" },
  { href: "/admin/laporan", label: "Laporan OTP" },
];

const MASTER_LINKS = [
  { href: "/admin/halte", label: "Data Halte" },
  { href: "/admin/koridor", label: "Data Koridor" },
  { href: "/admin/rute-halte", label: "Pemetaan Rute-Halte" },
  { href: "/admin/armada", label: "Armada Bus" },
  { href: "/admin/sopir", label: "Data Sopir" },
];

export function AdminShell({
  session,
  activePath,
  flashMsg,
  flashType,
  children,
}: {
  session: AdminSession;
  activePath: string;
  flashMsg?: string;
  flashType?: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <Topbar session={session} />
      <div className="admin-layout">
        <aside className="sidebar no-print">
          <div className="sidebar-section">Operasional</div>
          {OPS_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={activePath === item.href ? "active" : ""}
            >
              {item.label}
            </Link>
          ))}
          <div className="sidebar-section">Data Master</div>
          {MASTER_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={activePath === item.href ? "active" : ""}
            >
              {item.label}
            </Link>
          ))}
        </aside>
        <main className="admin-main">
          {flashMsg && (
            <div className={`alert alert-${flashType || "info"} no-print`}>
              {flashMsg}
            </div>
          )}
          {children}
        </main>
      </div>
    </>
  );
}

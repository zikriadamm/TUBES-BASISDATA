import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SI-HALTE Palu — Monitoring Jadwal & Kedatangan Bus Trans Palu",
  description:
    "Sistem Informasi Monitoring Jadwal dan Kedatangan Bus Halte Trans Palu berbasis Next.js (TypeScript) dan PostgreSQL (PL/pgSQL).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body>
        {children}
        <footer className="footer">
          SI-HALTE Palu &copy; {new Date().getFullYear()} — Sistem Informasi
          Monitoring Jadwal &amp; Kedatangan Bus Halte Trans Palu (Next.js
          TypeScript &amp; PostgreSQL PL/pgSQL)
        </footer>
      </body>
    </html>
  );
}

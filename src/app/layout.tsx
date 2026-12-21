import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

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
    <html lang="id" className={plusJakartaSans.variable}>
      <body>
        {children}
        <footer className="footer">
          <div className="footer-inner">
            <div>
              <strong>SI-HALTE Palu</strong> — Sistem Informasi Monitoring Jadwal &amp; Kedatangan Bus Halte Trans Palu
            </div>
            <div className="footer-meta">
              &copy; {new Date().getFullYear()} Program Studi S1 Teknik Informatika, Universitas Tadulako
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}

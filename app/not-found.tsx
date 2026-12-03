import Link from "next/link";
import { Compass, House, ReceiptText } from "lucide-react";
import BrandLogo from "@/components/ui/brand-logo";

export default function NotFoundPage() {
  return (
    <main
      className="flex min-h-screen min-h-svh min-h-dvh flex-col items-center justify-center p-5 text-center"
      style={{ backgroundColor: "var(--lk-bg)" }}
    >
      <div
        className="w-full max-w-md rounded-2xl border p-7 sm:p-8 shadow-xs"
        style={{
          backgroundColor: "var(--lk-surface)",
          borderColor: "var(--lk-border)",
        }}
      >
        <div className="mx-auto mb-5 flex justify-center">
          <BrandLogo size={48} className="shadow-xs" />
        </div>

        <div
          className="mb-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider"
          style={{ backgroundColor: "var(--lk-amber-bg)", color: "var(--lk-amber)" }}
        >
          <Compass size={12} />
          <span>404 · Halaman Tidak Ditemukan</span>
        </div>

        <h1 className="text-xl sm:text-2xl font-bold tracking-tight" style={{ color: "var(--lk-text)" }}>
          Halaman tidak tersedia
        </h1>
        <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--lk-text-muted)" }}>
          Tautan mungkin sudah berubah atau data transaksi yang kamu cari sudah dihapus.
        </p>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <Link
            href="/"
            className="btn-primary flex-1 justify-center gap-2 rounded-xl py-2.5 text-sm font-medium"
          >
            <House size={15} />
            <span>Ringkasan</span>
          </Link>
          <Link
            href="/transactions"
            className="btn-secondary flex-1 justify-center gap-2 rounded-xl py-2.5 text-sm font-medium"
          >
            <ReceiptText size={15} />
            <span>Lihat transaksi</span>
          </Link>
        </div>
      </div>
    </main>
  );
}

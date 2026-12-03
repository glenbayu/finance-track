"use client";

import Link from "next/link";
import { AlertTriangle, ReceiptText, RefreshCw } from "lucide-react";
import BrandLogo from "@/components/ui/brand-logo";

type ErrorPageProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  const safeMessage =
    process.env.NODE_ENV === "development" && error.message
      ? error.message
      : "Terjadi kendala saat memproses permintaan kamu.";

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
          style={{ backgroundColor: "var(--lk-expense-bg)", color: "var(--lk-expense)" }}
        >
          <AlertTriangle size={12} />
          <span>500 · Gangguan Sistem</span>
        </div>

        <h1 className="text-xl sm:text-2xl font-bold tracking-tight" style={{ color: "var(--lk-text)" }}>
          Terjadi kesalahan
        </h1>
        <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--lk-text-muted)" }}>
          Aksi kamu belum dapat diselesaikan. Coba muat ulang halaman atau kembali ke daftar transaksi.
        </p>

        <div
          role="alert"
          className="mt-5 rounded-xl border px-4 py-3 text-left text-xs leading-relaxed"
          style={{
            borderColor: "var(--lk-border)",
            backgroundColor: "var(--lk-surface-raised)",
            color: "var(--lk-text-muted)",
          }}
        >
          {safeMessage}
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            className="btn-primary flex-1 justify-center gap-2 rounded-xl py-2.5 text-sm font-medium"
            onClick={reset}
          >
            <RefreshCw size={15} />
            <span>Coba lagi</span>
          </button>
          <Link
            href="/transactions"
            className="btn-secondary flex-1 justify-center gap-2 rounded-xl py-2.5 text-sm font-medium"
          >
            <ReceiptText size={15} />
            <span>Transaksi</span>
          </Link>
        </div>
      </div>
    </main>
  );
}

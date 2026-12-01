"use client";

import { useRouter } from "next/navigation";
import { WifiOff, RefreshCw } from "lucide-react";

export default function OfflinePage() {
  const router = useRouter();
  const handleRefresh = () => {
    router.push("/");
    router.refresh();
  };

  return (
    <div className="flex min-h-screen min-h-svh min-h-dvh flex-col items-center justify-center p-4 text-center">
      <div className="section-card max-w-sm flex flex-col items-center p-6 sm:p-8">
        <div className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-full" style={{ backgroundColor: "var(--lk-surface-raised)", color: "var(--lk-text-muted)" }}>
          <WifiOff size={24} />
        </div>

        <h1 className="text-2xl font-medium" style={{ color: "var(--lk-text)" }}>
          Koneksi terputus
        </h1>

        <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--lk-text-muted)" }}>
          Perangkat kamu sedang offline. Periksa kembali koneksi internet agar data keuangan dapat disinkronkan
        </p>

        <div className="mt-4 soft-inset w-full text-xs font-medium" style={{ color: "var(--lk-text-muted)" }}>
          Halaman ini tersedia tanpa internet. Sambungkan kembali untuk melihat data terbaru dan menyimpan perubahan transaksi.
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          className="btn-primary mt-6 w-full gap-2 px-5"
        >
          <RefreshCw size={16} className="animate-spin-hover" />
          Hubungkan kembali
        </button>
      </div>
    </div>
  );
}

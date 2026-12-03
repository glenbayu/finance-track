"use client";

import { useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, Wifi, WifiOff } from "lucide-react";
import BrandLogo from "@/components/ui/brand-logo";

function subscribeOnlineStatus(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot() {
  return typeof navigator !== "undefined" ? navigator.onLine : false;
}

function getServerOnlineSnapshot() {
  return false;
}

export default function OfflinePage() {
  const router = useRouter();
  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot,
  );

  const handleRefresh = () => {
    router.push("/");
    router.refresh();
  };

  return (
    <main
      className="flex min-h-screen min-h-svh min-h-dvh flex-col items-center justify-center p-5 text-center"
      style={{ backgroundColor: "var(--lk-bg)" }}
    >
      <div
        className="w-full max-w-sm rounded-2xl border p-6 sm:p-8 shadow-xs"
        style={{
          backgroundColor: "var(--lk-surface)",
          borderColor: "var(--lk-border)",
        }}
      >
        <div className="mx-auto mb-5 flex items-center justify-center gap-3">
          <BrandLogo size={48} className="shadow-xs" />
        </div>

        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
          style={
            isOnline
              ? { backgroundColor: "var(--lk-income-bg)", color: "var(--lk-income)" }
              : { backgroundColor: "var(--lk-amber-bg)", color: "var(--lk-amber)" }
          }
        >
          {isOnline ? <Wifi size={13} /> : <WifiOff size={13} />}
          <span>{isOnline ? "Koneksi kembali tersambung" : "Perangkat sedang offline"}</span>
        </div>

        <h1 className="text-xl sm:text-2xl font-bold tracking-tight" style={{ color: "var(--lk-text)" }}>
          {isOnline ? "Siap kembali online" : "Koneksi terputus"}
        </h1>

        <p className="mt-2.5 text-sm leading-relaxed" style={{ color: "var(--lk-text-muted)" }}>
          {isOnline
            ? "Jaringan internet sudah aktif kembali. Muat ulang halaman untuk membuka catatan keuanganmu."
            : "Periksa kembali koneksi Wi-Fi atau data seluler agar data transaksi dapat disinkronkan."}
        </p>

        <div
          className="mt-5 rounded-xl border px-4 py-3 text-xs leading-relaxed"
          style={{
            borderColor: "var(--lk-border)",
            backgroundColor: "var(--lk-surface-raised)",
            color: "var(--lk-text-muted)",
          }}
        >
          Halaman darurat ini tersimpan di cache PWA dan selalu tersedia tanpa internet.
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          className="btn-primary mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium"
        >
          <RefreshCw size={16} />
          <span>{isOnline ? "Muat ulang aplikasi" : "Coba hubungkan kembali"}</span>
        </button>
      </div>
    </main>
  );
}

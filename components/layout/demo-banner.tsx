"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Sparkles } from "lucide-react";

export default function DemoBanner() {
  const router = useRouter();
  const [exiting, setExiting] = useState(false);

  async function exitDemo() {
    if (exiting) return;
    setExiting(true);
    try {
      await fetch("/api/session/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-xs"
      style={{
        backgroundColor: "var(--lk-income-bg)",
        borderColor: "var(--lk-border)",
        color: "var(--lk-text)",
      }}
    >
      <div className="flex items-center gap-2">
        <Sparkles size={14} style={{ color: "var(--lk-primary)" }} aria-hidden="true" />
        <span>
          <strong>Mode Demo</strong> — Akun percobaan publik. Jelajahi transaksi, dompet, dan anggaran; ubah profil &amp; fitur AI dibatasi.
        </span>
      </div>
      <button
        type="button"
        onClick={exitDemo}
        disabled={exiting}
        className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium transition-opacity hover:opacity-80"
        style={{
          borderColor: "var(--lk-border)",
          backgroundColor: "var(--lk-surface)",
          color: "var(--lk-text)",
        }}
      >
        <LogOut size={12} aria-hidden="true" />
        <span>{exiting ? "Keluar…" : "Keluar Demo"}</span>
      </button>
    </div>
  );
}

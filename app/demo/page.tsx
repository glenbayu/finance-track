import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck, Wallet, BarChart3, EyeOff } from "lucide-react";
import AuthShell from "@/components/auth/auth-shell";
import DemoEntryButton from "@/components/auth/demo-entry-card";
import { isDemoModeEnabled } from "@/lib/auth/demo";
import { getOptionalUser } from "@/lib/supabase/auth";

export default async function DemoPage() {
  const { user } = await getOptionalUser();
  if (user) {
    redirect("/");
  }

  const demoEnabled = isDemoModeEnabled();

  return (
    <AuthShell
      eyebrow="Mode demo interaktif"
      title="Coba Finance Journal"
      subtitle="Jelajahi pencatatan transaksi, multi-dompet, anggaran, dan laporan bulanan tanpa perlu membuat akun."
    >
      <div className="mb-5 space-y-2.5 rounded-xl border p-4 text-xs" style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface-alt, var(--lk-surface))" }}>
        <div className="flex items-center gap-2.5">
          <Wallet size={15} style={{ color: "var(--lk-primary)" }} aria-hidden="true" />
          <span>Multi-dompet (Tunai, Bank &amp; E-Wallet) dengan alokasi saldo &amp; piutang</span>
        </div>
        <div className="flex items-center gap-2.5">
          <BarChart3 size={15} style={{ color: "var(--lk-primary)" }} aria-hidden="true" />
          <span>Arus kas bulanan, batas anggaran per kategori, dan riwayat rollover</span>
        </div>
        <div className="flex items-center gap-2.5">
          <EyeOff size={15} style={{ color: "var(--lk-primary)" }} aria-hidden="true" />
          <span>Mode privasi samarkan nominal, shortcut Ctrl+K, dan mode gelap</span>
        </div>
        <div className="flex items-center gap-2.5">
          <ShieldCheck size={15} style={{ color: "var(--lk-primary)" }} aria-hidden="true" />
          <span>Akun sandbox terpisah — data pribadi pemilik tidak terekspos</span>
        </div>
      </div>

      {demoEnabled ? (
        <DemoEntryButton label="Mulai Sesi Demo Sekarang" variant="primary" />
      ) : (
        <div
          className="rounded-xl border px-4 py-3 text-sm"
          style={{
            borderColor: "var(--lk-border)",
            backgroundColor: "var(--lk-expense-bg)",
            color: "var(--lk-expense)",
          }}
        >
          Mode demo belum diaktifkan pada server ini. Hubungi pemilik aplikasi atau masuk dengan akun kamu.
        </div>
      )}

      <p className="mt-6 text-center text-sm" style={{ color: "var(--lk-text-muted)" }}>
        Sudah punya akun?{" "}
        <Link
          href="/login"
          className="font-semibold hover:underline underline-offset-4"
          style={{ color: "var(--lk-primary)" }}
        >
          Masuk dengan email
        </Link>
      </p>
    </AuthShell>
  );
}

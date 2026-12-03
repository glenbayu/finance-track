import type { ReactNode } from "react";
import { ArrowDownLeft, ArrowUpRight, CheckCircle2, Shield } from "lucide-react";
import BrandLogo from "@/components/ui/brand-logo";
import ThemeToggleButton from "@/components/ui/theme-toggle-button";

type AuthShellProps = {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
};

export default function AuthShell({ eyebrow, title, subtitle, children }: AuthShellProps) {
  return (
    <div
      className="relative flex min-h-screen min-h-svh min-h-dvh w-full flex-col justify-between overflow-x-clip"
      style={{ backgroundColor: "var(--lk-bg)" }}
    >
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          backgroundImage: "radial-gradient(var(--lk-canvas-dot) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
        aria-hidden="true"
      />

      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 pt-5 sm:px-8 sm:pt-7">
        <div className="flex items-center gap-3 min-w-0">
          <BrandLogo size={36} className="shrink-0 shadow-xs" />
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="truncate text-[16px] font-bold tracking-tight" style={{ color: "var(--lk-text)" }}>
              Finance Journal
            </span>
            <span
              className="hidden sm:inline-block h-1 w-1 shrink-0 rounded-full"
              style={{ backgroundColor: "var(--lk-primary)" }}
              aria-hidden="true"
            />
            <span
              className="hidden sm:inline font-mono text-[11px] font-medium uppercase tracking-[0.1em]"
              style={{ color: "var(--lk-text-faint)" }}
            >
              Personal Ledger
            </span>
          </div>
        </div>

        <ThemeToggleButton variant="switch" />
      </header>

      <main className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-8 px-5 py-8 sm:px-8 lg:grid-cols-12 lg:gap-12">
        <section className="hidden lg:col-span-6 lg:flex lg:flex-col lg:gap-7 select-none">
          <div className="max-w-lg">
            <div
              className="mb-3 inline-flex items-center gap-2 rounded-full border px-3 py-1"
              style={{
                backgroundColor: "var(--lk-surface)",
                borderColor: "var(--lk-border-strong)",
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: "var(--lk-income)" }}
                aria-hidden="true"
              />
              <span
                className="font-mono text-[10.5px] font-semibold uppercase tracking-wider"
                style={{ color: "var(--lk-text-muted)" }}
              >
                Catatan Keuangan Harian
              </span>
            </div>

            <h2
              className="text-[34px] xl:text-[38px] font-bold leading-[1.16] tracking-tight"
              style={{ color: "var(--lk-text)" }}
            >
              Catat keuangan harianmu lebih rapi dan terkendali.
            </h2>
            <p className="mt-3.5 text-[15px] leading-relaxed" style={{ color: "var(--lk-text-muted)" }}>
              Pantau pemasukan, pengeluaran, saldo tiap dompet, dan batas anggaran bulanan dalam satu tempat.
            </p>
          </div>

          <div
            className="max-w-lg rounded-3xl border p-5 sm:p-6 shadow-xs"
            style={{
              background: "var(--lk-auth-showcase-bg)",
              borderColor: "var(--lk-border-strong)",
            }}
          >
            <div
              className="rounded-2xl border p-5 shadow-xs"
              style={{
                backgroundColor: "var(--lk-auth-showcase-card)",
                borderColor: "var(--lk-border)",
              }}
            >
              <div className="flex items-center justify-between gap-2 pb-2.5">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: "var(--lk-primary)" }}
                    aria-hidden="true"
                  />
                  <span
                    className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em]"
                    style={{ color: "var(--lk-text-muted)" }}
                  >
                    Total Saldo Dompet
                  </span>
                </div>
                <span
                  className="font-mono text-[10px] tracking-wider"
                  style={{ color: "var(--lk-text-faint)" }}
                >
                  Bulan ini
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-3 pt-1 pb-4">
                <span
                  className="font-mono text-[26px] font-semibold tracking-tight figure"
                  style={{ color: "var(--lk-text)" }}
                >
                  Rp 18.450.000
                </span>
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold"
                  style={{
                    backgroundColor: "var(--lk-income-bg)",
                    color: "var(--lk-income)",
                  }}
                >
                  <ArrowUpRight size={12} />
                  <span>+12,4% surplus</span>
                </span>
              </div>

              <div
                className="rounded-xl border p-3.5 space-y-2.5"
                style={{
                  backgroundColor: "var(--lk-surface-raised)",
                  borderColor: "var(--lk-border)",
                }}
              >
                <div className="flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 min-w-0" style={{ color: "var(--lk-text)" }}>
                    <ArrowDownLeft size={14} className="shrink-0" style={{ color: "var(--lk-income)" }} />
                    <span className="truncate font-medium">Gaji Bulanan</span>
                  </div>
                  <span className="shrink-0 font-mono text-[13px] font-semibold figure" style={{ color: "var(--lk-income)" }}>
                    +Rp 12.500.000
                  </span>
                </div>

                <div className="h-px w-full" style={{ backgroundColor: "var(--lk-border)" }} />

                <div className="flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 min-w-0" style={{ color: "var(--lk-text)" }}>
                    <ArrowUpRight size={14} className="shrink-0" style={{ color: "var(--lk-expense)" }} />
                    <span className="truncate font-medium">Makan &amp; Transport</span>
                  </div>
                  <span className="shrink-0 font-mono text-[13px] font-semibold figure" style={{ color: "var(--lk-expense)" }}>
                    -Rp 4.280.000
                  </span>
                </div>
              </div>

              <div
                className="mt-4 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider"
                style={{ color: "var(--lk-text-faint)" }}
              >
                <span className="inline-flex items-center gap-1.5" style={{ color: "var(--lk-primary)" }}>
                  <CheckCircle2 size={13} />
                  <span>Anggaran Harian Aman</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Shield size={12} />
                  <span>Privat &amp; Terenkripsi</span>
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className="flex justify-center lg:col-span-6 lg:justify-end">
          <div
            className="w-full max-w-[430px] rounded-3xl border p-6 sm:p-8 shadow-sm"
            style={{
              backgroundColor: "var(--lk-surface)",
              borderColor: "var(--lk-border-strong)",
            }}
          >
            <div className="mb-6">
              <p
                className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em]"
                style={{ color: "var(--lk-primary)" }}
              >
                {eyebrow}
              </p>
              <h1
                className="mt-1.5 text-2xl font-bold tracking-tight"
                style={{ color: "var(--lk-text)" }}
              >
                {title}
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed" style={{ color: "var(--lk-text-muted)" }}>
                {subtitle}
              </p>
            </div>

            {children}
          </div>
        </section>
      </main>

      <footer
        className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 pb-5 pt-2 font-mono text-[11px] sm:px-8 sm:pb-6"
        style={{ color: "var(--lk-text-faint)" }}
      >
        <span>Finance Journal · v0.1.0</span>
        <span>IDR · Asia/Jakarta</span>
      </footer>
    </div>
  );
}

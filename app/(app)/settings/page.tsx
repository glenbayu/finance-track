import Link from "next/link";
import AppShell from "@/components/layout/app-shell";
import PwaInstallCard from "@/components/pwa/pwa-install-card";
import AppearanceCard from "@/components/settings/appearance-card";
import PreferencesCard from "@/components/settings/preferences-card";
import RecalculateRolloverCard from "@/components/settings/recalculate-rollover-card";
import EditProfileModal from "@/components/more/edit-profile-modal";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Repeat,
  Settings,
  ShieldCheck,
  Sparkles,
  Tags,
  Wallet,
} from "lucide-react";
import { requireUser } from "@/lib/supabase/auth";

export default async function SettingsPage() {
  const { user } = await requireUser();
  const email = user?.email || "pengguna@example.com";
  const fullName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    email.split("@")[0];
  const initial = fullName.charAt(0).toUpperCase();
  const joinedDate = user?.created_at
    ? new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(
        new Date(user.created_at),
      )
    : null;

  const quickShortcuts = [
    {
      href: "/settings/templates",
      label: "Quick Add Templates",
      desc: "Atur template transaksi cepat favoritmu",
      icon: Sparkles,
      badgeBg: "bg-purple-500/12 text-purple-600 dark:text-purple-400",
    },
    {
      href: "/recurring",
      label: "Tagihan & Transaksi Rutin",
      desc: "Atur langganan bulanan & pengingat jatuh tempo",
      icon: Repeat,
      badgeBg: "bg-sky-500/12 text-sky-600 dark:text-sky-400",
    },
    {
      href: "/wallets",
      label: "Dompet & Rekening",
      desc: "Kelola dompet, rollover, dan biaya admin",
      icon: Wallet,
      badgeBg: "bg-amber-500/12 text-amber-600 dark:text-amber-400",
    },
    {
      href: "/categories",
      label: "Kategori Transaksi",
      desc: "Sesuaikan label pemasukan dan pengeluaran",
      icon: Tags,
      badgeBg: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
    },
  ];

  return (
    <AppShell
      className="bg-[var(--lk-bg)]"
      activeNav="settings"
      maxWidth="5xl"
      eyebrow="Profil & Preferensi"
      heroIcon={<Settings size={19} strokeWidth={2.2} />}
      title="Profil & Pengaturan"
      description="Kelola profil akun, privasi saldo, mata uang, template cepat, dan sinkronisasi data."
    >
      <div className="space-y-5 pb-6">
        {/* Back link on mobile only (desktop/tablet use sidebar) */}
        <div className="md:hidden">
          <Link
            href="/more"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-[var(--lk-text-muted)] transition-colors hover:bg-[var(--lk-surface-raised)] hover:text-[var(--lk-text)]"
          >
            <ChevronLeft size={16} />
            <span>Kembali ke Akun Saya</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          {/* Left Column: Account Profile & Quick Shortcuts */}
          <div className="space-y-5 lg:col-span-5">
            <section>
              <p
                className="mb-1.5 pl-1 text-[0.68rem] font-bold uppercase tracking-[0.08em]"
                style={{ color: "var(--lk-text-faint)" }}
              >
                Profil Akun
              </p>
              <div
                className="rounded-2xl border p-4 sm:p-5"
                style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)" }}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div
                      className="flex h-12 w-12 shrink-0 select-none items-center justify-center rounded-full text-lg font-extrabold text-white shadow-sm"
                      style={{ background: "linear-gradient(135deg, #0f7652, #10b981)" }}
                    >
                      {initial}
                    </div>
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-bold" style={{ color: "var(--lk-text)" }}>
                        {fullName}
                      </h2>
                      <p className="truncate text-xs" style={{ color: "var(--lk-text-muted)" }}>
                        {email}
                      </p>
                    </div>
                  </div>
                  <EditProfileModal
                    currentName={fullName}
                    email={user.email || ""}
                    emailVerified={Boolean(user.email_confirmed_at)}
                    joinedAt={user.created_at}
                  />
                </div>

                <div
                  className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3.5"
                  style={{ borderColor: "var(--lk-border)" }}
                >
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                    style={{ backgroundColor: "var(--lk-income-bg)", color: "var(--lk-income)" }}
                  >
                    <ShieldCheck size={12} />
                    {user.email_confirmed_at ? "Email Terverifikasi" : "Akun Aktif"}
                  </span>
                  {joinedDate ? (
                    <span
                      className="inline-flex items-center gap-1 text-xs font-medium"
                      style={{ color: "var(--lk-text-muted)" }}
                    >
                      <Calendar size={12} />
                      Bergabung {joinedDate}
                    </span>
                  ) : null}
                </div>
              </div>
            </section>

            <section>
              <p
                className="mb-1.5 pl-1 text-[0.68rem] font-bold uppercase tracking-[0.08em]"
                style={{ color: "var(--lk-text-faint)" }}
              >
                Pintasan Pengelolaan
              </p>
              <div
                className="overflow-hidden rounded-2xl border divide-y"
                style={{
                  borderColor: "var(--lk-border)",
                  backgroundColor: "var(--lk-surface)",
                }}
              >
                {quickShortcuts.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="more-menu-row flex items-center gap-3.5 px-4 py-3.5 transition-colors"
                      style={{ borderColor: "var(--lk-border)" }}
                    >
                      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${item.badgeBg}`}>
                        <Icon size={17} strokeWidth={2.2} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold" style={{ color: "var(--lk-text)" }}>
                          {item.label}
                        </p>
                        <p className="truncate text-xs" style={{ color: "var(--lk-text-muted)" }}>
                          {item.desc}
                        </p>
                      </div>
                      <ChevronRight size={16} className="shrink-0 text-slate-400 dark:text-slate-500" />
                    </Link>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right Column: Preferences & Data Sync */}
          <div className="space-y-5 lg:col-span-7">
            <section>
              <p
                className="mb-1.5 pl-1 text-[0.68rem] font-bold uppercase tracking-[0.08em]"
                style={{ color: "var(--lk-text-faint)" }}
              >
                Privasi
              </p>
              <div
                className="overflow-hidden rounded-2xl border"
                style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)" }}
              >
                <AppearanceCard flat />
              </div>
            </section>

            <section className="relative z-10">
              <p
                className="mb-1.5 pl-1 text-[0.68rem] font-bold uppercase tracking-[0.08em]"
                style={{ color: "var(--lk-text-faint)" }}
              >
                Mata Uang &amp; Konversi
              </p>
              <div
                className="overflow-visible rounded-2xl border"
                style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)" }}
              >
                <PreferencesCard flat />
              </div>
            </section>

            <section>
              <p
                className="mb-1.5 pl-1 text-[0.68rem] font-bold uppercase tracking-[0.08em]"
                style={{ color: "var(--lk-text-faint)" }}
              >
                Data &amp; Sinkronisasi
              </p>
              <div
                className="overflow-hidden rounded-2xl border"
                style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)" }}
              >
                <RecalculateRolloverCard flat />
              </div>
            </section>

            <div className="pt-0.5">
              <PwaInstallCard />
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

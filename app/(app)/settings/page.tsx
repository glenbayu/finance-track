import Link from "next/link";
import AppShell from "@/components/layout/app-shell";
import PageHeaderIcon from "@/components/ui/page-header-icon";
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
  ShieldCheck,
  Zap,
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
      label: "Template tambah cepat",
      desc: "Atur template transaksi cepat favoritmu",
      icon: Zap,
      badgeBg: "bg-[var(--lk-primary-dim)] text-[var(--lk-primary)]",
    },
    {
      href: "/recurring",
      label: "Tagihan dan transaksi rutin",
      desc: "Atur langganan bulanan & pengingat jatuh tempo",
      icon: Repeat,
      badgeBg: "bg-[var(--lk-primary-dim)] text-[var(--lk-primary)]",
    },
    {
      href: "/wallets",
      label: "Dompet dan rekening",
      desc: "Kelola daftar rekening, dompet, dan saldo tertahan",
      icon: Wallet,
      badgeBg: "bg-[var(--lk-primary-dim)] text-[var(--lk-primary)]",
    },
    {
      href: "/categories",
      label: "Kategori transaksi",
      desc: "Sesuaikan label pemasukan dan pengeluaran",
      icon: Tags,
      badgeBg: "bg-[var(--lk-primary-dim)] text-[var(--lk-primary)]",
    },
  ];

  return (
    <AppShell
      className="bg-[var(--lk-bg)]"
      activeNav="settings"
      maxWidth="6xl"
      eyebrow="Profil & Preferensi"
      heroIcon={<PageHeaderIcon variant="settings" />}
      title="Profil dan pengaturan"
      description="Kelola profil akun, privasi saldo, mata uang, template cepat, dan sinkronisasi data."
    >
      <div className="space-y-5 pb-6">
        <div className="md:hidden">
          <Link
            href="/more"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-[var(--lk-text-muted)] transition-colors hover:bg-[var(--lk-surface-raised)] hover:text-[var(--lk-text)]"
          >
            <ChevronLeft size={16} />
            <span>Kembali ke akun saya</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          <div className="space-y-5 lg:col-span-5">
            <section>
              <p
                className="mb-1.5 pl-1 text-xs font-medium"
                style={{ color: "var(--lk-text-faint)" }}
              >
                Profil akun
              </p>
              <div className="lk-hero-balance !p-4 sm:!p-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div
                      className="flex h-12 w-12 shrink-0 select-none items-center justify-center rounded-full border text-lg font-bold text-white"
                      style={{
                        backgroundColor: "var(--lk-hero-pill-bg)",
                        borderColor: "var(--lk-hero-pill-border)",
                      }}
                    >
                      {initial}
                    </div>
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-semibold text-white">
                        {fullName}
                      </h2>
                      <p className="truncate text-xs" style={{ color: "var(--lk-hero-muted)" }}>
                        {email}
                      </p>
                    </div>
                  </div>
                  <EditProfileModal
                    currentName={fullName}
                    email={user.email || ""}
                    emailVerified={Boolean(user.email_confirmed_at)}
                    joinedAt={user.created_at}
                    className="compact-header-control inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/20 bg-white/12 text-xs font-medium text-white hover:bg-white/20 transition-colors shrink-0"
                  />
                </div>

                <div
                  className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/15 pt-3.5"
                >
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                    style={{
                      backgroundColor: "var(--lk-hero-pill-bg)",
                      border: "1px solid var(--lk-hero-pill-border)",
                      color: "var(--lk-hero-accent)",
                    }}
                  >
                    <ShieldCheck size={13} />
                    {user.email_confirmed_at ? "Email terverifikasi" : "Akun aktif"}
                  </span>
                  {joinedDate ? (
                    <span
                      className="inline-flex items-center gap-1 text-xs font-medium"
                      style={{ color: "var(--lk-hero-muted)" }}
                    >
                      <Calendar size={12} />
                      Bergabung {joinedDate}
                    </span>
                  ) : null}
                </div>
              </div>
            </section>

            <section className="hidden md:block">
              <p
                className="mb-1.5 pl-1 text-xs font-medium"
                style={{ color: "var(--lk-text-faint)" }}
              >
                Pintasan pengelolaan
              </p>
              <div
                className="overflow-hidden rounded-xl border divide-y"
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
                      className="more-menu-row flex items-center gap-3 px-4 py-3 transition-colors"
                      style={{ borderColor: "var(--lk-border)" }}
                    >
                      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${item.badgeBg}`}>
                        <Icon size={17}  />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium" style={{ color: "var(--lk-text)" }}>
                          {item.label}
                        </p>
                        <p className="truncate text-xs" style={{ color: "var(--lk-text-muted)" }}>
                          {item.desc}
                        </p>
                      </div>
                      <ChevronRight size={16} className="shrink-0 text-[var(--lk-text-faint)]" />
                    </Link>
                  );
                })}
              </div>
            </section>
          </div>

          <div className="space-y-5 lg:col-span-7">
            <section>
              <p
                className="mb-1.5 pl-1 text-xs font-medium"
                style={{ color: "var(--lk-text-faint)" }}
              >
                Privasi
              </p>
              <div
                className="overflow-hidden rounded-xl border"
                style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)" }}
              >
                <AppearanceCard flat />
              </div>
            </section>

            <section className="relative z-10">
              <p
                className="mb-1.5 pl-1 text-xs font-medium"
                style={{ color: "var(--lk-text-faint)" }}
              >
                Mata uang &amp; konversi
              </p>
              <div
                className="overflow-visible rounded-xl border"
                style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)" }}
              >
                <PreferencesCard flat />
              </div>
            </section>

            <section>
              <p
                className="mb-1.5 pl-1 text-xs font-medium"
                style={{ color: "var(--lk-text-faint)" }}
              >
                Data &amp; sinkronisasi
              </p>
              <div
                className="overflow-hidden rounded-xl border"
                style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)" }}
              >
                <RecalculateRolloverCard flat />
              </div>
            </section>

            <div className="hidden pt-0.5 md:block">
              <PwaInstallCard />
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

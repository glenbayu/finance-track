import Link from "next/link";
import {
  Calendar,
  Repeat,
  ShieldCheck,
  SlidersHorizontal,
  Tags,
  Target,
  Wallet,
  Zap,
} from "lucide-react";
import AppShell from "@/components/layout/app-shell";
import PageHeaderIcon from "@/components/ui/page-header-icon";
import LogoutButton from "@/components/auth/logout-button";
import { requireUser } from "@/lib/supabase/auth";
import EditProfileModal from "@/components/more/edit-profile-modal";
import ThemeRow from "@/components/more/theme-row";
import AppearanceCard from "@/components/settings/appearance-card";
import PreferencesCard from "@/components/settings/preferences-card";
import RecalculateRolloverCard from "@/components/settings/recalculate-rollover-card";
import BrandLogo from "@/components/ui/brand-logo";
import PwaInstallCard from "@/components/pwa/pwa-install-card";

export default async function MorePage() {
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

  const dataManagementTiles = [
    {
      href: "/wallets",
      label: "Dompet",
      desc: "Rekening & saldo",
      icon: Wallet,
      spanFull: false,
    },
    {
      href: "/budgets",
      label: "Anggaran",
      desc: "Batas belanja",
      icon: Target,
      spanFull: false,
    },
    {
      href: "/recurring",
      label: "Tagihan rutin",
      desc: "Jadwal langganan",
      icon: Repeat,
      spanFull: false,
    },
    {
      href: "/categories",
      label: "Kategori",
      desc: "Label pos transaksi",
      icon: Tags,
      spanFull: false,
    },
    {
      href: "/settings/templates",
      label: "Template tambah cepat",
      desc: "Pintasan transaksi harian favoritmu",
      icon: Zap,
      spanFull: true,
    },
  ];

  return (
    <AppShell
      className="bg-[var(--lk-bg)]"
      activeNav="more"
      maxWidth="6xl"
      eyebrow="Ruang pribadi"
      heroIcon={<PageHeaderIcon variant="more" />}
      title="Akun saya"
      description="Kelola profil, pintasan fitur, dan preferensi aplikasi"
    >
      <div className="mx-auto max-w-3xl space-y-5 pb-6">
        <section className="lk-hero-balance !p-4 sm:!p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3.5">
              <div
                className="flex h-11 w-11 shrink-0 select-none items-center justify-center rounded-full border text-base font-bold text-white"
                style={{
                  backgroundColor: "var(--lk-hero-pill-bg)",
                  borderColor: "var(--lk-hero-pill-border)",
                }}
              >
                {initial}
              </div>

              <div className="min-w-0">
                <h2 className="truncate text-[17px] font-semibold tracking-tight text-white">
                  {fullName}
                </h2>
                <p className="mt-0.5 truncate text-xs" style={{ color: "var(--lk-hero-muted)" }}>
                  {email}
                </p>
              </div>
            </div>

            <EditProfileModal
              currentName={fullName}
              email={user.email || ""}
              emailVerified={Boolean(user.email_confirmed_at)}
              joinedAt={user.created_at}
              className="compact-header-control inline-flex min-h-11 sm:min-h-9 items-center gap-1.5 px-3.5 py-2 rounded-full border border-white/20 bg-white/12 text-xs font-medium text-white hover:bg-white/20 transition-colors shrink-0"
            />
          </div>

          <div
            className="mt-3.5 flex flex-wrap items-center gap-2 border-t pt-3"
            style={{ borderColor: "var(--lk-hero-pill-border)" }}
          >
            <span
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
              style={{
                backgroundColor: "var(--lk-hero-pill-bg)",
                borderColor: "var(--lk-hero-pill-border)",
                color: "var(--lk-hero-accent)",
              }}
            >
              <ShieldCheck size={13} />
              Akun aktif &middot; Personal Ledger
            </span>
            {joinedDate && (
              <span
                className="inline-flex items-center gap-1 text-xs font-medium"
                style={{ color: "var(--lk-hero-muted)" }}
              >
                <Calendar size={12} />
                Bergabung {joinedDate}
              </span>
            )}
          </div>
        </section>

        <section>
          <p className="lk-eyebrow mb-2 pl-1">Kelola keuangan</p>
          <div className="grid grid-cols-2 gap-2.5">
            {dataManagementTiles.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`group flex items-center gap-3 rounded-2xl border p-3.5 shadow-xs transition-colors hover:bg-[var(--lk-surface-hover)] ${
                    item.spanFull ? "col-span-2" : ""
                  }`}
                  style={{
                    borderColor: "var(--lk-border)",
                    backgroundColor: "var(--lk-surface)",
                  }}
                >
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                    style={{ backgroundColor: "var(--lk-primary-dim)", color: "var(--lk-primary)" }}
                  >
                    <Icon size={17} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold" style={{ color: "var(--lk-text)" }}>
                      {item.label}
                    </p>
                    <p className="truncate text-[11px]" style={{ color: "var(--lk-text-muted)" }}>
                      {item.desc}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        <section>
          <p className="lk-eyebrow mb-2 pl-1">Tampilan &amp; privasi</p>
          <div
            className="overflow-hidden rounded-2xl border divide-y shadow-xs"
            style={{
              borderColor: "var(--lk-border)",
              backgroundColor: "var(--lk-surface)",
            }}
          >
            <ThemeRow />
            <div style={{ borderColor: "var(--lk-border)" }}>
              <AppearanceCard flat />
            </div>
          </div>
        </section>

        <section>
          <p className="lk-eyebrow mb-2 pl-1">Mata uang &amp; data</p>
          <details
            className="lk-disclosure overflow-hidden rounded-2xl border shadow-xs"
            style={{
              borderColor: "var(--lk-border)",
              backgroundColor: "var(--lk-surface)",
            }}
          >
            <summary
              style={{
                padding: "0.8rem 1rem",
                gap: "0.875rem",
                color: "var(--lk-text)",
              }}
            >
              <div className="flex min-w-0 flex-1 items-center gap-3.5">
                <div
                  style={{
                    width: "2.35rem",
                    height: "2.35rem",
                    borderRadius: "0.55rem",
                    background: "var(--lk-surface-raised)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                    border: "1px solid var(--lk-border)",
                  }}
                >
                  <SlidersHorizontal size={17} style={{ color: "var(--lk-text-muted)" }} />
                </div>
                <div className="min-w-0 flex-1">
                  <p
                    style={{
                      fontSize: "0.875rem",
                      fontWeight: 500,
                      color: "var(--lk-text)",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Mata uang &amp; rollover
                  </p>
                  <p
                    style={{
                      fontSize: "0.72rem",
                      color: "var(--lk-text-muted)",
                      marginTop: "0.05rem",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Konversi tampilan &amp; hitung ulang saldo
                  </p>
                </div>
              </div>
            </summary>
            <div className="divide-y border-t" style={{ borderColor: "var(--lk-border)" }}>
              <PreferencesCard flat />
              <div style={{ borderColor: "var(--lk-border)" }}>
                <RecalculateRolloverCard flat />
              </div>
            </div>
          </details>
        </section>

        <PwaInstallCard dismissible compact className="lg:hidden" />

        <section>
          <div
            className="overflow-hidden rounded-2xl border"
            style={{
              borderColor: "color-mix(in srgb, var(--lk-expense) 20%, var(--lk-border))",
              backgroundColor: "var(--lk-surface)",
            }}
          >
            <LogoutButton className="more-logout-row" />
          </div>
        </section>

        <div className="flex flex-col items-center justify-center pt-1 pb-2">
          <BrandLogo size={24} className="mb-1.5 opacity-85" />
          <p className="text-center text-[11px] font-medium figure" style={{ color: "var(--lk-text-faint)" }}>
            Finance Journal · v0.1.0
          </p>
        </div>
      </div>
    </AppShell>
  );
}

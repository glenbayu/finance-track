import Link from "next/link";
import {
  Repeat,
  Settings,
  Zap,
  Tags,
  Target,
  Wallet,
  ChevronRight,
  ShieldCheck,
  Calendar,
  UserCircle2,
} from "lucide-react";
import AppShell from "@/components/layout/app-shell";
import LogoutButton from "@/components/auth/logout-button";
import { requireUser } from "@/lib/supabase/auth";
import EditProfileModal from "@/components/more/edit-profile-modal";
import ThemeRow from "@/components/more/theme-row";
import BrandLogo from "@/components/ui/brand-logo";

export default async function MorePage() {
  const { user } = await requireUser();
  const email = user?.email || "pengguna@example.com";
  const fullName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    email.split("@")[0];
  const initial = fullName.charAt(0).toUpperCase();

  const joinedDate = user?.created_at
    ? new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(new Date(user.created_at))
    : null;

  const dataManagementGroup = [
    {
      href: "/wallets",
      label: "Dompet dan rekening",
      desc: "Kelola saldo & dompet kamu",
      icon: Wallet,
      iconBg: "var(--lk-surface-raised)",
    },
    {
      href: "/categories",
      label: "Kategori transaksi",
      desc: "Atur label pengeluaran & pemasukan",
      icon: Tags,
      iconBg: "var(--lk-surface-raised)",
    },
    {
      href: "/budgets",
      label: "Anggaran",
      desc: "Pantau & batasi pengeluaran bulanan",
      icon: Target,
      iconBg: "var(--lk-surface-raised)",
    },
    {
      href: "/recurring",
      label: "Tagihan dan transaksi rutin",
      desc: "Jadwal langganan & pengingat jatuh tempo",
      icon: Repeat,
      iconBg: "var(--lk-surface-raised)",
    },
    {
      href: "/settings/templates",
      label: "Template tambah cepat",
      desc: "Template transaksi cepat favoritmu",
      icon: Zap,
      iconBg: "var(--lk-surface-raised)",
    },
  ];

  const preferencesGroup = [
    {
      href: "/settings",
      label: "Pengaturan lanjutan",
      desc: "Preferensi tampilan & data",
      icon: Settings,
      iconBg: "var(--lk-surface-raised)",
    },
  ];

  return (
    <AppShell
      className="bg-[var(--lk-bg)]"
      activeNav="more"
      maxWidth="3xl"
      eyebrow="Ruang pribadi"
      heroIcon={<UserCircle2 size={19} />}
      title="Akun saya"
      description="Kelola profil dan pengaturan aplikasi"
    >
      <div className="space-y-4 pb-6">

        {/* ── Profile Card (Forest Ledger V2 Hero) ── */}
        <section className="lk-hero-balance !p-4 sm:!p-5">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.75rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.875rem", minWidth: 0 }}>
              {/* Avatar */}
              <div
                style={{
                  width: "2.75rem",
                  height: "2.75rem",
                  borderRadius: "50%",
                  background: "rgba(255, 255, 255, 0.16)",
                  border: "1px solid rgba(255, 255, 255, 0.25)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "1rem",
                  fontWeight: 700,
                  color: "#ffffff",
                  userSelect: "none",
                  flexShrink: 0,
                }}
              >
                {initial}
              </div>

              {/* Name & Email */}
              <div style={{ minWidth: 0 }}>
                <h2
                  style={{
                    fontSize: "1.05rem",
                    fontWeight: 600,
                    color: "#ffffff",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    letterSpacing: "-0.01em",
                  }}
                >
                  {fullName}
                </h2>
                <p
                  style={{
                    fontSize: "0.78rem",
                    color: "var(--lk-hero-muted)",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    marginTop: "0.05rem",
                  }}
                >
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

          {/* Badges */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              marginTop: "0.9rem",
              paddingTop: "0.75rem",
              borderTop: "1px solid rgba(255, 255, 255, 0.16)",
              flexWrap: "wrap",
            }}
          >
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.3rem",
                borderRadius: "9999px",
                background: "rgba(142, 248, 190, 0.16)",
                color: "var(--lk-hero-accent)",
                padding: "0.2rem 0.65rem",
                fontSize: "0.72rem",
                fontWeight: 600,
              }}
            >
              <ShieldCheck size={13} />
              Akun aktif &middot; Personal Ledger
            </span>
            {joinedDate && (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.3rem",
                  fontSize: "0.72rem",
                  color: "var(--lk-hero-muted)",
                  fontWeight: 500,
                }}
              >
                <Calendar size={12} />
                Bergabung {joinedDate}
              </span>
            )}
          </div>
        </section>

        {/* ── Data keuangan Group ── */}
        <section>
          <p
            style={{
              marginBottom: "0.45rem",
              paddingLeft: "0.25rem",
              fontSize: "0.72rem",
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              color: "var(--lk-text-faint)",
            }}
          >
            Fitur pengelolaan
          </p>
          <div
            style={{
              borderRadius: "1rem",
              border: "1px solid var(--lk-border)",
              background: "var(--lk-surface)",
              boxShadow: "0 1px 3px rgba(17, 66, 50, 0.04)",
              overflow: "hidden",
            }}
          >
            {dataManagementGroup.map((item, i) => {
              const Icon = item.icon;
              const isLast = i === dataManagementGroup.length - 1;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.875rem",
                    padding: "0.85rem 1rem",
                    borderBottom: isLast ? "none" : "1px solid var(--lk-border)",
                    transition: "background-color 120ms ease",
                    textDecoration: "none",
                    WebkitTapHighlightColor: "transparent",
                  }}
                  className="more-menu-row"
                >
                  {/* Icon */}
                  <div
                    style={{
                      width: "2.4rem",
                      height: "2.4rem",
                      borderRadius: "0.75rem",
                      background: "var(--lk-primary-dim)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <Icon size={17} style={{ color: "var(--lk-primary)" }} />
                  </div>

                  {/* Text */}
                  <div style={{ flex: 1, minWidth: 0 }}>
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
                      {item.label}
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
                      {item.desc}
                    </p>
                  </div>

                  <ChevronRight size={16} style={{ color: "var(--lk-text-faint)", flexShrink: 0 }} />
                </Link>
              );
            })}
          </div>
        </section>

        {/* ── Preferensi Group ── */}
        <section>
          <p
            style={{
              marginBottom: "0.4rem",
              paddingLeft: "0.25rem",
              fontSize: "0.75rem",
              fontWeight: 500,
              color: "var(--lk-text-faint)",
            }}
          >
            Preferensi
          </p>
          <div
            style={{
              borderRadius: "1rem",
              border: "1px solid var(--lk-border)",
              background: "var(--lk-surface)",
              overflow: "hidden",
            }}
          >
            <ThemeRow />
            {preferencesGroup.map((item, i) => {
              const Icon = item.icon;
              const isLast = i === preferencesGroup.length - 1;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.875rem",
                    padding: "0.8rem 1rem",
                    borderTop: "1px solid var(--lk-border)",
                    borderBottom: isLast ? "none" : "1px solid var(--lk-border)",
                    transition: "background-color 120ms ease",
                    textDecoration: "none",
                    WebkitTapHighlightColor: "transparent",
                  }}
                  className="more-menu-row"
                >
                  <div
                    style={{
                      width: "2.35rem",
                      height: "2.35rem",
                      borderRadius: "0.55rem",
                      background: item.iconBg,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      border: "1px solid var(--lk-border)",
                    }}
                  >
                    <Icon size={17} style={{ color: "var(--lk-text-muted)" }} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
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
                      {item.label}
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
                      {item.desc}
                    </p>
                  </div>
                  <ChevronRight size={16} style={{ color: "var(--lk-text-faint)", flexShrink: 0 }} />
                </Link>
              );
            })}
          </div>
        </section>

        {/* ── Logout Section ── */}
        <section>
          <div
            style={{
              borderRadius: "1rem",
              border: "1px solid color-mix(in srgb, var(--lk-expense) 20%, var(--lk-border))",
              background: "var(--lk-surface)",
              overflow: "hidden",
            }}
          >
            <LogoutButton
              className="more-logout-row"
            />
          </div>
        </section>

        {/* ── Footer ── */}
        <div className="flex flex-col items-center justify-center pt-2 pb-2">
          <BrandLogo size={24} className="mb-1.5 opacity-80" />
          <p
            style={{
              textAlign: "center",
              fontSize: "0.7rem",
              color: "var(--lk-text-faint)",
              fontWeight: 500,
            }}
          >
            Finance Journal · v0.1.0
          </p>
        </div>
      </div>
    </AppShell>
  );
}

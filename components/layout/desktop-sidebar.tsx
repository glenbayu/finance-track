import Link from "next/link";
import BrandLogo from "@/components/ui/brand-logo";
import LogoutButton from "@/components/auth/logout-button";
import DesktopSidebarLinks from "@/components/layout/desktop-sidebar-links";
import ThemeToggleButton from "@/components/ui/theme-toggle-button";
import { Suspense } from "react";
import { getOptionalUser } from "@/lib/supabase/auth";

async function getUserInfo() {
  try {
    const { user } = await getOptionalUser();
    return user;
  } catch {
    return null;
  }
}

function UserAvatar({ name, email }: { name: string; email: string }) {
  const initials = name
    ? name.split(" ").map((n: string) => n[0]).slice(0, 2).join("").toUpperCase()
    : email.slice(0, 2).toUpperCase();
  return (
    <div
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white select-none"
      style={{ backgroundColor: "var(--lk-primary)" }}
    >
      {initials}
    </div>
  );
}

async function UserProfileSection() {
  const user = await getUserInfo();
  if (!user) return null;
  const displayName =
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    user.email?.split("@")[0] ||
    "User";
  const email = user.email || "";
  return (
    <Link
      href="/settings"
      title={`${displayName} — Profil & Pengaturan`}
      aria-label={`Profil ${displayName}, buka pengaturan`}
      className="mx-1 mb-1 flex items-center justify-center lg:justify-start rounded-xl p-2 lg:p-3 transition-colors hover:bg-[var(--lk-surface-hover)]"
      style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <UserAvatar name={displayName} email={email} />
        <div className="sidebar-nav-label min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold" style={{ color: "var(--lk-text)" }}>
            {displayName}
          </p>
          <p className="truncate text-[10px]" style={{ color: "var(--lk-text-muted)" }}>
            {email}
          </p>
        </div>
      </div>
    </Link>
  );
}

export default function DesktopSidebar() {
  return (
    <aside className="hidden md:flex md:flex-col app-sidebar glass-panel shadow-sm transition-all duration-300">
      {/* Logo */}
      <div className="px-3 py-4 lg:px-4 lg:pt-5 lg:pb-3.5" style={{ borderBottom: "1px solid var(--lk-border)" }}>
        <Link href="/" className="flex items-center justify-center lg:justify-start gap-2.5" title="Finance Journal">
          <BrandLogo size={32} className="rounded-xl shadow-md shadow-emerald-950/20 shrink-0" />
          <div className="sidebar-nav-label">
            <p style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--lk-text-muted)", lineHeight: 1 }}>
              Finance
            </p>
            <p style={{ fontSize: "13px", fontWeight: 700, color: "var(--lk-text)", lineHeight: 1.2, marginTop: "2px" }}>
              Journal
            </p>
          </div>
        </Link>
      </div>

      {/* Main Nav */}
      <nav aria-label="Navigasi utama" className="px-1.5 py-2.5 lg:px-2.5 flex-1">
        <Suspense fallback={<div className="h-40 animate-pulse bg-slate-200 dark:bg-slate-800 rounded-md m-2" />}>
          <DesktopSidebarLinks section="main" />
        </Suspense>
      </nav>

      {/* Bottom area */}
      <div className="px-1.5 pb-2.5 pt-2 lg:px-2.5 flex flex-col gap-0.5" style={{ borderTop: "1px solid var(--lk-border)" }}>
        <Suspense fallback={<div className="h-10 animate-pulse bg-slate-200 dark:bg-slate-800 rounded-md mx-3" />}>
          <DesktopSidebarLinks section="bottom" />
        </Suspense>
        <ThemeToggleButton className="app-shell-nav-link" showLabel variant="pill" />
        <LogoutButton className="app-shell-nav-link" labelClassName="sidebar-nav-label" />

        {/* User Profile Card */}
        <div className="mt-2" style={{ borderTop: "1px solid var(--lk-border)", paddingTop: "0.5rem" }}>
          <Suspense
            fallback={
              <div className="mx-1 mb-1 flex items-center justify-center lg:justify-start gap-2.5 rounded-xl p-2 lg:p-3" style={{ backgroundColor: "var(--lk-bg)" }}>
                <div className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-slate-200 dark:bg-slate-700" />
                <div className="sidebar-nav-label flex-1 space-y-1.5">
                  <div className="h-3 w-3/4 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
                  <div className="h-2 w-1/2 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
                </div>
              </div>
            }
          >
            <UserProfileSection />
          </Suspense>
        </div>
      </div>
    </aside>
  );
}

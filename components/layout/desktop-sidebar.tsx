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
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-medium select-none"
      style={{ backgroundColor: "var(--lk-primary)", color: "var(--lk-primary-ink)" }}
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
      title={`${displayName} - Profil & pengaturan`}
      aria-label={`Profil ${displayName}, buka pengaturan`}
      className="flex items-center justify-center lg:justify-start rounded-xl lg:border lg:border-[var(--lk-border)] lg:bg-[var(--lk-surface-raised)] p-1.5 lg:px-3 lg:py-2.5 transition-colors hover:bg-[var(--lk-surface-hover)]"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <UserAvatar name={displayName} email={email} />
        <div className="sidebar-nav-label min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium leading-tight" style={{ color: "var(--lk-text)" }}>
            {displayName}
          </p>
          <p className="truncate text-[11px] leading-tight mt-0.5" style={{ color: "var(--lk-text-faint)" }}>
            {email}
          </p>
        </div>
      </div>
    </Link>
  );
}

export default function DesktopSidebar({ recurringDueCount = 0 }: { recurringDueCount?: number }) {
  return (
    <aside className="hidden md:flex md:flex-col app-sidebar glass-panel">
      {/* Matches sticky top bar height (--lk-header-h = 72px). */}
      <div
        className="box-border flex h-[var(--lk-header-h)] items-center justify-center lg:justify-start px-3 lg:px-5"
        style={{ borderBottom: "1px solid var(--lk-border)" }}
      >
        <Link
          href="/"
          className="flex items-center justify-center lg:justify-start gap-3 min-w-0"
          title="Finance Journal"
        >
          <BrandLogo size={34} className="shrink-0 shadow-xs" />
          <div className="sidebar-nav-label min-w-0">
            <span
              className="block truncate whitespace-nowrap leading-tight tracking-tight"
              style={{ fontSize: "15px", fontWeight: 700, color: "var(--lk-text)" }}
            >
              Finance Journal
            </span>
            <span
              className="block truncate whitespace-nowrap text-[11px] font-medium leading-tight mt-0.5"
              style={{ color: "var(--lk-text-faint)" }}
            >
              Personal Ledger
            </span>
          </div>
        </Link>
      </div>

      <nav aria-label="Navigasi utama" className="px-3 py-3 flex-1 overflow-y-auto">
        <Suspense fallback={<div className="h-44 animate-pulse rounded-md m-1" style={{ backgroundColor: "var(--lk-surface-raised)" }} />}>
          <DesktopSidebarLinks section="main" recurringDueCount={recurringDueCount} />
        </Suspense>
      </nav>

      <div className="px-3 pb-3 pt-2 flex flex-col gap-0.5" style={{ borderTop: "1px solid var(--lk-border)" }}>
        <Suspense fallback={<div className="h-10 animate-pulse rounded-md mx-3" style={{ backgroundColor: "var(--lk-surface-raised)" }} />}>
          <DesktopSidebarLinks section="bottom" />
        </Suspense>
        <ThemeToggleButton className="app-shell-nav-link" showLabel variant="pill" />
        <LogoutButton className="app-shell-nav-link" labelClassName="sidebar-nav-label" />

        <div className="mt-2 pt-2" style={{ borderTop: "1px solid var(--lk-border)" }}>
          <Suspense
            fallback={
              <div className="flex h-12 items-center justify-center lg:justify-start gap-2.5 rounded-lg px-2.5">
                <div className="h-8 w-8 shrink-0 animate-pulse rounded-full" style={{ backgroundColor: "var(--lk-surface-raised)" }} />
                <div className="sidebar-nav-label flex-1 space-y-1.5">
                  <div className="h-3 w-3/4 animate-pulse rounded" style={{ backgroundColor: "var(--lk-surface-raised)" }} />
                  <div className="h-2 w-1/2 animate-pulse rounded" style={{ backgroundColor: "var(--lk-surface-raised)" }} />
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

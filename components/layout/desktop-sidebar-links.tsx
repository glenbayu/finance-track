"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  desktopNavBottomItems,
  desktopNavManageItems,
  desktopNavPrimaryItems,
  getActiveNavFromPathname,
  withMonth,
} from "@/components/layout/app-nav";

type DesktopSidebarLinksProps = {
  section: "main" | "bottom";
  recurringDueCount?: number;
};

export default function DesktopSidebarLinks({
  section,
  recurringDueCount = 0,
}: DesktopSidebarLinksProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const month = searchParams.get("month")?.trim() || undefined;
  const activeNav = getActiveNavFromPathname(pathname);
  const highlightedNav = activeNav === "add" ? "transactions" : activeNav;

  const renderLink = (item: (typeof desktopNavPrimaryItems)[number], passMonth: boolean) => {
    const Icon = item.icon;
    const isActive = item.key === highlightedNav;
    const href = passMonth ? withMonth(item.path, month) : item.path;

    return (
      <Link
        key={item.key}
        href={href}
        title={item.label}
        aria-label={item.label}
        aria-current={isActive ? "page" : undefined}
        className={`app-shell-nav-link relative ${isActive ? "is-active" : ""}`}
      >
        <span className="relative inline-flex shrink-0 items-center justify-center">
          <Icon size={16} className="shrink-0" />
          {item.key === "recurring" && recurringDueCount > 0 && (
            <span
              className="md:block lg:hidden absolute -right-1 -top-1 h-2 w-2 rounded-full"
              style={{ backgroundColor: "var(--lk-amber)" }}
              aria-hidden="true"
            />
          )}
        </span>
        <span className="sidebar-nav-label flex-1 truncate">{item.label}</span>
        {item.key === "recurring" && recurringDueCount > 0 ? (
          <span
            className="sidebar-nav-label shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold figure"
            style={{ backgroundColor: "var(--lk-amber-bg)", color: "var(--lk-amber)" }}
            title={`${recurringDueCount} tagihan rutin jatuh tempo`}
          >
            {recurringDueCount > 9 ? "9+" : recurringDueCount}
          </span>
        ) : isActive ? (
          <span
            className="sidebar-nav-label h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: "var(--lk-primary)" }}
            aria-hidden="true"
          />
        ) : null}
      </Link>
    );
  };

  if (section === "bottom") {
    return <>{desktopNavBottomItems.map((item) => renderLink(item, false))}</>;
  }

  return (
    <div className="space-y-4">
      <div>
        <p
          className="sidebar-nav-label px-3 pb-1 text-[10.5px] font-medium uppercase tracking-[0.06em]"
          style={{ color: "var(--lk-text-faint)" }}
        >
          Menu utama
        </p>
        <div>{desktopNavPrimaryItems.map((item) => renderLink(item, true))}</div>
      </div>

      <div>
        <div
          className="hidden md:block lg:hidden mx-auto my-2 h-px w-6"
          style={{ backgroundColor: "var(--lk-border)" }}
          aria-hidden="true"
        />
        <p
          className="sidebar-nav-label px-3 pb-1 text-[10.5px] font-medium uppercase tracking-[0.06em]"
          style={{ color: "var(--lk-text-faint)" }}
        >
          Pengelolaan
        </p>
        <div>{desktopNavManageItems.map((item) => renderLink(item, true))}</div>
      </div>
    </div>
  );
}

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
};

export default function DesktopSidebarLinks({ section }: DesktopSidebarLinksProps) {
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
        className={`app-shell-nav-link ${isActive ? "is-active" : ""}`}
      >
        <Icon size={16} className="shrink-0" />
        <span className="sidebar-nav-label flex-1 truncate">{item.label}</span>
        {isActive ? (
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

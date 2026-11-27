import Link from "next/link";
import type { ReactNode } from "react";
import { mobileDockItems, type AppNavKey, withMonth } from "@/components/layout/app-nav";

type AppShellProps = {
  title: string;
  description: string;
  activeNav: AppNavKey | null;
  month?: string;
  badge?: string;
  eyebrow?: string;
  heroIcon?: ReactNode;
  heroStats?: ReactNode;
  className?: string;
  containerClassName?: string;
  contentClassName?: string;
  titleClassName?: string;
  /** Controls layout of hero. "stacked" places actions below title */
  headerLayout?: "standard" | "stacked";
  /** Optional actions to place directly to the right of the title (useful in stacked layout) */
  titleActions?: ReactNode;
  headerActions?: ReactNode;
  headerActionsClassName?: string;
  mobileActions?: ReactNode;
  children: ReactNode;
  layoutStyle?: "default" | "drawer";
  backPath?: string;
  maxWidth?: "full" | "7xl" | "6xl" | "5xl" | "4xl" | "3xl";
};

const maxWidthClassMap: Record<NonNullable<AppShellProps["maxWidth"]>, string> = {
  full: "w-full",
  "7xl": "max-w-[1600px] mx-auto w-full",
  "6xl": "max-w-[1440px] mx-auto w-full",
  "5xl": "max-w-5xl mx-auto w-full",
  "4xl": "max-w-4xl mx-auto w-full",
  "3xl": "max-w-3xl mx-auto w-full",
};

export default function AppShell({
  title,
  description,
  activeNav,
  month,
  badge = "Finance Journal",
  eyebrow,
  heroIcon,
  heroStats,
  className = "",
  containerClassName = "",
  contentClassName = "",
  titleClassName = "",
  headerLayout = "standard",
  titleActions,
  headerActions,
  headerActionsClassName = "",
  mobileActions,
  children,
  layoutStyle = "default",
  backPath,
  maxWidth = "7xl",
}: AppShellProps) {
  const containerWidthClass = maxWidthClassMap[maxWidth] || "max-w-7xl mx-auto w-full";
  const MobileNav = (
    <nav className="app-shell-mobile-dock md:hidden" aria-label="Navigasi cepat">
      {mobileDockItems.map((item) => {
        const Icon = item.icon;
        const isActive = activeNav ? item.activeWhen.includes(activeNav) : false;
        return (
          <Link
            key={item.key}
            href={withMonth(item.path, month)}
            aria-current={isActive ? "page" : undefined}
            className={`app-shell-dock-link ${item.primary ? "is-primary" : ""} ${isActive ? "is-active" : ""}`}
          >
            <Icon size={item.primary ? 18 : 16} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  if (layoutStyle === "drawer") {
    return (
      <>
        <Link
          href={backPath || "/"}
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs animate-fade-in md:hidden cursor-default"
          aria-hidden="true"
        />
        <div
          className={`min-w-0 w-full md:animate-fade-in-up ${className} ${containerClassName} max-md:fixed max-md:bottom-0 max-md:left-0 max-md:right-0 max-md:z-50 max-md:rounded-t-[20px] max-md:p-6 max-md:pb-[calc(3rem+env(safe-area-inset-bottom,0px))] max-md:max-h-[85dvh] max-md:overflow-y-auto max-md:animate-slide-up-drawer max-md:border-t max-md:shadow-[0_-4px_24px_rgba(0,0,0,0.1)] dark:max-md:shadow-none`}
          style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }}
        >
          <div className="mx-auto mb-4 h-1 w-12 rounded-full md:hidden" style={{ backgroundColor: "var(--lk-border-strong)" }} />
          <div className={`min-w-0 ${contentClassName}`}>
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between max-md:mb-4">
              <div>
                <h1 className={`text-lg font-bold ${titleClassName}`} style={{ color: "var(--lk-text)" }}>
                  {title}
                </h1>
                {description && (
                  <p className="text-sm mt-0.5" style={{ color: "var(--lk-text-muted)" }}>{description}</p>
                )}
              </div>
              {headerActions && (
                <div className="hidden md:flex md:items-center md:gap-2 md:shrink-0">
                  {headerActions}
                </div>
              )}
            </div>
            <section className="md:mt-4">{children}</section>
          </div>
        </div>
        {MobileNav}
      </>
    );
  }

  return (
    <>
      <div className={`min-w-0 w-full ${className} ${containerClassName}`}>
        <div className={`min-w-0 ${contentClassName}`}>
          {/* Floating Sticky Header Wrapper */}
          <div className="md:sticky md:top-0 md:z-30 bg-[var(--lk-bg)]/95 backdrop-blur-xs px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-1 sm:px-4 sm:pt-[max(1rem,env(safe-area-inset-top))] lg:px-5 lg:pt-4 lg:pb-1.5">
            <div className={containerWidthClass}>
              <header
                className={`app-hero app-hero--${headerLayout}`}
                style={{ position: "relative", top: "auto", zIndex: "auto", margin: 0 }}
              >
                <div className="app-hero__main flex-1 w-full flex items-start justify-between">
                  <div className="flex items-center gap-[0.85rem] min-w-0">
                    {heroIcon ? <div className="app-hero__icon" aria-hidden="true">{heroIcon}</div> : null}
                    <div className="min-w-0">
                      <div className="app-hero__eyebrow">{eyebrow || badge}</div>
                      <h1 className={`app-hero__title ${titleClassName}`}>
                        {title}
                      </h1>
                      {description && <p className="app-hero__description">{description}</p>}
                    </div>
                  </div>

                  {titleActions && (
                    <div className="hidden shrink-0 items-center gap-3 md:flex mt-1">
                      {titleActions}
                    </div>
                  )}
                </div>

                {(heroStats || headerActions) && (
                  <div className={`app-hero__aside ${headerActionsClassName}`}>
                    {heroStats ? <div className="app-hero__stats">{heroStats}</div> : null}
                    {headerActions ? <div className="app-hero__actions">{headerActions}</div> : null}
                  </div>
                )}
              </header>
            </div>
          </div>

          {/* Mobile Actions (filter row on mobile only — tablet/desktop use hero headerActions) */}
          {mobileActions && (
            <div className="px-3 pt-2 sm:px-4 md:hidden">
              <div className={containerWidthClass}>
                {mobileActions}
              </div>
            </div>
          )}

          {/* Page Content */}
          <div className="p-3 pt-2.5 sm:p-5 sm:pt-3.5 lg:px-5 lg:pt-3.5 pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))] md:pb-10 lg:pb-12 overflow-x-clip min-w-0 max-w-full">
            <div className={containerWidthClass}>
              {children}
            </div>
          </div>
        </div>
      </div>

      {MobileNav}
    </>
  );
}

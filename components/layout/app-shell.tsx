import Link from "next/link";
import type { ReactNode } from "react";
import type { AppNavKey } from "@/components/layout/app-nav";
import MobileBottomDock from "@/components/layout/mobile-bottom-dock";

type AppShellProps = {
  title: string;
  description: string;
  mobileEyebrow?: string;
  mobileTitle?: string;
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
  mobileHeaderRight?: ReactNode;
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
  mobileEyebrow,
  mobileTitle,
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
  mobileHeaderRight,
  mobileActions,
  children,
  layoutStyle = "default",
  backPath,
  maxWidth = "6xl",
}: AppShellProps) {
  const containerWidthClass = maxWidthClassMap[maxWidth] || "max-w-7xl mx-auto w-full";

  if (layoutStyle === "drawer") {
    return (
      <>
        <Link
          href={backPath || "/"}
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px] animate-fade-in md:hidden cursor-default"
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
                <h1 className={`text-lg font-medium ${titleClassName}`} style={{ color: "var(--lk-text)" }}>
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
        <MobileBottomDock activeNav={activeNav} month={month} />
      </>
    );
  }

  return (
    <>
      <div className={`min-w-0 w-full ${className} ${containerClassName}`}>
        <div className={`min-w-0 ${contentClassName}`}>
          <div className="app-shell-header-wrap">
            <div className="app-shell-header-bar">
              <div className={containerWidthClass}>
                <header
                  className={`app-hero app-hero--${headerLayout}`}
                >
                  <div className="app-hero__main flex-1 min-w-0 w-full flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      {heroIcon ? (
                        <div className="app-hero__icon" aria-hidden="true">
                          {heroIcon}
                        </div>
                      ) : null}
                      <div className="min-w-0">
                        <div className="app-hero__eyebrow">{eyebrow || badge}</div>
                        {mobileEyebrow ? (
                          <p className="truncate text-[11px] font-medium leading-[14px] text-[var(--lk-text-muted)] md:hidden">
                            {mobileEyebrow}
                          </p>
                        ) : null}
                        <h1 className={`app-hero__title ${titleClassName}`}>
                          {mobileTitle ? (
                            <>
                              <span className="md:hidden">{mobileTitle}</span>
                              <span className="hidden md:inline">{title}</span>
                            </>
                          ) : (
                            title
                          )}
                        </h1>
                        {description ? (
                          <p
                            className={`app-hero__description ${
                              mobileTitle || mobileEyebrow ? "hidden md:block" : ""
                            }`}
                          >
                            {description}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    {titleActions && (
                      <div className="hidden shrink-0 items-center gap-3 md:flex">
                        {titleActions}
                      </div>
                    )}

                    {mobileHeaderRight && (
                      <div className="shrink-0 md:hidden">
                        {mobileHeaderRight}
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
          </div>

          {mobileActions && (
            <div className="px-4 pt-3 md:hidden">
              <div className={containerWidthClass}>
                {mobileActions}
              </div>
            </div>
          )}

          <div className="px-4 pt-3 md:p-6 pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))] md:pb-10 lg:pb-12 overflow-x-clip min-w-0 max-w-full">
            <div className={containerWidthClass}>
              {children}
            </div>
          </div>
        </div>
      </div>

      <MobileBottomDock activeNav={activeNav} month={month} />
    </>
  );
}

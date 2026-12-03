"use client";

import { useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowLeftRight, Camera, Mic, PenLine } from "lucide-react";
import { mobileDockItems, type AppNavKey, withMonth } from "@/components/layout/app-nav";
import styles from "@/components/layout/mobile-bottom-dock.module.css";
import { openQuickAdd, type QuickAddMode } from "@/components/transactions/quick-add-sheet";

type MobileBottomDockProps = {
  activeNav: AppNavKey | null;
  month?: string;
};

const SPEED_DIAL_OPTIONS: Array<{
  mode: QuickAddMode;
  label: string;
  ariaLabel: string;
  icon: typeof Camera;
  accent?: boolean;
  x: number;
  y: number;
}> = [
  {
    mode: "quick",
    label: "Catat",
    ariaLabel: "Catat cepat",
    icon: PenLine,
    x: -100,
    y: -63,
  },
  {
    mode: "scan",
    label: "Scan",
    ariaLabel: "Scan struk",
    icon: Camera,
    accent: true,
    x: -40,
    y: -111,
  },
  {
    mode: "voice",
    label: "Suara",
    ariaLabel: "Suara dan ketik cepat",
    icon: Mic,
    x: 40,
    y: -111,
  },
  {
    mode: "transfer",
    label: "Transfer",
    ariaLabel: "Transfer antar dompet",
    icon: ArrowLeftRight,
    x: 100,
    y: -63,
  },
];

/** Floating mobile dock with an S-wave cradle centered beneath the `+` speed-dial. */
export default function MobileBottomDock({ activeNav, month }: MobileBottomDockProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  const handleSelectMode = (mode: QuickAddMode) => {
    setMenuOpen(false);
    openQuickAdd({ mode });
  };

  return (
    <>
      <div
        className={styles.speedDialBackdrop}
        data-open={menuOpen ? "true" : "false"}
        onClick={() => setMenuOpen(false)}
        aria-hidden="true"
      />

      <div className={styles.dockWrap}>
        <div
          className={styles.speedDialArc}
          data-open={menuOpen ? "true" : "false"}
          role="menu"
          aria-label="Pilih cara catat transaksi"
          aria-hidden={!menuOpen}
        >
          {SPEED_DIAL_OPTIONS.map((opt, index) => {
            const Icon = opt.icon;
            const arcStyle = {
              "--arc-x": `${opt.x}px`,
              "--arc-y": `${opt.y}px`,
              "--delay-in": `${index * 32}ms`,
              "--delay-out": `${index * 26}ms`,
            } as CSSProperties;
            return (
              <button
                key={opt.mode}
                type="button"
                role="menuitem"
                aria-label={opt.ariaLabel}
                tabIndex={menuOpen ? 0 : -1}
                onClick={() => handleSelectMode(opt.mode)}
                className={styles.speedDialArcItem}
                style={arcStyle}
              >
                <span
                  className={`${styles.speedDialCircle} ${
                    opt.accent ? styles.speedDialCircleAccent : ""
                  }`}
                >
                  <Icon size={20} />
                </span>
                <span className={styles.speedDialTag}>{opt.label}</span>
              </button>
            );
          })}
        </div>

        <div className={styles.dockBg} aria-hidden="true">
          <div className={`${styles.wing} ${styles.wingLeft}`} />
          <svg
            width="132"
            height="62"
            viewBox="0 0 132 62"
            fill="none"
            className={styles.waveSvg}
          >
            <path
              d="M 0 0.5 L 12 0.5 C 28 0.5, 32 10, 38 22 C 43.5 33, 53 37.5, 66 37.5 C 79 37.5, 88.5 33, 94 22 C 100 10, 104 0.5, 120 0.5 L 132 0.5 L 132 61.5 L 0 61.5 Z"
              fill="var(--dock-surface)"
            />
            <path
              d="M 0 0.5 L 12 0.5 C 28 0.5, 32 10, 38 22 C 43.5 33, 53 37.5, 66 37.5 C 79 37.5, 88.5 33, 94 22 C 100 10, 104 0.5, 120 0.5 L 132 0.5"
              stroke="var(--dock-border)"
              strokeWidth="1"
              fill="none"
            />
            <path d="M 0 61.5 L 132 61.5" stroke="var(--dock-border)" strokeWidth="1" />
          </svg>
          <div className={`${styles.wing} ${styles.wingRight}`} />
        </div>

        <nav className={styles.dockNav} aria-label="Navigasi cepat">
          {mobileDockItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav ? item.activeWhen.includes(activeNav) : false;
            const linkClassName = [
              styles.dockLink,
              item.primary ? styles.dockLinkPrimary : "",
              !item.primary && isActive ? styles.dockLinkActive : "",
            ]
              .filter(Boolean)
              .join(" ");

            if (item.primary) {
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  aria-label={menuOpen ? "Tutup pilihan catat transaksi" : item.label}
                  title={item.label}
                  className={linkClassName}
                >
                  <span
                    className={`${styles.primaryFab} ${
                      menuOpen ? styles.primaryFabOpen : ""
                    }`}
                  >
                    <Icon size={22} className={styles.primaryFabIcon} />
                  </span>
                  <span className="sr-only">{item.label}</span>
                  {isActive && !menuOpen ? (
                    <span className={styles.activeDot} aria-hidden="true" />
                  ) : null}
                </button>
              );
            }

            return (
              <Link
                key={item.key}
                href={withMonth(item.path, month)}
                onClick={() => setMenuOpen(false)}
                aria-current={isActive ? "page" : undefined}
                title={item.label}
                className={linkClassName}
              >
                <Icon size={20} />
                <span className="sr-only">{item.label}</span>
                {isActive && !menuOpen ? (
                  <span className={styles.activeDot} aria-hidden="true" />
                ) : null}
              </Link>
            );
          })}
        </nav>
      </div>
    </>
  );
}

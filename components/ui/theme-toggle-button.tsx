"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import {
  applyTheme,
  getServerThemeSnapshot,
  getThemeSnapshot,
  subscribeTheme,
  type Theme,
} from "@/lib/theme";

type ThemeToggleButtonProps = {
  className?: string;
  showLabel?: boolean;
  fixed?: boolean;
  variant?: "pill" | "switch" | "segmented";
};

export default function ThemeToggleButton({
  className = "btn-secondary",
  showLabel = true,
  fixed = false,
  variant = "switch",
}: ThemeToggleButtonProps) {
  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerThemeSnapshot);

  const toggleTheme = () => {
    const nextTheme: Theme = theme === "light" ? "dark" : "light";
    applyTheme(nextTheme);
  };

  const isDark = theme === "dark";
  const currentLabel = isDark ? "Gelap" : "Terang";
  const actionLabel = isDark ? "Mode terang" : "Mode gelap";

  if (variant === "switch" || variant === "segmented") {
    return (
      <button
        type="button"
        role="switch"
        aria-checked={isDark}
        onClick={toggleTheme}
        aria-label={`Mode tampilan saat ini: ${currentLabel}. Ketuk untuk beralih ke ${actionLabel}.`}
        title={`Tema: ${currentLabel}`}
        className="compact-header-control relative inline-flex shrink-0 cursor-pointer items-center rounded-full border p-[3px] box-border transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lk-focus)] focus-visible:ring-offset-2"
        style={{
          width: "62px",
          height: "34px",
          borderColor: "var(--lk-border-strong)",
          backgroundColor: "var(--lk-surface-raised)",
          WebkitTapHighlightColor: "transparent",
        }}
      >
        <span
          style={{
            position: "absolute",
            top: "3px",
            left: "3px",
            width: "26px",
            height: "26px",
            borderRadius: "9999px",
            backgroundColor: "var(--lk-primary)",
            boxShadow: "0 1px 3px rgba(17, 66, 50, 0.22)",
            transform: isDark ? "translateX(28px)" : "translateX(0)",
            transition: "transform 240ms cubic-bezier(0.16, 1, 0.3, 1), background-color 200ms ease",
            pointerEvents: "none",
            zIndex: 1,
          }}
          aria-hidden="true"
        />

        <span className="relative z-[2] flex h-full w-full items-center justify-between pointer-events-none">
          <span
            className="flex h-[26px] w-[26px] shrink-0 items-center justify-center transition-colors duration-200"
            style={{ color: !isDark ? "var(--lk-primary-ink)" : "var(--lk-text-faint)" }}
            aria-hidden="true"
          >
            <Sun size={14} />
          </span>
          <span
            className="flex h-[26px] w-[26px] shrink-0 items-center justify-center transition-colors duration-200"
            style={{ color: isDark ? "var(--lk-primary-ink)" : "var(--lk-text-faint)" }}
            aria-hidden="true"
          >
            <Moon size={13} />
          </span>
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`${className} ${fixed ? "fixed right-4 top-4 z-50" : ""}`}
      style={
        fixed
          ? {
              top: "calc(1rem + env(safe-area-inset-top))",
              right: "calc(1rem + env(safe-area-inset-right))",
            }
          : undefined
      }
      aria-label={`Tema saat ini ${currentLabel}. Ketuk untuk beralih ke ${actionLabel}.`}
      title={`Beralih ke ${actionLabel}`}
    >
      {theme === "light" ? <Moon size={16} className="shrink-0" /> : <Sun size={16} className="shrink-0" />}
      {showLabel ? <span className="sidebar-nav-label">{actionLabel}</span> : <span className="sr-only">{actionLabel}</span>}
    </button>
  );
}
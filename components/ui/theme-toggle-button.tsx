"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

type Theme = "light" | "dark";

type ThemeToggleButtonProps = {
  className?: string;
  showLabel?: boolean;
  fixed?: boolean;
  variant?: "pill" | "switch" | "segmented";
};

const THEME_KEY = "theme";
const THEME_EVENT = "finance-theme-change";

function normalizeTheme(value: string | null): Theme {
  return value === "dark" ? "dark" : "light";
}

function subscribeTheme(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(THEME_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(THEME_EVENT, callback);
  };
}

function getThemeSnapshot(): Theme {
  if (typeof window === "undefined") return "light";
  return normalizeTheme(window.localStorage.getItem(THEME_KEY));
}

function getServerThemeSnapshot(): Theme {
  return "light";
}

function syncThemeColorMeta(isDark: boolean) {
  const color = isDark ? "#111412" : "#f6f7f4";
  const metas = document.querySelectorAll('meta[name="theme-color"]');
  if (metas.length > 0) {
    metas.forEach((meta) => meta.setAttribute("content", color));
  } else {
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.content = color;
    document.head.appendChild(meta);
  }
}

function applyTheme(theme: Theme) {
  const isDark = theme === "dark";
  document.documentElement.classList.toggle("dark", isDark);
  document.documentElement.style.colorScheme = isDark ? "dark" : "light";
  syncThemeColorMeta(isDark);
  window.localStorage.setItem(THEME_KEY, theme);
  window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: { theme } }));
}

export default function ThemeToggleButton({
  className = "btn-secondary",
  showLabel = true,
  fixed = false,
  variant = "switch",
}: ThemeToggleButtonProps) {
  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerThemeSnapshot);

  const toggleTheme = () => {
    const nextTheme: Theme = theme === "light" ? "dark" : "light";
    const root = document.documentElement;
    root.classList.add("theme-transition");
    applyTheme(nextTheme);

    window.setTimeout(() => {
      root.classList.remove("theme-transition");
    }, 320);
  };

  const isDark = theme === "dark";
  const currentLabel = isDark ? "Gelap" : "Terang";
  const actionLabel = isDark ? "Mode terang" : "Mode gelap";

  // Dual-icon capsule switch (symmetric geometry)
  if (variant === "switch" || variant === "segmented") {
    return (
      <button
        type="button"
        role="switch"
        aria-checked={isDark}
        onClick={toggleTheme}
        aria-label={`Mode tampilan saat ini: ${currentLabel}. Ketuk untuk beralih ke ${actionLabel}.`}
        title={`Tema: ${currentLabel}`}
        style={{
          position: "relative",
          display: "inline-flex",
          alignItems: "center",
          width: "58px",
          height: "32px",
          borderRadius: "9999px",
          border: "1px solid var(--lk-border-strong)",
          backgroundColor: "var(--lk-surface-raised)",
          boxShadow: "none",
          padding: "3px",
          cursor: "pointer",
          flexShrink: 0,
          WebkitTapHighlightColor: "transparent",
          outline: "none",
          transition: "background-color 240ms ease, border-color 240ms ease",
        }}
      >
        {/* Slot left (Sun), 26x26 */}
        <span
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: "26px",
            height: "26px",
            color: isDark ? "var(--lk-text-muted)" : "transparent",
            transition: "color 180ms ease",
            pointerEvents: "none",
            flexShrink: 0,
          }}
          aria-hidden="true"
        >
          <Sun size={14} />
        </span>

        {/* Slot right (Moon), 26x26 */}
        <span
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: "26px",
            height: "26px",
            color: isDark ? "transparent" : "var(--lk-text-muted)",
            transition: "color 180ms ease",
            pointerEvents: "none",
            flexShrink: 0,
          }}
          aria-hidden="true"
        >
          <Moon size={13} />
        </span>

        {/* Sliding active knob (26x26, slides 26px) */}
        <span
          style={{
            position: "absolute",
            top: "3px",
            left: "3px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: "26px",
            height: "26px",
            borderRadius: "50%",
            backgroundColor: "var(--lk-surface)",
            color: "var(--lk-text)",
            boxShadow: "0 0 0 1px var(--lk-border-strong)",
            transform: isDark ? "translateX(26px)" : "translateX(0)",
            transition: "transform 240ms cubic-bezier(0.16, 1, 0.3, 1), background-color 240ms ease",
            pointerEvents: "none",
          }}
          aria-hidden="true"
        >
          {isDark ? (
            <Moon size={13} />
          ) : (
            <Sun size={14} />
          )}
        </span>
      </button>
    );
  }

  // Default pill button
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
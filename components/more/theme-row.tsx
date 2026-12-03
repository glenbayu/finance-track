"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Sun, Moon } from "lucide-react";
import {
  applyTheme,
  getServerThemeSnapshot,
  getThemeSnapshot,
  subscribeTheme,
} from "@/lib/theme";

const KNOB = 28; // px, semua tombol toggle ukurannya sama

export default function ThemeRow() {
  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerThemeSnapshot);

  const isDark = theme === "dark";
  const isLight = theme !== "dark";

  const knobStyle = (active: boolean): React.CSSProperties => ({
    // Lock dimensions on all sides so global 44px mobile touch rules cannot stretch the knob.
    boxSizing: "border-box",
    width: KNOB,
    height: KNOB,
    minWidth: KNOB,
    minHeight: KNOB,
    maxWidth: KNOB,
    maxHeight: KNOB,
    padding: 0,
    margin: 0,
    border: "none",
    borderRadius: "50%",
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
    cursor: "pointer",
    lineHeight: 0,
    background: active ? "var(--lk-primary, #0f766e)" : "transparent",
    color: active ? "#fff" : "var(--lk-text-faint)",
    transition: "background-color 150ms ease, color 150ms ease",
    WebkitTapHighlightColor: "transparent",
  });

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "0.875rem",
        padding: "0.8rem 1rem", // sama persis dengan row Link di page.tsx
      }}
    >
      <div
        style={{
          width: "2.35rem",
          height: "2.35rem",
          borderRadius: "0.55rem",
          background: "var(--lk-surface-raised)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          border: "1px solid var(--lk-border)",
        }}
      >
        <Monitor size={17} style={{ color: "var(--lk-text-muted)" }} />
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
          Mode Tampilan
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
          Terang atau gelap sesuai selera
        </p>
      </div>

      <div
        role="group"
        aria-label="Mode tampilan"
        onClick={() => applyTheme(isDark ? "light" : "dark")}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 2,
          padding: 3,
          borderRadius: 9999,
          border: "1px solid var(--lk-border)",
          background: "var(--lk-bg)",
          flexShrink: 0,
          cursor: "pointer",
        }}
      >
        <button
          type="button"
          className="theme-knob"
          aria-label="Mode terang"
          aria-pressed={isLight}
          onClick={(e) => {
            e.stopPropagation();
            applyTheme("light");
          }}
          style={knobStyle(isLight)}
        >
          <Sun size={14} />
        </button>
        <button
          type="button"
          className="theme-knob"
          aria-label="Mode gelap"
          aria-pressed={isDark}
          onClick={(e) => {
            e.stopPropagation();
            applyTheme("dark");
          }}
          style={knobStyle(isDark)}
        >
          <Moon size={14} />
        </button>
      </div>
    </div>
  );
}
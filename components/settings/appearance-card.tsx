"use client";

import { Eye, EyeOff } from "lucide-react";
import { useAmountPrivacy } from "@/hooks/use-amount-privacy";

type AppearanceCardProps = {
  flat?: boolean;
};

export default function AppearanceCard({ flat = false }: AppearanceCardProps) {
  const { isHiddenByDefault, toggleHiddenByDefault } = useAmountPrivacy();

  const content = (
    <div
      className={flat ? "" : "overflow-hidden rounded-lg"}
      style={
        !flat
          ? { backgroundColor: "var(--lk-surface)", border: "1px solid var(--lk-border-strong)" }
          : {}
      }
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.875rem",
          padding: "0.8rem 1rem",
        }}
      >
        <div
          style={{
            width: "2.35rem",
            height: "2.35rem",
            borderRadius: "0.55rem",
            background: isHiddenByDefault ? "var(--lk-primary-dim)" : "var(--lk-surface-raised)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            border: "1px solid var(--lk-border)",
          }}
        >
          {isHiddenByDefault ? (
            <EyeOff size={17} style={{ color: "var(--lk-primary)" }} />
          ) : (
            <Eye size={17} style={{ color: "var(--lk-text-muted)" }} />
          )}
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
            Sembunyikan nominal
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
            Samarkan nominal di layar
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={isHiddenByDefault}
          aria-label="Sembunyikan nominal"
          onClick={toggleHiddenByDefault}
          className="compact-header-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lk-focus)] focus-visible:ring-offset-2"
          style={{
            boxSizing: "border-box",
            position: "relative",
            width: 44,
            height: 26,
            minWidth: 44,
            minHeight: 26,
            maxWidth: 44,
            maxHeight: 26,
            padding: 0,
            margin: 0,
            borderRadius: 9999,
            flexShrink: 0,
            cursor: "pointer",
            background: isHiddenByDefault ? "var(--lk-primary)" : "var(--lk-surface-raised)",
            border: isHiddenByDefault
              ? "1px solid var(--lk-primary)"
              : "1px solid var(--lk-border-strong)",
            WebkitTapHighlightColor: "transparent",
            transition: "background-color 180ms ease, border-color 180ms ease",
          }}
        >
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              top: 2,
              left: 2,
              width: 20,
              height: 20,
              borderRadius: "50%",
              background: isHiddenByDefault ? "#ffffff" : "var(--lk-text-muted)",
              boxShadow: "0 1px 2px rgba(0, 0, 0, 0.18)",
              transform: isHiddenByDefault ? "translateX(18px)" : "translateX(0)",
              transition: "transform 180ms ease, background-color 180ms ease",
            }}
          />
        </button>
      </div>
    </div>
  );

  if (flat) return content;

  return (
    <section>
      <h3
        className="mb-2 px-4 text-xs font-medium"
        style={{ color: "var(--lk-text-muted)" }}
      >
        Privasi saldo
      </h3>
      {content}
    </section>
  );
}

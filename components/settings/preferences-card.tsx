"use client";

import { ChevronDown, Coins } from "lucide-react";
import { SUPPORTED_CURRENCIES } from "@/lib/utils/currency";
import { useDisplayCurrency } from "@/hooks/use-display-currency";

type PreferencesCardProps = {
  flat?: boolean;
};

export default function PreferencesCard({ flat = false }: PreferencesCardProps) {
  const {
    currency,
    setCurrency,
    formatFromIDR,
    lastUpdated,
    isRateLoading,
    isFallbackToIDR,
  } = useDisplayCurrency();

  const currencyLabels: Record<(typeof SUPPORTED_CURRENCIES)[number], string> = {
    IDR: "IDR (Rupiah)",
    USD: "USD (US Dollar)",
    JPY: "JPY (Yen Jepang)",
    EUR: "EUR (Euro)",
    SGD: "SGD (Dollar Singapura)",
    AUD: "AUD (Dollar Australia)",
    MYR: "MYR (Ringgit Malaysia)",
  };

  const isForeign = currency !== "IDR";
  const showConversionStrip = isForeign || isRateLoading || isFallbackToIDR;

  const content = (
    <div
      className={flat ? "" : "overflow-hidden rounded-2xl"}
      style={
        !flat
          ? { backgroundColor: "var(--lk-surface)", border: "1px solid var(--lk-border)" }
          : {}
      }
    >
      <div style={{ padding: "0.8rem 1rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.875rem" }}>
          <div
            style={{
              width: "2.35rem",
              height: "2.35rem",
              borderRadius: "0.55rem",
              background: isForeign ? "var(--lk-primary-dim)" : "var(--lk-surface-raised)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              border: "1px solid var(--lk-border)",
            }}
          >
            <Coins
              size={17}
              style={{ color: isForeign ? "var(--lk-primary)" : "var(--lk-text-muted)" }}
            />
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
              Mata uang layar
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
              Format nominal di layar
            </p>
          </div>

          <div className="relative inline-flex shrink-0 items-center">
            <div
              aria-hidden="true"
              className="inline-flex items-center rounded-full text-xs font-semibold pointer-events-none select-none"
              style={{
                height: 30,
                padding: "0 0.625rem 0 0.75rem",
                gap: "0.25rem",
                backgroundColor: isForeign ? "var(--lk-primary-dim)" : "var(--lk-surface-raised)",
                border: isForeign
                  ? "1px solid color-mix(in srgb, var(--lk-primary) 28%, var(--lk-border))"
                  : "1px solid var(--lk-border-strong)",
                color: isForeign ? "var(--lk-primary)" : "var(--lk-text)",
              }}
            >
              <span className="figure">{currency}</span>
              <ChevronDown size={13} style={{ opacity: 0.75 }} />
            </div>

            <select
              name="display_currency"
              aria-label="Mata uang tampilan"
              value={currency}
              onChange={(e) =>
                setCurrency(e.target.value as (typeof SUPPORTED_CURRENCIES)[number])
              }
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              style={{ fontSize: "16px" }}
            >
              {SUPPORTED_CURRENCIES.map((currencyCode) => (
                <option key={currencyCode} value={currencyCode}>
                  {currencyLabels[currencyCode]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {showConversionStrip && (
          <div
            className="mt-2.5 rounded-xl px-3 py-2 text-xs"
            style={{
              backgroundColor: "var(--lk-surface-raised)",
              border: "1px solid var(--lk-border)",
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span style={{ color: "var(--lk-text-muted)" }}>Simulasi Rp 1.000.000</span>
              <span className="figure font-semibold" style={{ color: "var(--lk-primary)" }}>
                {isRateLoading ? "Memuat kurs..." : formatFromIDR(1_000_000)}
              </span>
            </div>

            {(lastUpdated || isFallbackToIDR) && (
              <div
                className="mt-1.5 pt-1.5 space-y-0.5 border-t text-[11px]"
                style={{ borderColor: "var(--lk-border)" }}
              >
                {lastUpdated && (
                  <p style={{ color: "var(--lk-text-muted)" }}>
                    Kurs referensi: {lastUpdated}
                  </p>
                )}
                {isFallbackToIDR && (
                  <p className="font-medium" style={{ color: "var(--lk-expense)" }}>
                    Kurs belum tersedia, kembali ke IDR.
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  if (flat) return content;

  return (
    <section>
      <h3 className="mb-2 px-4 text-xs font-medium" style={{ color: "var(--lk-text-muted)" }}>
        Mata uang
      </h3>
      {content}
    </section>
  );
}

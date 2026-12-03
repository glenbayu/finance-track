"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Lightbulb,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import Dialog from "@/components/ui/dialog";
import type {
  AiFinancialReview,
  AiReviewFindingTone,
  AiReviewStatus,
} from "@/lib/reports/ai-review";

type AiReviewTriggerProps = {
  month: string;
  monthLabel: string;
  hasTransactions: boolean;
  fingerprint: string;
  variant: "desktop" | "mobile";
};

type CachedAiReview = {
  fingerprint: string;
  review: AiFinancialReview;
};

const CACHE_PREFIX = "fj:ai-review:v1:";

function readCachedReview(month: string, fingerprint: string): AiFinancialReview | null {
  try {
    const raw = window.localStorage.getItem(`${CACHE_PREFIX}${month}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedAiReview>;
    if (parsed.fingerprint !== fingerprint || !parsed.review) return null;
    return parsed.review;
  } catch {
    return null;
  }
}

function writeCachedReview(
  month: string,
  fingerprint: string,
  review: AiFinancialReview,
): void {
  try {
    const payload: CachedAiReview = { fingerprint, review };
    window.localStorage.setItem(`${CACHE_PREFIX}${month}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private mode failures.
  }
}

function getStatusStyles(status: AiReviewStatus) {
  if (status === "healthy") {
    return {
      bg: "var(--lk-income-bg)",
      color: "var(--lk-income)",
    };
  }
  if (status === "warning") {
    return {
      bg: "var(--lk-expense-bg)",
      color: "var(--lk-expense)",
    };
  }
  return {
    bg: "var(--lk-amber-bg)",
    color: "var(--lk-amber)",
  };
}

function renderFindingIcon(tone: AiReviewFindingTone) {
  if (tone === "positive") {
    return <CheckCircle2 size={16} className="mt-0.5 shrink-0" style={{ color: "var(--lk-income)" }} />;
  }
  if (tone === "alert") {
    return <AlertTriangle size={16} className="mt-0.5 shrink-0" style={{ color: "var(--lk-expense)" }} />;
  }
  return <Info size={16} className="mt-0.5 shrink-0" style={{ color: "var(--lk-amber)" }} />;
}

export default function AiReviewTrigger({
  month,
  monthLabel,
  hasTransactions,
  fingerprint,
  variant,
}: AiReviewTriggerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [review, setReview] = useState<AiFinancialReview | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isFromCache, setIsFromCache] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  async function runAnalysis(forceRefresh: boolean) {
    if (!hasTransactions) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setError(null);
    if (forceRefresh) {
      setIsFromCache(false);
    }

    try {
      const response = await fetch("/api/reports/ai-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month }),
        signal: controller.signal,
      });

      const payload = (await response.json().catch(() => null)) as
        | {
            review?: AiFinancialReview;
            fingerprint?: string;
            error?: string;
            empty?: boolean;
          }
        | null;

      if (!response.ok) {
        throw new Error(payload?.error || "Gagal memuat analisis keuangan AI.");
      }

      if (payload?.empty) {
        setReview(null);
        return;
      }

      if (!payload?.review) {
        throw new Error("Format hasil analisis AI tidak valid.");
      }

      writeCachedReview(month, payload.fingerprint || fingerprint, payload.review);
      setReview(payload.review);
      setIsFromCache(false);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      setError(err instanceof Error ? err.message : "Gagal memuat analisis keuangan AI.");
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setIsLoading(false);
      }
    }
  }

  function handleOpen() {
    setIsOpen(true);
    if (!hasTransactions) {
      setReview(null);
      setError(null);
      return;
    }

    const cached = readCachedReview(month, fingerprint);
    if (cached) {
      setReview(cached);
      setIsFromCache(true);
      setError(null);
      return;
    }

    setReview(null);
    setIsFromCache(false);
    void runAnalysis(false);
  }

  function handleClose() {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsLoading(false);
    setIsOpen(false);
  }

  return (
    <>
      {variant === "desktop" ? (
        <button
          type="button"
          onClick={handleOpen}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[color:color-mix(in_srgb,var(--lk-primary)_28%,var(--lk-border-strong))] bg-[var(--lk-primary-dim)] px-3.5 text-[13px] font-medium text-[var(--lk-primary)] transition-colors hover:bg-[var(--lk-surface-hover)]"
        >
          <Sparkles size={15} />
          <span>Review AI</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleOpen}
          aria-label="Review Keuangan AI"
          title="Review Keuangan AI"
          className="compact-header-control inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[color:color-mix(in_srgb,var(--lk-primary)_28%,var(--lk-border-strong))] bg-[var(--lk-primary-dim)] text-[var(--lk-primary)] transition-colors hover:bg-[var(--lk-surface-hover)]"
        >
          <Sparkles size={15} />
        </button>
      )}

      <Dialog
        isOpen={isOpen}
        onClose={handleClose}
        title="Review Keuangan AI"
        description={`Ringkasan ${monthLabel}`}
      >
        {!hasTransactions ? (
          <div
            className="rounded-xl border border-dashed p-5 text-center"
            style={{
              borderColor: "var(--lk-border-strong)",
              backgroundColor: "var(--lk-surface-raised)",
            }}
          >
            <p className="text-sm font-medium" style={{ color: "var(--lk-text)" }}>
              Belum ada transaksi di bulan {monthLabel}
            </p>
            <p className="mt-1 text-xs" style={{ color: "var(--lk-text-muted)" }}>
              Catat pemasukan atau pengeluaran terlebih dahulu supaya AI bisa mengevaluasi pola belanjamu.
            </p>
          </div>
        ) : isLoading ? (
          <div className="space-y-3" aria-busy="true" aria-live="polite">
            <div className="flex items-center gap-2 text-xs font-medium" style={{ color: "var(--lk-primary)" }}>
              <Sparkles size={14} className="animate-pulse" />
              <span>Menganalisis laporan bulan {monthLabel}...</span>
            </div>
            <div className="h-20 rounded-xl animate-shimmer" style={{ backgroundColor: "var(--lk-surface-raised)" }} />
            <div className="h-24 rounded-xl animate-shimmer" style={{ backgroundColor: "var(--lk-surface-raised)" }} />
            <div className="h-20 rounded-xl animate-shimmer" style={{ backgroundColor: "var(--lk-surface-raised)" }} />
          </div>
        ) : error ? (
          <div className="space-y-3">
            <div
              role="alert"
              className="rounded-xl border p-4 text-sm"
              style={{
                backgroundColor: "var(--lk-expense-bg)",
                borderColor: "var(--lk-expense)",
                color: "var(--lk-expense)",
              }}
            >
              {error}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={handleClose} className="btn-secondary h-9 rounded-xl px-3.5 text-xs">
                Tutup
              </button>
              <button
                type="button"
                onClick={() => void runAnalysis(true)}
                className="btn-primary h-9 rounded-xl px-4 text-xs font-medium gap-1.5"
              >
                <RefreshCw size={13} />
                <span>Coba lagi</span>
              </button>
            </div>
          </div>
        ) : review ? (
          <div className="space-y-4">
            <div
              className="rounded-2xl border p-4"
              style={{
                backgroundColor: "var(--lk-surface-raised)",
                borderColor: "var(--lk-border)",
              }}
            >
              <span
                className="inline-flex items-center px-2.5 py-0.5 text-xs font-semibold"
                style={{
                  borderRadius: "var(--lk-radius-tag)",
                  backgroundColor: getStatusStyles(review.status).bg,
                  color: getStatusStyles(review.status).color,
                }}
              >
                {review.statusLabel}
              </span>
              <p className="mt-2 text-sm leading-relaxed font-medium" style={{ color: "var(--lk-text)" }}>
                {review.headline}
              </p>
            </div>

            <section className="space-y-2" aria-label="Temuan utama">
              <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--lk-text-faint)" }}>
                Temuan utama
              </h3>
              <div className="space-y-2">
                {review.findings.map((finding, index) => (
                  <div
                    key={`${finding.title}-${index}`}
                    className="flex items-start gap-2.5 rounded-xl border p-3"
                    style={{
                      backgroundColor: "var(--lk-surface)",
                      borderColor: "var(--lk-border)",
                    }}
                  >
                    {renderFindingIcon(finding.tone)}
                    <div className="min-w-0">
                      <p className="text-sm font-medium" style={{ color: "var(--lk-text)" }}>
                        {finding.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed" style={{ color: "var(--lk-text-muted)" }}>
                        {finding.detail}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {review.tips.length > 0 ? (
              <section className="space-y-2" aria-label="Saran bulan depan">
                <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--lk-text-faint)" }}>
                  Saran bulan depan
                </h3>
                <div className="space-y-2">
                  {review.tips.map((tip, index) => (
                    <div
                      key={`${tip.action}-${index}`}
                      className="rounded-xl border p-3"
                      style={{
                        backgroundColor: "var(--lk-surface-raised)",
                        borderColor: "var(--lk-border)",
                      }}
                    >
                      <div className="flex items-start gap-2">
                        <Lightbulb size={15} className="mt-0.5 shrink-0" style={{ color: "var(--lk-primary)" }} />
                        <div className="min-w-0 space-y-1.5">
                          <p className="text-xs sm:text-sm leading-relaxed" style={{ color: "var(--lk-text)" }}>
                            {tip.action}
                          </p>
                          {tip.impact ? (
                            <span
                              className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium"
                              style={{
                                borderRadius: "var(--lk-radius-tag)",
                                backgroundColor: "var(--lk-primary-dim)",
                                color: "var(--lk-primary)",
                              }}
                            >
                              {tip.impact}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            <div
              className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"
              style={{ borderColor: "var(--lk-border)" }}
            >
              <span className="text-xs" style={{ color: "var(--lk-text-faint)" }}>
                {isFromCache ? "Tersimpan di perangkat ini" : "Baru saja dianalisis"}
              </span>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => void runAnalysis(true)}
                className="btn-secondary h-8 rounded-xl px-3 text-xs font-medium gap-1.5"
              >
                <RefreshCw size={13} />
                <span>Analisis ulang</span>
              </button>
            </div>
          </div>
        ) : null}
      </Dialog>
    </>
  );
}

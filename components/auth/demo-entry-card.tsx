"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Sparkles } from "lucide-react";

type DemoEntryButtonProps = {
  label?: string;
  variant?: "primary" | "secondary";
  className?: string;
};

export default function DemoEntryButton({
  label = "Masuk Mode Demo",
  variant = "primary",
  className = "",
}: DemoEntryButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function startDemo() {
    if (loading) return;
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/session/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        redirectTo?: string;
        error?: string;
      } | null;

      if (!response.ok || !data?.ok) {
        setError(data?.error ?? "Gagal membuka mode demo.");
        setLoading(false);
        return;
      }

      router.replace(data.redirectTo || "/");
      router.refresh();
    } catch {
      setError("Koneksi bermasalah saat membuka mode demo.");
      setLoading(false);
    }
  }

  const baseClass =
    variant === "primary"
      ? "btn-primary h-11 w-full justify-center gap-2 rounded-xl text-sm font-semibold"
      : "inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-colors hover:opacity-90";

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={startDemo}
        disabled={loading}
        className={`${baseClass} ${className}`.trim()}
        style={
          variant === "secondary"
            ? {
                borderColor: "var(--lk-border)",
                backgroundColor: "var(--lk-surface-alt, var(--lk-surface))",
                color: "var(--lk-text)",
              }
            : undefined
        }
      >
        <Sparkles size={15} aria-hidden="true" />
        <span>{loading ? "Menyiapkan ruang demo…" : label}</span>
        {!loading && <ArrowRight size={15} aria-hidden="true" />}
      </button>
      {error && (
        <p
          role="alert"
          className="text-center text-xs"
          style={{ color: "var(--lk-expense)" }}
        >
          {error}
        </p>
      )}
    </div>
  );
}

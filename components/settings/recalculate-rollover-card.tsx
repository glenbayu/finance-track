"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { handleRecalculateRollovers } from "@/app/(app)/settings/actions";
import ConfirmationModal from "@/components/ui/confirmation-modal";

type RecalculateRolloverCardProps = {
  flat?: boolean;
};

export default function RecalculateRolloverCard({ flat = false }: RecalculateRolloverCardProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const onConfirmRecalculate = async () => {
    setIsLoading(true);
    setMessage(null);
    try {
      const res = await handleRecalculateRollovers();
      if (res.ok) {
        setMessage({ type: "success", text: "Saldo rollover berhasil dihitung ulang" });
        setIsConfirmOpen(false);
      } else {
        setMessage({ type: "error", text: res.error || "Gagal menghitung ulang rollover." });
        setIsConfirmOpen(false);
      }
    } catch {
      setMessage({ type: "error", text: "Terjadi kesalahan koneksi." });
      setIsConfirmOpen(false);
    } finally {
      setIsLoading(false);
    }
  };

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
              background: isLoading ? "var(--lk-primary-dim)" : "var(--lk-surface-raised)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              border: "1px solid var(--lk-border)",
            }}
          >
            <RefreshCw
              size={17}
              className={isLoading ? "animate-spin" : ""}
              style={{ color: isLoading ? "var(--lk-primary)" : "var(--lk-text-muted)" }}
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
              Hitung ulang rollover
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
              Perbarui saldo bawaan dari bulan lalu
            </p>
          </div>

          <button
            type="button"
            disabled={isLoading}
            onClick={() => setIsConfirmOpen(true)}
            className="compact-header-control inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-opacity hover:opacity-85 disabled:opacity-50"
            style={{
              height: 30,
              minHeight: 30,
              padding: "0 0.75rem",
              backgroundColor: "var(--lk-primary-dim)",
              color: "var(--lk-primary)",
              border: "1px solid color-mix(in srgb, var(--lk-primary) 26%, var(--lk-border))",
            }}
          >
            {isLoading ? "Proses..." : "Hitung"}
          </button>
        </div>

        {message && (
          <div
            className="mt-2.5 rounded-xl px-3 py-2 text-xs border"
            role={message.type === "error" ? "alert" : "status"}
            style={{
              backgroundColor:
                message.type === "success" ? "var(--lk-income-dim)" : "var(--lk-expense-dim)",
              borderColor: message.type === "success" ? "var(--lk-income)" : "var(--lk-expense)",
              color: message.type === "success" ? "var(--lk-income)" : "var(--lk-expense)",
            }}
          >
            {message.text}
          </div>
        )}
      </div>

      <ConfirmationModal
        isOpen={isConfirmOpen}
        onClose={() => !isLoading && setIsConfirmOpen(false)}
        title="Hitung ulang rollover?"
        description="Hitung ulang rollover saldo bulan lalu untuk bulan ini? Data rollover yang sudah ada akan diperbarui secara otomatis."
        icon={
          <div
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg"
            style={{ backgroundColor: "var(--lk-primary-dim)", color: "var(--lk-primary-light)" }}
          >
            <RefreshCw size={20} className={isLoading ? "animate-spin" : ""} />
          </div>
        }
      >
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            className="btn-secondary w-full sm:w-auto"
            onClick={() => setIsConfirmOpen(false)}
            disabled={isLoading}
          >
            Batal
          </button>
          <button
            type="button"
            className="btn-primary w-full sm:w-auto font-medium inline-flex items-center justify-center gap-2"
            onClick={onConfirmRecalculate}
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <RefreshCw size={14} className="animate-spin" />
                <span>Memproses...</span>
              </>
            ) : (
              "Ya, hitung ulang"
            )}
          </button>
        </div>
      </ConfirmationModal>
    </div>
  );

  if (flat) return content;

  return (
    <section>
      <h3 className="mb-2 px-4 text-xs font-medium" style={{ color: "var(--lk-text-muted)" }}>
        Data & Sinkronisasi
      </h3>
      {content}
    </section>
  );
}

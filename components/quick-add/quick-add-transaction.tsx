"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import InteractiveDotPanel from "@/components/ui/interactive-dot-panel";
import QuickAddTemplateCard from "@/components/quick-add/quick-add-template-card";
import QuickAddConfirmationModal from "@/components/quick-add/quick-add-confirmation-modal";
import QuickAddToast from "@/components/quick-add/quick-add-toast";
import CurrencyAmount from "@/components/ui/currency-amount";
import TemplateIcon from "@/components/quick-add/template-icon";
import type { QuickAddTemplate } from "@/lib/transactions/quick-add";
import { isDateValue } from "@/lib/utils/date";

type QuickAddTransactionProps = {
  templates?: QuickAddTemplate[];
  today: string;
  sidebar?: boolean;
  createFromTemplateAction: (input: {
    templateId: string;
    transactionDate?: string;
  }) => Promise<{
    ok: boolean;
    error?: string;
    transactionId?: string;
  }>;
  undoFromTemplateAction: (input: {
    transactionId: string;
  }) => Promise<{
    ok: boolean;
    error?: string;
  }>;
};

export default function QuickAddTransaction({
  templates = [],
  today,
  sidebar = false,
  createFromTemplateAction,
  undoFromTemplateAction,
}: QuickAddTransactionProps) {
  const [selectedTemplate, setSelectedTemplate] = useState<QuickAddTemplate | null>(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState(today);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [isSubmittingTemplate, startSubmittingTemplate] = useTransition();
  const [isUndoPending, startUndo] = useTransition();
  const [toastState, setToastState] = useState<{
    open: boolean;
    transactionId: string | null;
    message: string;
  }>({
    open: false,
    transactionId: null,
    message: "Transaksi berhasil ditambahkan",
  });

  const mobileTemplates = templates.slice(0, 6);
  const desktopTemplates = templates.slice(0, sidebar ? 4 : 6);
  const normalizedDate = isDateValue(selectedDate) ? selectedDate : today;

  const openConfirmation = (template: QuickAddTemplate) => {
    setSelectedTemplate(template);
    setSelectedDate(today);
    setIsConfirmOpen(true);
    setFeedbackMessage("");
  };

  const handleConfirmAdd = () => {
    if (!selectedTemplate) return;
    startSubmittingTemplate(async () => {
      const result = await createFromTemplateAction({
        templateId: selectedTemplate.id,
        transactionDate: normalizedDate,
      });
      if (!result.ok || !result.transactionId) {
        setFeedbackMessage(result.error ?? "Gagal menambahkan transaksi dari template.");
        return;
      }

      setIsConfirmOpen(false);
      setSelectedTemplate(null);
      setToastState({
        open: true,
        transactionId: result.transactionId,
        message: "Transaksi berhasil ditambahkan",
      });
      setFeedbackMessage("");
    });
  };

  const handleUndo = () => {
    if (!toastState.transactionId) return;
    startUndo(async () => {
      const result = await undoFromTemplateAction({
        transactionId: toastState.transactionId as string,
      });
      if (!result.ok) {
        setFeedbackMessage(result.error ?? "Gagal membatalkan transaksi.");
        return;
      }

      setToastState((current) => ({
        ...current,
        open: false,
        transactionId: null,
      }));
      setFeedbackMessage("Transaksi terakhir berhasil dibatalkan.");
    });
  };

  return (
    <>
      {/* Mobile / Tablet: Sleek horizontal quick-add chip strip matching Stitch V2 */}
      <section className="lg:hidden space-y-2" aria-label="Tambah cepat dari template">
        <div className="flex items-center justify-between px-0.5">
          <h2
            className="text-[11px] font-semibold uppercase tracking-[0.06em]"
            style={{ color: "var(--lk-text-faint)" }}
          >
            Tambah cepat
          </h2>
          <Link
            href="/settings/templates"
            className="text-xs font-medium hover:underline underline-offset-4"
            style={{ color: "var(--lk-primary-light)" }}
          >
            {templates.length > 0 ? "Ketuk untuk catat" : "Kelola"}
          </Link>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {mobileTemplates.map((template) => (
            <button
              key={template.id}
              type="button"
              onClick={() => openConfirmation(template)}
              className="compact-header-control inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium shadow-2xs transition-colors hover:bg-[var(--lk-surface-hover)] active:scale-[0.98]"
              style={{
                backgroundColor: "var(--lk-surface)",
                borderColor: "var(--lk-border)",
                color: "var(--lk-text)",
              }}
            >
              <TemplateIcon
                icon={template.icon}
                color={template.color}
                size={13}
                className="h-5 w-5 rounded-full"
              />
              <span className="truncate max-w-[130px]">{template.name}</span>
              {template.amount ? (
                <span className="figure font-semibold" style={{ color: "var(--lk-text-muted)" }}>
                  <CurrencyAmount amountIDR={template.amount} compact />
                </span>
              ) : null}
            </button>
          ))}
          <Link
            href="/settings/templates"
            className="compact-header-control inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors active:scale-[0.98]"
            style={{
              backgroundColor: "var(--lk-primary-dim)",
              borderColor: "color-mix(in srgb, var(--lk-primary) 22%, transparent)",
              color: "var(--lk-primary)",
            }}
          >
            <span>{templates.length > 0 ? "+ Kelola" : "+ Buat template cepat"}</span>
          </Link>
        </div>
        {feedbackMessage ? (
          <p role="status" className="text-xs px-0.5 text-[var(--lk-text-muted)]">{feedbackMessage}</p>
        ) : null}
      </section>

      {/* Desktop: Unified Bento Card */}
      <InteractiveDotPanel className="hidden lg:flex lg:flex-col section-card h-full justify-between">
        <div>
          <div className="flex w-full items-center justify-between gap-3 text-left">
            <div className="min-w-0">
              <h2 className="text-base font-medium">Tambah cepat</h2>
              <p className="text-xs mt-0.5 truncate" style={{ color: "var(--lk-text-muted)" }}>
                {sidebar ? "Pintasan catat 1-ketuk" : "Catat transaksi dari template favorit"}
              </p>
            </div>
            <Link
              href="/settings/templates"
              className="shrink-0 text-[13px] font-medium hover:underline underline-offset-4"
              style={{ color: "var(--lk-primary-light)" }}
            >
              Kelola
            </Link>
          </div>
          <div className={sidebar ? "mt-3 pt-3 border-t border-[color:var(--stroke)]" : "mt-3.5 border-t border-[color:var(--stroke)] pt-3.5"}>
            {templates.length === 0 ? (
              <div
                className="flex flex-col items-center justify-center gap-2.5 rounded-xl py-6 px-4 text-center"
                style={{ backgroundColor: "var(--lk-surface-raised)", border: "1px dashed var(--lk-border-strong)" }}
              >
                <div>
                  <p className="text-sm font-medium" style={{ color: "var(--lk-text)" }}>Belum ada template</p>
                  <p className="mt-0.5 text-xs max-w-[220px]" style={{ color: "var(--lk-text-muted)" }}>
                    Simpan transaksi rutin agar catat cukup satu ketuk
                  </p>
                </div>
                <Link
                  href="/settings/templates"
                  className="btn-secondary inline-flex items-center gap-2 px-4 text-xs"
                  style={{ minHeight: "36px", height: "36px" }}
                >
                  Buat template pertama
                </Link>
              </div>
            ) : (
              <div className={sidebar ? "grid grid-cols-2 gap-2" : "grid grid-cols-2 gap-2.5"}>
                {desktopTemplates.map((template) => (
                  <QuickAddTemplateCard
                    key={template.id}
                    template={template}
                    variant={sidebar ? "compact" : "default"}
                    className="min-w-0"
                    onSelect={openConfirmation}
                  />
                ))}
              </div>
            )}
            {feedbackMessage ? (
              <p role="status" className="mt-2 text-sm text-[var(--lk-text-muted)]">{feedbackMessage}</p>
            ) : null}
          </div>
        </div>
      </InteractiveDotPanel>

      <QuickAddConfirmationModal
        isOpen={isConfirmOpen}
        template={selectedTemplate}
        dateValue={normalizedDate}
        onDateChange={setSelectedDate}
        onClose={() => {
          if (isSubmittingTemplate) return;
          setIsConfirmOpen(false);
          setSelectedTemplate(null);
        }}
        onConfirm={handleConfirmAdd}
        isSubmitting={isSubmittingTemplate}
        errorMessage={feedbackMessage}
      />

      <QuickAddToast
        isOpen={toastState.open}
        message={toastState.message}
        onUndo={toastState.transactionId ? handleUndo : undefined}
        onClose={() =>
          setToastState((current) => ({ ...current, open: false, transactionId: null }))
        }
        isUndoPending={isUndoPending}
      />
    </>
  );
}

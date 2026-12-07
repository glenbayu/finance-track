"use client";

import { HandCoins } from "lucide-react";
import DateInput from "@/components/ui/date-input";

export type OpenReceivableOption = {
  id: string;
  receivable_wallet_id: string;
  counterparty_name: string;
  amount: number;
  paid_amount: number;
};

type TransferReceivablePanelProps = {
  sourceWalletId: string;
  sourceWalletType?: string | null;
  destinationWalletType?: string | null;
  numericAmount: number;
  openReceivables: OpenReceivableOption[];
  counterpartySuggestions: string[];
  recordAsReceivable: boolean;
  onRecordAsReceivableChange: (next: boolean) => void;
  counterpartyName: string;
  onCounterpartyNameChange: (next: string) => void;
  receivableDueDate: string;
  onReceivableDueDateChange: (next: string) => void;
  settleReceivable: boolean;
  onSettleReceivableChange: (next: boolean) => void;
  settleReceivableId: string;
  onSettleReceivableIdChange: (next: string) => void;
  isLinkedEdit?: boolean;
  paidAmountOnLinked?: number;
  compact?: boolean;
};

function formatIdr(amount: number) {
  return `Rp ${new Intl.NumberFormat("id-ID").format(Math.max(0, Math.round(amount)))}`;
}

export default function TransferReceivablePanel({
  sourceWalletId,
  sourceWalletType,
  destinationWalletType,
  numericAmount,
  openReceivables,
  counterpartySuggestions,
  recordAsReceivable,
  onRecordAsReceivableChange,
  counterpartyName,
  onCounterpartyNameChange,
  receivableDueDate,
  onReceivableDueDateChange,
  settleReceivable,
  onSettleReceivableChange,
  settleReceivableId,
  onSettleReceivableIdChange,
  isLinkedEdit = false,
  paidAmountOnLinked = 0,
  compact = false,
}: TransferReceivablePanelProps) {
  const isDestinationReceivable = destinationWalletType === "receivable";
  const isSourceReceivable = sourceWalletType === "receivable" && !isDestinationReceivable;

  const matchingOpenReceivables = isSourceReceivable
    ? openReceivables.filter((r) => r.receivable_wallet_id === sourceWalletId)
    : [];

  if (!isDestinationReceivable && (!isSourceReceivable || matchingOpenReceivables.length === 0)) {
    return null;
  }

  if (isDestinationReceivable) {
    return (
      <div
        className={`rounded-xl border ${compact ? "p-3" : "p-3.5"} space-y-3`}
        style={{
          backgroundColor: "var(--lk-primary-dim)",
          borderColor: "var(--lk-border-strong)",
        }}
      >
        <input
          type="hidden"
          name="record_as_receivable"
          value={recordAsReceivable ? "1" : "0"}
        />
        <label className="flex items-start gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={recordAsReceivable}
            onChange={(e) => onRecordAsReceivableChange(e.target.checked)}
            disabled={isLinkedEdit && paidAmountOnLinked > 0}
            className="mt-0.5 h-4 w-4 rounded border-[var(--lk-border-strong)] accent-[var(--lk-primary)]"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 text-xs font-semibold"
                style={{ color: "var(--lk-text)" }}
              >
                <HandCoins size={14} style={{ color: "var(--lk-primary-light)" }} />
                Catat sekaligus di Pelacak Piutang
              </span>
              {isLinkedEdit && (
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-medium"
                  style={{
                    backgroundColor: "var(--lk-surface)",
                    color: "var(--lk-primary-light)",
                  }}
                >
                  Terhubung
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px]" style={{ color: "var(--lk-text-muted)" }}>
              {isLinkedEdit && paidAmountOnLinked > 0
                ? `Piutang ini sudah memiliki pembayaran ${formatIdr(paidAmountOnLinked)}, sehingga tautan tidak dapat dilepas.`
                : "Otomatis masuk ke daftar piutang di menu Dompet agar mudah dilunasi 1-klik."}
            </p>
          </div>
        </label>

        {recordAsReceivable && (
          <div className={`grid grid-cols-1 ${compact ? "gap-2.5" : "sm:grid-cols-2 gap-3"} pt-1`}>
            <div className="min-w-0">
              <label
                htmlFor={compact ? "qa-counterparty-name" : "tx-counterparty-name"}
                className="mb-1 block text-[11px] font-medium"
                style={{ color: "var(--lk-text-muted)" }}
              >
                Nama peminjam / pihak *
              </label>
              <input
                id={compact ? "qa-counterparty-name" : "tx-counterparty-name"}
                name="counterparty_name"
                type="text"
                maxLength={100}
                value={counterpartyName}
                onChange={(e) => onCounterpartyNameChange(e.target.value)}
                placeholder="Contoh: Budi"
                className="input-base w-full h-10 text-sm"
                required={recordAsReceivable}
              />
              {counterpartySuggestions.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {counterpartySuggestions.slice(0, 5).map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => onCounterpartyNameChange(name)}
                      className="rounded-full border px-2 py-0.5 text-[11px] transition-colors"
                      style={{
                        backgroundColor:
                          counterpartyName.trim().toLowerCase() === name.toLowerCase()
                            ? "var(--lk-surface)"
                            : "transparent",
                        borderColor: "var(--lk-border-strong)",
                        color: "var(--lk-text)",
                      }}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="min-w-0">
              <label
                htmlFor={compact ? "qa-receivable-due-date" : "tx-receivable-due-date"}
                className="mb-1 block text-[11px] font-medium"
                style={{ color: "var(--lk-text-muted)" }}
              >
                Jatuh tempo (Opsional)
              </label>
              <DateInput
                id={compact ? "qa-receivable-due-date" : "tx-receivable-due-date"}
                name="receivable_due_date"
                value={receivableDueDate}
                onChange={(e) => onReceivableDueDateChange(e.target.value)}
                className="input-base w-full h-10 text-sm"
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  const effectiveSettleId =
    matchingOpenReceivables.some((r) => r.id === settleReceivableId)
      ? settleReceivableId
      : (matchingOpenReceivables[0]?.id ?? "");

  const selectedRec = matchingOpenReceivables.find((r) => r.id === effectiveSettleId) ?? null;
  const remaining = selectedRec ? Number(selectedRec.amount) - Number(selectedRec.paid_amount) : 0;
  const exceedsRemaining = settleReceivable && selectedRec !== null && numericAmount > remaining;

  return (
    <div
      className={`rounded-xl border ${compact ? "p-3" : "p-3.5"} space-y-3`}
      style={{
        backgroundColor: "var(--lk-primary-dim)",
        borderColor: "var(--lk-border-strong)",
      }}
    >
      <input
        type="hidden"
        name="settle_receivable"
        value={settleReceivable ? "1" : "0"}
      />
      <label className="flex items-start gap-2.5 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={settleReceivable}
          onChange={(e) => onSettleReceivableChange(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-[var(--lk-border-strong)] accent-[var(--lk-primary)]"
        />
        <div className="min-w-0 flex-1">
          <span
            className="inline-flex items-center gap-1.5 text-xs font-semibold"
            style={{ color: "var(--lk-text)" }}
          >
            <HandCoins size={14} style={{ color: "var(--lk-primary-light)" }} />
            Catat sebagai pelunasan / cicilan piutang
          </span>
          <p className="mt-0.5 text-[11px]" style={{ color: "var(--lk-text-muted)" }}>
            Otomatis mengurangi atau melunasi tagihan piutang yang dipilih.
          </p>
        </div>
      </label>

      {settleReceivable && (
        <div className="space-y-2 pt-1">
          <label
            htmlFor={compact ? "qa-settle-receivable-id" : "tx-settle-receivable-id"}
            className="block text-[11px] font-medium"
            style={{ color: "var(--lk-text-muted)" }}
          >
            Pilih piutang yang dibayar *
          </label>
          <select
            id={compact ? "qa-settle-receivable-id" : "tx-settle-receivable-id"}
            name="settle_receivable_id"
            value={effectiveSettleId}
            onChange={(e) => onSettleReceivableIdChange(e.target.value)}
            className="input-base w-full h-10 text-sm"
          >
            {matchingOpenReceivables.map((rec) => {
              const recRemaining = Number(rec.amount) - Number(rec.paid_amount);
              return (
                <option key={rec.id} value={rec.id}>
                  {rec.counterparty_name} — Sisa {formatIdr(recRemaining)}
                </option>
              );
            })}
          </select>

          {exceedsRemaining && (
            <p className="text-[11px] font-medium" style={{ color: "var(--lk-expense)" }}>
              Nominal transfer ({formatIdr(numericAmount)}) melebihi sisa piutang{" "}
              {selectedRec?.counterparty_name} ({formatIdr(remaining)}).
            </p>
          )}
        </div>
      )}
    </div>
  );
}

"use client";

import { useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  Copy,
  Settings2,
  RotateCcw,
} from "lucide-react";
import { TransactionReturnLink } from "@/components/transactions/transaction-list-context";
import FilterSelect from "@/components/transactions/filter-select";
import DateInput from "@/components/ui/date-input";
import SubmitButton from "@/components/ui/submit-button";
import DeleteTransactionButton from "@/components/transactions/delete-transaction-button";
import TransferReceivablePanel from "@/components/transactions/transfer-receivable-panel";
import { getCategoryVisuals } from "@/lib/utils/icons";
import { getDateDaysAgo } from "@/lib/utils/date";

type Category = {
  id: string;
  name: string;
  type: "income" | "expense";
};

type Wallet = {
  id: string;
  name: string;
  type: string;
};

type Transaction = {
  id: string;
  type: "income" | "expense" | "transfer" | "adjustment";
  amount: number;
  category_id: string | null;
  wallet_id: string | null;
  destination_wallet_id: string | null;
  note: string | null;
  transaction_date: string;
};

type LinkedReceivable = {
  id: string;
  counterparty_name: string;
  due_date: string | null;
  paid_amount: number;
};

type TransactionEditFormProps = {
  transaction: Transaction;
  categories: Category[];
  wallets: Wallet[];
  action: (formData: FormData) => void;
  deleteAction: (formData: FormData) => void;
  linkedReceivable?: LinkedReceivable | null;
  counterpartySuggestions?: string[];
};

const NOTE_MAX_LENGTH = 140;

function formatRupiahInput(value: string) {
  const numeric = value.replace(/\D/g, "");
  if (!numeric) return "";
  return (value.startsWith("-") ? "-" : "") + new Intl.NumberFormat("id-ID").format(Number(numeric));
}

const TYPE_CONFIG = {
  expense: {
    label: "Pengeluaran",
    dotColor: "var(--lk-expense)",
    prefix: "\u2212",
  },
  income: {
    label: "Pemasukan",
    dotColor: "var(--lk-income)",
    prefix: "+",
  },
  transfer: {
    label: "Transfer",
    dotColor: "var(--lk-text-muted)",
    prefix: "",
  },
  adjustment: {
    label: "Penyesuaian",
    dotColor: "var(--lk-amber)",
    prefix: "\u00b1",
  },
} as const;

const QUICK_AMOUNTS = [
  { label: "+10rb", value: 10000 },
  { label: "+20rb", value: 20000 },
  { label: "+50rb", value: 50000 },
  { label: "+100rb", value: 100000 },
  { label: "+500rb", value: 500000 },
];

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex h-7 items-center justify-between gap-2">
        <label
          htmlFor={htmlFor}
          className="text-xs font-medium leading-none"
          style={{ color: "var(--lk-text-muted)" }}
        >
          {label}
        </label>
        {hint}
      </div>
      {children}
    </div>
  );
}

export default function TransactionEditForm({
  transaction,
  categories,
  wallets,
  action,
  deleteAction,
  linkedReceivable = null,
  counterpartySuggestions = [],
}: TransactionEditFormProps) {
  const [type, setType] = useState<"income" | "expense" | "transfer" | "adjustment">(
    transaction.type,
  );
  const [categoryId, setCategoryId] = useState(transaction.category_id ?? "");
  const [walletId, setWalletId] = useState(
    transaction.wallet_id ?? (wallets[0]?.id ?? ""),
  );
  const [destinationWalletId, setDestinationWalletId] = useState(
    transaction.destination_wallet_id ?? "",
  );
  const [amountDisplay, setAmountDisplay] = useState(
    formatRupiahInput(Math.abs(transaction.amount).toString()),
  );
  const [transactionDate, setTransactionDate] = useState(transaction.transaction_date);
  const [noteText, setNoteText] = useState(transaction.note ?? "");
  const [isNegativeAdjustment, setIsNegativeAdjustment] = useState(
    transaction.type === "adjustment" && transaction.amount < 0,
  );
  const [recordAsReceivable, setRecordAsReceivable] = useState(Boolean(linkedReceivable));
  const [counterpartyName, setCounterpartyName] = useState(
    linkedReceivable?.counterparty_name ?? "",
  );
  const [receivableDueDate, setReceivableDueDate] = useState(linkedReceivable?.due_date ?? "");
  const amountInputRef = useRef<HTMLInputElement | null>(null);

  const isTransfer = type === "transfer";
  const isAdjustment = type === "adjustment";
  const needsCategory = !isTransfer && !isAdjustment;

  const cfg = TYPE_CONFIG[type];

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type],
  );

  const categoryOptions = useMemo(
    () => filteredCategories.map((c) => ({ value: c.id, label: c.name })),
    [filteredCategories],
  );

  const walletOptions = useMemo(
    () => wallets.map((w) => ({ value: w.id, label: w.name })),
    [wallets],
  );

  const destinationOptions = useMemo(
    () => wallets.filter((w) => w.id !== walletId).map((w) => ({ value: w.id, label: w.name })),
    [wallets, walletId],
  );

  const effectiveDestination =
    destinationWalletId && destinationWalletId !== walletId
      ? destinationWalletId
      : (destinationOptions[0]?.value ?? "");

  const sourceWallet = useMemo(
    () => wallets.find((w) => w.id === walletId) ?? null,
    [wallets, walletId],
  );
  const destinationWallet = useMemo(
    () => wallets.find((w) => w.id === effectiveDestination) ?? null,
    [wallets, effectiveDestination],
  );

  const amountDigits = amountDisplay.replace(isAdjustment ? /[^\d-]/g : /\D/g, "");
  const amountValue = Number(amountDigits);
  const hasAmount = Number.isFinite(amountValue) && amountValue > 0;

  let missingHint: string | null = null;
  if (!hasAmount) missingHint = "Isi nominal dulu";
  else if (!walletId) missingHint = "Pilih dompet dulu";
  else if (needsCategory && !categoryId) missingHint = "Pilih kategori dulu";
  else if (isTransfer && !effectiveDestination) missingHint = "Pilih dompet tujuan dulu";
  else if (
    isTransfer &&
    destinationWallet?.type === "receivable" &&
    recordAsReceivable &&
    !counterpartyName.trim()
  ) {
    missingHint = "Isi nama peminjam dulu";
  }
  const canSubmit = !missingHint;
  const submitLabel = missingHint ?? "Simpan perubahan";

  const setDateOffset = (daysAgo: number) => {
    setTransactionDate(getDateDaysAgo(daysAgo));
  };

  const isToday = transactionDate === getDateDaysAgo(0);
  const isYesterday = transactionDate === getDateDaysAgo(1);

  const handleAddAmount = (addVal: number) => {
    const current = Number(amountDisplay.replace(/\D/g, "")) || 0;
    const next = current + addVal;
    setAmountDisplay(formatRupiahInput(String(next)));
  };

  const handleClearAmount = () => {
    setAmountDisplay("");
    amountInputRef.current?.focus();
  };

  return (
    <div className="space-y-4 pb-16 lg:pb-4">
      <form action={action} className="transaction-entry space-y-4">
        <input type="hidden" name="id" value={transaction.id} />
        <input type="hidden" name="type" value={type} />
        <input type="hidden" name="wallet_id" value={walletId} />
        {isTransfer && (
          <input type="hidden" name="destination_wallet_id" value={effectiveDestination} />
        )}
        {needsCategory && <input type="hidden" name="category_id" value={categoryId} />}
        <input
          type="hidden"
          name="amount"
          value={isNegativeAdjustment ? String(-Math.abs(amountValue)) : amountDigits}
        />

        <div className="space-y-4">
          {!isAdjustment ? (
            <div
              className="relative rounded-2xl p-1 border transition-colors"
              style={{
                backgroundColor: "var(--lk-surface)",
                borderColor: "var(--lk-border)",
              }}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-8px)/3)] rounded-xl bg-[var(--lk-surface-raised)] shadow-[0_0_0_1px_var(--lk-border-strong)] transition-transform duration-200 ease-out"
                style={{
                  transform:
                    type === "expense"
                      ? "translateX(0)"
                      : type === "income"
                        ? "translateX(100%)"
                        : "translateX(200%)",
                }}
              />
              <div className="relative grid grid-cols-3">
                {(
                  [
                    { id: "expense", label: "Pengeluaran" },
                    { id: "income", label: "Pemasukan" },
                    { id: "transfer", label: "Transfer" },
                  ] as const
                ).map(({ id, label }) => {
                  const isSelected = type === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => {
                        const hasMatchingCat = categories.some(
                          (item) => item.type === id && item.id === categoryId,
                        );
                        setType(id);
                        if (!hasMatchingCat) setCategoryId("");
                      }}
                      className={`relative z-10 flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-1 text-[13px] font-medium transition-colors duration-150 ${isSelected
                          ? "text-[var(--lk-text)] font-semibold"
                          : "text-[var(--lk-text-muted)] hover:text-[var(--lk-text)]"
                        }`}
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full max-[399px]:hidden"
                        style={{ backgroundColor: TYPE_CONFIG[id].dotColor }}
                        aria-hidden="true"
                      />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-2xl border border-[var(--lk-border-strong)] bg-[var(--lk-amber-bg)] px-4 py-3">
              <Settings2 size={18} style={{ color: "var(--lk-amber)" }} />
              <span className="text-sm font-medium" style={{ color: "var(--lk-text)" }}>
                Penyesuaian saldo · tipe transaksi tidak dapat diubah
              </span>
            </div>
          )}

          <div
            className="lk-hero-balance cursor-text"
            onClick={() => amountInputRef.current?.focus()}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--lk-hero-muted)" }}>
                  Nominal transaksi
                </span>
                <span
                  className="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                  style={{ backgroundColor: "rgba(255,255,255,0.12)", color: "var(--lk-hero-muted)" }}
                >
                  IDR · Rupiah
                </span>
              </div>

              <div className="flex items-baseline gap-2 py-2 overflow-hidden">
                <span className="text-xl sm:text-2xl font-semibold figure select-none shrink-0" style={{ color: "var(--lk-hero-accent)" }}>
                  {isAdjustment ? (isNegativeAdjustment ? "-" : "+") : cfg.prefix} Rp
                </span>
                <input
                  id="edit-amount"
                  ref={amountInputRef}
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  value={amountDisplay}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/\D/g, "");
                    setAmountDisplay(formatRupiahInput(raw));
                  }}
                  style={{
                    width: `${Math.max(amountDisplay.length, 1) + 0.5}ch`,
                    maxWidth: "65vw",
                  }}
                  className="amount-hero-input min-w-0 border-none bg-transparent p-0 text-left font-bold figure outline-none focus:outline-none focus:ring-0 transition-colors duration-200 text-white placeholder:text-white/40"
                  required
                />
              </div>

              <div className="mt-3 pt-3 border-t border-white/15 flex items-center justify-between gap-2">
                <div className="flex-1 min-w-0 flex flex-wrap items-center gap-1.5 py-0.5">
                  {isAdjustment && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsNegativeAdjustment((current) => !current);
                      }}
                      className="compact-header-control inline-flex shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/15 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-white/25 active:scale-95"
                      style={{ minHeight: "32px" }}
                    >
                      {isNegativeAdjustment ? "Ubah ke (+)" : "Ubah ke (-)"}
                    </button>
                  )}
                  {QUICK_AMOUNTS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAddAmount(preset.value);
                      }}
                      className="compact-header-control inline-flex shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-white/20 active:scale-95"
                      style={{ minHeight: "32px" }}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {hasAmount && (
                  <div className="flex items-center shrink-0 pl-2 border-l border-white/15">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleClearAmount();
                      }}
                      className="compact-header-control shrink-0 inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/20 transition-colors"
                      style={{ minHeight: "32px" }}
                      title="Reset nominal"
                    >
                      <RotateCcw size={12} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div
          className="rounded-2xl border p-4 sm:p-6 space-y-4 shadow-xs"
          style={{
            backgroundColor: "var(--lk-surface)",
            borderColor: "var(--lk-border)",
          }}
        >
          <h3 className="text-sm font-medium" style={{ color: "var(--lk-text)" }}>
            Detail Transaksi
          </h3>

          {isTransfer ? (
            <div className="space-y-4">
              <div
                className="rounded-xl border p-3.5 space-y-3"
                style={{
                  backgroundColor: "var(--lk-surface-raised)",
                  borderColor: "var(--lk-border)",
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[var(--lk-text-muted)] flex items-center gap-1.5">
                    <ArrowLeftRight size={13} />
                    <span>Arah pemindahan saldo</span>
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <Field label="Dari dompet (sumber)" htmlFor="edit-wallet">
                    <FilterSelect
                      id="edit-wallet"
                      variant="field"
                      label="Dari dompet"
                      value={walletId}
                      options={walletOptions}
                      placeholder="Pilih dompet asal"
                      onChange={setWalletId}
                    />
                  </Field>
                  <Field label="Ke dompet (tujuan)" htmlFor="edit-destination">
                    <FilterSelect
                      id="edit-destination"
                      variant="field"
                      label="Ke dompet"
                      value={effectiveDestination}
                      options={destinationOptions}
                      placeholder="Pilih dompet tujuan"
                      onChange={setDestinationWalletId}
                    />
                  </Field>
                </div>
              </div>

              <TransferReceivablePanel
                sourceWalletId={walletId}
                sourceWalletType={sourceWallet?.type}
                destinationWalletType={destinationWallet?.type}
                numericAmount={amountValue}
                openReceivables={[]}
                counterpartySuggestions={counterpartySuggestions}
                recordAsReceivable={recordAsReceivable}
                onRecordAsReceivableChange={setRecordAsReceivable}
                counterpartyName={counterpartyName}
                onCounterpartyNameChange={setCounterpartyName}
                receivableDueDate={receivableDueDate}
                onReceivableDueDateChange={setReceivableDueDate}
                settleReceivable={false}
                onSettleReceivableChange={() => {}}
                settleReceivableId=""
                onSettleReceivableIdChange={() => {}}
                isLinkedEdit={Boolean(linkedReceivable)}
                paidAmountOnLinked={linkedReceivable?.paid_amount ?? 0}
              />

              <Field
                label="Tanggal transaksi"
                htmlFor="edit-transfer-date"
                hint={
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setDateOffset(0)}
                      className={`text-xs px-1 py-0.5 transition-colors ${isToday
                          ? "font-medium text-[var(--lk-primary)]"
                          : "text-[var(--lk-text-muted)] hover:text-[var(--lk-text)]"
                        }`}
                    >
                      Hari ini
                    </button>
                    <span className="text-[var(--lk-text-faint)] text-xs">·</span>
                    <button
                      type="button"
                      onClick={() => setDateOffset(1)}
                      className={`text-xs px-1 py-0.5 transition-colors ${isYesterday
                          ? "font-medium text-[var(--lk-primary)]"
                          : "text-[var(--lk-text-muted)] hover:text-[var(--lk-text)]"
                        }`}
                    >
                      Kemarin
                    </button>
                  </div>
                }
              >
                <DateInput
                  id="edit-transfer-date"
                  name="transaction_date"
                  value={transactionDate}
                  onChange={(e) => setTransactionDate(e.target.value)}
                  className="input-base w-full h-11"
                  required
                />
              </Field>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
              <Field
                label="Tanggal transaksi"
                htmlFor="edit-date"
                hint={
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setDateOffset(0)}
                      className={`text-xs leading-none px-1 py-0.5 transition-colors ${isToday
                          ? "font-medium text-[var(--lk-primary)]"
                          : "text-[var(--lk-text-muted)] hover:text-[var(--lk-text)]"
                        }`}
                    >
                      Hari ini
                    </button>
                    <span className="text-[var(--lk-text-faint)] text-xs">·</span>
                    <button
                      type="button"
                      onClick={() => setDateOffset(1)}
                      className={`text-xs leading-none px-1 py-0.5 transition-colors ${isYesterday
                          ? "font-medium text-[var(--lk-primary)]"
                          : "text-[var(--lk-text-muted)] hover:text-[var(--lk-text)]"
                        }`}
                    >
                      Kemarin
                    </button>
                  </div>
                }
              >
                <DateInput
                  id="edit-date"
                  name="transaction_date"
                  value={transactionDate}
                  onChange={(e) => setTransactionDate(e.target.value)}
                  className="input-base w-full h-11"
                  required
                />
              </Field>

              <Field label="Dompet" htmlFor="edit-wallet">
                <FilterSelect
                  id="edit-wallet"
                  variant="field"
                  label="Dompet"
                  value={walletId}
                  options={walletOptions}
                  placeholder="Pilih dompet"
                  onChange={setWalletId}
                  className="h-11"
                />
              </Field>
            </div>
          )}

          {needsCategory && (
            <div className="pt-1 space-y-2.5">
              <Field label="Kategori" htmlFor="edit-category">
                <FilterSelect
                  id="edit-category"
                  variant="field"
                  label="Kategori"
                  value={categoryId}
                  options={categoryOptions}
                  placeholder="Pilih kategori"
                  searchable
                  onChange={setCategoryId}
                />
              </Field>

              {filteredCategories.length > 0 && (
                <div className="pt-1">
                  <p className="text-xs font-medium mb-1.5" style={{ color: "var(--lk-text-faint)" }}>
                    Pilihan cepat:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {filteredCategories.slice(0, 6).map((c) => {
                      const visuals = getCategoryVisuals(c.name, c.type);
                      const isSelected = categoryId === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setCategoryId(c.id)}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors border ${isSelected
                              ? "border-[var(--lk-border-strong)] bg-[var(--lk-primary-dim)] text-[var(--lk-primary-light)]"
                              : "border-[var(--lk-border)] bg-[var(--lk-surface-raised)] text-[var(--lk-text)] hover:border-[var(--lk-border-strong)] hover:bg-[var(--lk-surface-hover)]"
                            }`}
                          style={{ minHeight: "34px" }}
                        >
                          <span className="scale-90 shrink-0">{visuals.icon}</span>
                          <span>{c.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="pt-2 border-t border-[var(--lk-border)]">
            <Field
              label="Catatan (Opsional)"
              htmlFor="edit-note"
              hint={
                <span
                  className={`text-xs figure transition-colors ${noteText.length >= NOTE_MAX_LENGTH * 0.9 ? "text-[var(--lk-expense)]" : "text-[var(--lk-text-faint)]"
                    }`}
                >
                  {noteText.length}/{NOTE_MAX_LENGTH}
                </span>
              }
            >
              <textarea
                id="edit-note"
                name="note"
                rows={2}
                placeholder="Contoh: makan siang, bayar tagihan..."
                maxLength={NOTE_MAX_LENGTH}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                className="input-base textarea-base w-full resize-none text-sm sm:text-base leading-relaxed"
              />
            </Field>
          </div>
        </div>

        <div className="space-y-2.5 pt-2">
          <SubmitButton
            className="w-full rounded-xl py-3 px-4 text-sm font-medium bg-[var(--lk-primary)] text-[var(--lk-primary-ink)] transition-colors duration-150 hover:bg-[var(--lk-primary-hover)] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lk-focus)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:bg-[color:var(--lk-surface-raised)] disabled:text-[color:var(--lk-text-faint)]"
            disabled={!canSubmit}
            pendingText="Menyimpan perubahan..."
          >
            {canSubmit ? (
              <span className="flex items-center justify-center gap-2">
                <span>Simpan perubahan</span>
                <span className="figure text-xs sm:text-sm opacity-90 font-medium">
                  ({isAdjustment ? (isNegativeAdjustment ? "-" : "+") : cfg.prefix}Rp {amountDisplay})
                </span>
              </span>
            ) : (
              submitLabel
            )}
          </SubmitButton>

          <div className={`grid ${transaction.type === "income" || transaction.type === "expense" ? "grid-cols-3" : "grid-cols-2"} gap-2`}>
            <TransactionReturnLink
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border text-xs sm:text-sm font-medium transition-colors hover:bg-[var(--lk-surface-hover)]"
              style={{
                borderColor: "var(--lk-border)",
                color: "var(--lk-text-muted)",
                backgroundColor: "var(--lk-surface)",
              }}
            >
              Batal
            </TransactionReturnLink>

            {(transaction.type === "income" || transaction.type === "expense") && (
              <Link
                href={`/transactions/new?duplicateId=${encodeURIComponent(transaction.id)}`}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border text-xs sm:text-sm font-medium transition-colors hover:bg-[var(--lk-surface-hover)]"
                style={{
                  borderColor: "var(--lk-border)",
                  background: "var(--lk-surface)",
                  color: "var(--lk-text)",
                }}
              >
                <Copy size={15} />
                <span>Duplikat</span>
              </Link>
            )}

            <DeleteTransactionButton
              id={transaction.id}
              action={deleteAction}
              redirectOnSuccess
              className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--lk-border)] bg-[var(--lk-surface)] text-xs sm:text-sm font-medium text-[var(--lk-expense)] transition-colors hover:bg-[var(--lk-expense-bg)]"
              label="Hapus"
            />
          </div>
        </div>
      </form>
    </div>
  );
}
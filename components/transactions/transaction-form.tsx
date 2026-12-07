"use client";

import { useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ArrowLeftRight, Info, Plus, RotateCcw } from "lucide-react";
import FilterSelect from "@/components/transactions/filter-select";
import DateInput from "@/components/ui/date-input";
import SubmitButton from "@/components/ui/submit-button";
import TransferReceivablePanel, {
  type OpenReceivableOption,
} from "@/components/transactions/transfer-receivable-panel";
import { getCategoryVisuals } from "@/lib/utils/icons";
import { getDateDaysAgo } from "@/lib/utils/date";

type Category = {
  id: string;
  name: string;
  type: "income" | "expense";
};

type WalletItem = {
  id: string;
  name: string;
  type: string;
  balance?: number;
};

type RecentCategory = {
  id: string;
  name: string;
  type: "income" | "expense";
  count: number;
};

type TransactionFormProps = {
  categories: Category[];
  wallets: WalletItem[];
  defaultDate: string;
  action: (formData: FormData) => void | Promise<void>;
  initialValues?: {
    type?: "income" | "expense" | "transfer";
    categoryId?: string | null;
    amountIDR?: number | null;
    note?: string | null;
    walletId?: string | null;
  };
  infoMessage?: string | null;
  recentCategories?: RecentCategory[];
  openReceivables?: OpenReceivableOption[];
  counterpartySuggestions?: string[];
};

const NOTE_MAX_LENGTH = 140;

function formatRupiahInput(value: string) {
  const numeric = value.replace(/\D/g, "");
  if (!numeric) return "";
  return new Intl.NumberFormat("id-ID").format(Number(numeric));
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
} as const;

const TYPE_ORDER = ["expense", "income", "transfer"] as const;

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

export default function TransactionForm({
  categories,
  wallets,
  defaultDate,
  action,
  initialValues,
  infoMessage,
  recentCategories = [],
  openReceivables = [],
  counterpartySuggestions = [],
}: TransactionFormProps) {
  const defaultType =
    initialValues?.type === "income" ||
    initialValues?.type === "expense" ||
    initialValues?.type === "transfer"
      ? initialValues.type
      : "expense";

  const [type, setType] = useState<"income" | "expense" | "transfer">(defaultType);
  const [categoryId, setCategoryId] = useState(initialValues?.categoryId ?? "");
  const [walletId, setWalletId] = useState(
    initialValues?.walletId ?? (wallets[0]?.id ?? ""),
  );
  const [destinationWalletId, setDestinationWalletId] = useState("");
  const [amountDisplay, setAmountDisplay] = useState(
    initialValues?.amountIDR ? formatRupiahInput(String(initialValues.amountIDR)) : "",
  );
  const [transactionDate, setTransactionDate] = useState(defaultDate);
  const [noteText, setNoteText] = useState(initialValues?.note ?? "");
  const [showNote, setShowNote] = useState(!!initialValues?.note);
  const [recordAsReceivable, setRecordAsReceivable] = useState(true);
  const [counterpartyName, setCounterpartyName] = useState("");
  const [receivableDueDate, setReceivableDueDate] = useState("");
  const [settleReceivable, setSettleReceivable] = useState(true);
  const [settleReceivableId, setSettleReceivableId] = useState("");
  const noteRef = useRef<HTMLTextAreaElement | null>(null);
  const amountInputRef = useRef<HTMLInputElement | null>(null);

  const cfg = TYPE_CONFIG[type];
  const isTransfer = type === "transfer";
  const needsCategory = !isTransfer;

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

  const recentCategoryChips = useMemo(() => {
    const allowedIds = new Set(filteredCategories.map((c) => c.id));
    return recentCategories
      .filter((c) => c.type === type && allowedIds.has(c.id))
      .slice(0, 6);
  }, [filteredCategories, recentCategories, type]);

  const amountDigits = amountDisplay.replace(/\D/g, "");
  const numericAmount = Number(amountDigits) || 0;
  const hasAmount = numericAmount > 0;

  const selectedWallet = useMemo(
    () => wallets.find((w) => w.id === walletId) ?? null,
    [wallets, walletId],
  );
  const destinationWallet = useMemo(
    () => wallets.find((w) => w.id === effectiveDestination) ?? null,
    [wallets, effectiveDestination],
  );

  const projectedSourceBalance = useMemo(() => {
    if (!selectedWallet || typeof selectedWallet.balance !== "number") return null;
    if (type === "income") return selectedWallet.balance + numericAmount;
    return selectedWallet.balance - numericAmount;
  }, [selectedWallet, type, numericAmount]);

  const formatIdr = (val: number) =>
    `${val < 0 ? "-" : ""}Rp ${new Intl.NumberFormat("id-ID").format(Math.abs(val))}`;

  const matchingOpenReceivables = useMemo(
    () =>
      isTransfer && selectedWallet?.type === "receivable" && destinationWallet?.type !== "receivable"
        ? openReceivables.filter((r) => r.receivable_wallet_id === selectedWallet.id)
        : [],
    [isTransfer, selectedWallet, destinationWallet, openReceivables],
  );
  const effectiveSettleRec = useMemo(() => {
    if (matchingOpenReceivables.length === 0) return null;
    return (
      matchingOpenReceivables.find((r) => r.id === settleReceivableId) ??
      matchingOpenReceivables[0]
    );
  }, [matchingOpenReceivables, settleReceivableId]);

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
  } else if (
    isTransfer &&
    matchingOpenReceivables.length > 0 &&
    settleReceivable &&
    effectiveSettleRec &&
    numericAmount > Number(effectiveSettleRec.amount) - Number(effectiveSettleRec.paid_amount)
  ) {
    missingHint = "Nominal melebihi sisa piutang";
  }

  const canSubmit = !missingHint;
  const submitLabel = missingHint ?? "Simpan transaksi";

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
    <form action={action} className="transaction-entry space-y-4 pb-16 lg:pb-4">
      {infoMessage && (
        <div className="flex items-start gap-2.5 rounded-lg border border-[var(--lk-border-strong)] bg-[var(--lk-primary-dim)] px-4 py-3 text-sm text-[var(--lk-text)]">
          <Info size={15} className="mt-0.5 shrink-0" />
          {infoMessage}
        </div>
      )}

      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="wallet_id" value={walletId} />
      {isTransfer && (
        <input type="hidden" name="destination_wallet_id" value={effectiveDestination} />
      )}
      {needsCategory && <input type="hidden" name="category_id" value={categoryId} />}
      <input type="hidden" name="amount" value={amountDigits} />

      <div className="space-y-4">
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
            {TYPE_ORDER.map((t) => {
              const c = TYPE_CONFIG[t];
              const isSelected = type === t;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    setType(t);
                    setCategoryId("");
                  }}
                  className={`relative z-10 flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-1 text-[13px] font-medium transition-colors duration-150 ${
                    isSelected
                      ? "text-[var(--lk-text)] font-semibold"
                      : "text-[var(--lk-text-muted)] hover:text-[var(--lk-text)]"
                  }`}
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full max-[399px]:hidden"
                    style={{ backgroundColor: c.dotColor }}
                    aria-hidden="true"
                  />
                  <span>{c.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          className="lk-hero-balance cursor-text"
          onClick={() => amountInputRef.current?.focus()}
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--lk-hero-muted)" }}>
                Jumlah transaksi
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
                {cfg.prefix ? `${cfg.prefix} Rp` : "Rp"}
              </span>
              <input
                id="new-amount"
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
          Detail transaksi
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
                <Field label="Dari dompet (sumber)" htmlFor="new-wallet">
                  <FilterSelect
                    id="new-wallet"
                    variant="field"
                    label="Dari dompet"
                    value={walletId}
                    options={walletOptions}
                    placeholder="Pilih dompet asal"
                    onChange={setWalletId}
                  />
                </Field>
                <Field label="Ke dompet (tujuan)" htmlFor="new-destination">
                  <FilterSelect
                    id="new-destination"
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
              sourceWalletType={selectedWallet?.type}
              destinationWalletType={destinationWallet?.type}
              numericAmount={numericAmount}
              openReceivables={openReceivables}
              counterpartySuggestions={counterpartySuggestions}
              recordAsReceivable={recordAsReceivable}
              onRecordAsReceivableChange={setRecordAsReceivable}
              counterpartyName={counterpartyName}
              onCounterpartyNameChange={setCounterpartyName}
              receivableDueDate={receivableDueDate}
              onReceivableDueDateChange={setReceivableDueDate}
              settleReceivable={settleReceivable}
              onSettleReceivableChange={setSettleReceivable}
              settleReceivableId={settleReceivableId}
              onSettleReceivableIdChange={setSettleReceivableId}
            />

            <Field
              label="Tanggal transaksi"
              htmlFor="transfer-date"
              hint={
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setDateOffset(0)}
                    className={`text-xs px-1 py-0.5 transition-colors ${
                      isToday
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
                    className={`text-xs px-1 py-0.5 transition-colors ${
                      isYesterday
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
                id="transfer-date"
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
              htmlFor="new-date"
              hint={
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setDateOffset(0)}
                    className={`text-xs leading-none px-1 py-0.5 transition-colors ${
                      isToday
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
                    className={`text-xs leading-none px-1 py-0.5 transition-colors ${
                      isYesterday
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
                id="new-date"
                name="transaction_date"
                value={transactionDate}
                onChange={(e) => setTransactionDate(e.target.value)}
                className="input-base w-full h-11"
                required
              />
            </Field>

            <Field
              label="Dompet sumber"
              htmlFor="new-wallet"
              hint={
                selectedWallet && typeof selectedWallet.balance === "number" ? (
                  <span
                    className="text-xs figure"
                    style={{ color: selectedWallet.balance < 0 ? "var(--lk-expense)" : "var(--lk-text-muted)" }}
                  >
                    Saldo: {formatIdr(selectedWallet.balance)}
                  </span>
                ) : undefined
              }
            >
              <FilterSelect
                id="new-wallet"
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

        {selectedWallet && typeof selectedWallet.balance === "number" && hasAmount && projectedSourceBalance !== null ? (
          <div
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
            style={{
              backgroundColor:
                projectedSourceBalance < 0 && type !== "income"
                  ? "var(--lk-expense-bg)"
                  : "var(--lk-surface-raised)",
              borderColor:
                projectedSourceBalance < 0 && type !== "income"
                  ? "color-mix(in srgb, var(--lk-expense) 30%, var(--lk-border))"
                  : "var(--lk-border)",
            }}
          >
            <span style={{ color: "var(--lk-text-muted)" }}>
              Estimasi saldo <strong style={{ color: "var(--lk-text)" }}>{selectedWallet.name}</strong>
              {isTransfer && destinationWallet ? (
                <> → <strong style={{ color: "var(--lk-text)" }}>{destinationWallet.name}</strong></>
              ) : null}
            </span>
            <span
              className="figure"
              style={{
                color:
                  projectedSourceBalance < 0
                    ? "var(--lk-expense)"
                    : type === "income"
                      ? "var(--lk-income)"
                      : "var(--lk-text)",
              }}
            >
              {formatIdr(selectedWallet.balance)} → {formatIdr(projectedSourceBalance)}
            </span>
          </div>
        ) : null}

        {needsCategory && (
          <div className="pt-1 space-y-2.5">
            <Field label="Kategori" htmlFor="new-category">
              <FilterSelect
                id="new-category"
                variant="field"
                label="Kategori"
                value={categoryId}
                options={categoryOptions}
                placeholder="Pilih kategori"
                searchable
                onChange={setCategoryId}
              />
            </Field>

            {recentCategoryChips.length > 0 && (
              <div className="pt-1">
                <p className="text-xs font-medium mb-1.5" style={{ color: "var(--lk-text-faint)" }}>
                  Sering dipakai
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {recentCategoryChips.map((c) => {
                    const visuals = getCategoryVisuals(c.name, type);
                    const isSelected = categoryId === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setCategoryId(c.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors border ${
                          isSelected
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
          {showNote ? (
            <Field
              label="Catatan (Opsional)"
              htmlFor="new-note"
              hint={
                <span
                  className={`text-xs figure transition-colors ${
                    noteText.length >= NOTE_MAX_LENGTH * 0.9 ? "text-[var(--lk-expense)]" : "text-[var(--lk-text-faint)]"
                  }`}
                >
                  {noteText.length}/{NOTE_MAX_LENGTH}
                </span>
              }
            >
              <textarea
                id="new-note"
                ref={noteRef}
                name="note"
                rows={2}
                placeholder="Contoh: makan siang nasi padang, bensin, tiket bioskop..."
                maxLength={NOTE_MAX_LENGTH}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                className="input-base textarea-base w-full resize-none text-sm sm:text-base leading-relaxed"
              />
            </Field>
          ) : (
            <div className="flex items-center justify-between">
              <input type="hidden" name="note" value="" />
              <button
                type="button"
                onClick={() => {
                  setShowNote(true);
                  requestAnimationFrame(() => noteRef.current?.focus());
                }}
                className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium transition-colors"
                style={{ color: "var(--lk-primary)" }}
              >
                <div
                  className="flex h-6 w-6 items-center justify-center rounded-lg"
                  style={{ backgroundColor: "var(--lk-primary-dim)" }}
                >
                  <Plus size={14} />
                </div>
                <span>Tambah catatan keterangan</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="pt-1">
        <SubmitButton
          className="w-full rounded-lg py-3 px-4 text-sm font-medium bg-[var(--lk-primary)] text-[var(--lk-primary-ink)] transition-colors duration-150 hover:bg-[var(--lk-primary-hover)] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lk-focus)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:bg-[color:var(--lk-surface-raised)] disabled:text-[color:var(--lk-text-faint)]"
          disabled={!canSubmit}
          pendingText="Menyimpan transaksi..."
        >
          {canSubmit ? (
            <span className="flex items-center justify-center gap-2">
              <span>
                {type === "expense"
                  ? "Catat Pengeluaran"
                  : type === "income"
                  ? "Catat Pemasukan"
                  : "Kirim Transfer"}
              </span>
              <span className="figure text-xs sm:text-sm opacity-90 font-medium">
                ({cfg.prefix}Rp {amountDisplay})
              </span>
            </span>
          ) : (
            submitLabel
          )}
        </SubmitButton>
      </div>
    </form>
  );
}
"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";
import CurrencyAmount from "@/components/ui/currency-amount";
import Dialog from "@/components/ui/dialog";
import { getCurrentMonth, pad2 } from "@/lib/utils/date";

type TxType = "income" | "expense" | "transfer" | "adjustment";
type TypeFilter = "all" | TxType;
type SortMode = "date_desc" | "date_asc" | "amount_desc" | "amount_asc";

type CategoryOption = {
  id: string;
  name: string;
  type: TxType;
};

type WalletOption = {
  id: string;
  name: string;
};

type TransactionMobileFilterProps = {
  selectedMonth: string;
  totalIncome: number;
  totalExpense: number;
  categories: CategoryOption[];
  wallets: WalletOption[];
  selectedType: TypeFilter;
  selectedCategoryId: string;
  selectedWalletId: string;
  selectedSort: SortMode;
  searchSlot?: ReactNode;
  csvSlot?: ReactNode;
  className?: string;
};

const monthNames = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

const typeChips: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "income", label: "Pemasukan" },
  { value: "expense", label: "Pengeluaran" },
  { value: "transfer", label: "Transfer" },
  { value: "adjustment", label: "Koreksi" },
];

const sortOptions: { value: SortMode; label: string }[] = [
  { value: "date_desc", label: "Terbaru" },
  { value: "date_asc", label: "Terlama" },
  { value: "amount_desc", label: "Tertinggi" },
  { value: "amount_asc", label: "Terendah" },
];

function formatMonthLabel(year: number, month: number) {
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

/* ── Tombol ikon kecil (panah bulan / tahun) ── */
function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="grid shrink-0 place-items-center rounded-xl border disabled:opacity-50"
      style={{
        width: "2.5rem",
        height: "2.5rem",
        minWidth: "2.5rem",
        minHeight: "2.5rem",
        padding: 0,
        lineHeight: 0,
        borderColor: "var(--lk-border)",
        background: "var(--lk-surface-raised)",
        color: "var(--lk-text-muted)",
        WebkitTapHighlightColor: "transparent",
      }}
    >
      {children}
    </button>
  );
}

/* ── Bottom sheet pilih bulan & tahun ── */
function MonthPickerSheet({
  year,
  month,
  onSelect,
  onClose,
}: {
  year: number;
  month: number;
  onSelect: (year: number, month: number) => void;
  onClose: () => void;
}) {
  const [pickerYear, setPickerYear] = useState(year);
  const [entered, setEntered] = useState(false);

  // Komponen ini hanya dirender setelah dibuka (client), jadi aman memanggil getCurrentMonth di sini
  const [todayYear, todayMonth] = useMemo(
    () => getCurrentMonth().split("-").map((n) => parseInt(n, 10)),
    [],
  );

  useEffect(() => {
    const raf = requestAnimationFrame(() => setEntered(true));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label="Pilih bulan">
      <div
        className="absolute inset-0 bg-black/40"
        style={{ opacity: entered ? 1 : 0, transition: "opacity 200ms ease" }}
        onClick={onClose}
      />
      <div
        className="absolute inset-x-0 bottom-0 rounded-t-2xl border-t px-4 pb-4"
        style={{
          background: "var(--lk-surface)",
          borderColor: "var(--lk-border)",
          paddingBottom: "calc(1rem + env(safe-area-inset-bottom, 0px))",
          transform: entered ? "translateY(0)" : "translateY(100%)",
          transition: "transform 220ms cubic-bezier(0.32, 0.72, 0, 1)",
        }}
      >
        <div className="mx-auto mt-2.5 h-1 w-9 rounded-full" style={{ background: "var(--lk-border)" }} />

        <div className="flex items-center justify-between pb-3 pt-3">
          <p className="text-sm font-medium" style={{ color: "var(--lk-text)" }}>
            Pilih bulan
          </p>
          <button
            type="button"
            onClick={() => onSelect(todayYear, todayMonth)}
            className="rounded-md px-3 text-xs font-medium"
            style={{
              height: "2rem",
              minHeight: "2rem",
              color: "var(--lk-primary)",
              background: "var(--lk-primary-dim)",
            }}
          >
            Bulan ini
          </button>
        </div>

        {/* Tahun */}
        <div className="mb-3 flex items-center justify-between gap-2">
          <IconButton label="Tahun sebelumnya" onClick={() => setPickerYear((y) => y - 1)}>
            <ChevronLeft size={18} />
          </IconButton>
          <p className="text-base figure" style={{ color: "var(--lk-text)" }}>
            {pickerYear}
          </p>
          <IconButton label="Tahun berikutnya" onClick={() => setPickerYear((y) => y + 1)}>
            <ChevronRight size={18} />
          </IconButton>
        </div>

        {/* Grid bulan */}
        <div className="grid grid-cols-3 gap-2">
          {monthNames.map((name, idx) => {
            const isSelected = pickerYear === year && idx + 1 === month;
            return (
              <button
                key={name}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelect(pickerYear, idx + 1)}
                className="rounded-lg border text-sm font-medium"
                style={{
                  height: "2.75rem",
                  minHeight: "2.75rem",
                  borderColor: isSelected ? "var(--lk-border-strong)" : "var(--lk-border)",
                  background: isSelected ? "var(--lk-surface)" : "var(--lk-surface-raised)",
                  color: "var(--lk-text)",
                  WebkitTapHighlightColor: "transparent",
                }}
              >
                {name}
              </button>
            );
          })}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function TransactionMobileFilter({
  selectedMonth,
  totalIncome,
  totalExpense,
  categories,
  wallets,
  selectedType,
  selectedCategoryId,
  selectedWalletId,
  selectedSort,
  searchSlot,
  csvSlot,
  className = "",
}: TransactionMobileFilterProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [stagedType, setStagedType] = useState<TypeFilter>(selectedType);
  const [stagedCategory, setStagedCategory] = useState(selectedCategoryId);
  const [stagedWallet, setStagedWallet] = useState(selectedWalletId);
  const [stagedSort, setStagedSort] = useState<SortMode>(selectedSort);

  const [yearStr, monthStr] = selectedMonth.split("-");
  const currentYear = parseInt(yearStr, 10);
  const currentMonth = parseInt(monthStr, 10);

  const updateParams = (patch: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(patch).forEach(([key, value]) => {
      if (value !== undefined) {
        if (value) params.set(key, value);
        else params.delete(key);
      }
    });
    params.delete("page");

    startTransition(() => {
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    });
  };

  const goToMonth = (year: number, month: number) => {
    updateParams({ month: `${year}-${pad2(month)}` });
  };

  const shiftMonth = (delta: number) => {
    const d = new Date(Date.UTC(currentYear, currentMonth - 1 + delta, 1));
    goToMonth(d.getUTCFullYear(), d.getUTCMonth() + 1);
  };

  const closePicker = useCallback(() => setPickerOpen(false), []);

  const openSheet = () => {
    setStagedType(selectedType);
    setStagedCategory(selectedCategoryId);
    setStagedWallet(selectedWalletId);
    setStagedSort(selectedSort);
    setSheetOpen(true);
  };

  const resetStaged = () => {
    setStagedType("all");
    setStagedCategory("");
    setStagedWallet("");
    setStagedSort("date_desc");
  };

  const applyFilters = () => {
    setSheetOpen(false);
    updateParams({
      type: stagedType === "all" ? "" : stagedType,
      category: stagedCategory,
      wallet: stagedWallet,
      sort: stagedSort === "date_desc" ? "" : stagedSort,
    });
  };

  const activeFilterCount =
    (selectedType !== "all" ? 1 : 0) +
    (selectedCategoryId ? 1 : 0) +
    (selectedWalletId ? 1 : 0) +
    (selectedSort !== "date_desc" ? 1 : 0);

  const categoryOptions = useMemo(
    () => [
      { value: "", label: "Semua kategori" },
      ...categories
        .filter((c) => stagedType === "all" || c.type === stagedType)
        .map((c) => ({ value: c.id, label: c.name })),
    ],
    [categories, stagedType],
  );

  const walletOptions = useMemo(
    () => [
      { value: "", label: "Semua dompet" },
      ...wallets.map((w) => ({ value: w.id, label: w.name })),
    ],
    [wallets],
  );

  return (
    <div className={`space-y-3 md:hidden overflow-x-hidden ${className}`}>
      {/* Row 1: search + filter + CSV */}
      <div className="flex items-center gap-2">
        {searchSlot}
        <button
          type="button"
          onClick={openSheet}
          aria-label="Filter transaksi"
          className="btn-secondary relative h-10 shrink-0 items-center justify-center gap-2 px-3 text-sm font-medium inline-flex max-[359px]:w-10 max-[359px]:px-0"
        >
          <SlidersHorizontal size={16} aria-hidden="true" />
          <span className="max-[359px]:hidden">Filter</span>
          {activeFilterCount > 0 ? (
            <span
              className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[11px] font-medium max-[359px]:absolute max-[359px]:-right-1 max-[359px]:-top-1"
              style={{ background: "var(--lk-primary)", color: "var(--lk-primary-ink)" }}
            >
              {activeFilterCount}
            </span>
          ) : null}
        </button>
        {csvSlot}
      </div>

      {/* Row 2 card: month navigator + summary */}
      <div className="rounded-xl border p-3 min-[400px]:p-4" style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)" }}>
      {/* Month navigator */}
      <div className={`flex items-center gap-2 ${isPending ? "opacity-70" : ""}`}>
        <IconButton label="Bulan sebelumnya" onClick={() => shiftMonth(-1)} disabled={isPending}>
          <ChevronLeft size={18} />
        </IconButton>

        <button
          type="button"
          aria-haspopup="dialog"
          aria-label="Pilih bulan dan tahun"
          onClick={() => setPickerOpen(true)}
          className="flex min-w-0 flex-1 items-center justify-center gap-2 rounded-lg border px-3 text-sm font-medium"
          style={{
            height: "2.5rem",
            minHeight: "2.5rem",
            borderColor: "var(--lk-border)",
            background: "var(--lk-surface-raised)",
            color: "var(--lk-text)",
            WebkitTapHighlightColor: "transparent",
          }}
        >
          <span className="truncate">{formatMonthLabel(currentYear, currentMonth)}</span>
          <ChevronDown size={14} className="shrink-0" style={{ color: "var(--lk-text-faint)" }} />
        </button>

        <IconButton label="Bulan berikutnya" onClick={() => shiftMonth(1)} disabled={isPending}>
          <ChevronRight size={18} />
        </IconButton>
      </div>

      {/* Summary: dl rows, never truncates */}
      <dl className="mt-3 divide-y border-t" style={{ borderColor: "var(--lk-border)" }}>
        <div className="flex items-center justify-between gap-3 py-2">
          <dt className="text-[13px]" style={{ color: "var(--lk-text-muted)" }}>Pemasukan</dt>
          <dd className="text-sm figure" style={{ color: totalIncome > 0 ? "var(--lk-income)" : "var(--lk-text)" }}>
            {totalIncome > 0 ? "+" : ""}<CurrencyAmount amountIDR={totalIncome} absolute />
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3 py-2" style={{ borderColor: "var(--lk-border)" }}>
          <dt className="text-[13px]" style={{ color: "var(--lk-text-muted)" }}>Pengeluaran</dt>
          <dd className="text-sm figure" style={{ color: "var(--lk-text)" }}>
            {totalExpense > 0 ? "\u2212" : ""}<CurrencyAmount amountIDR={totalExpense} absolute />
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3 py-2" style={{ borderColor: "var(--lk-border)" }}>
          <dt className="text-[13px]" style={{ color: "var(--lk-text-muted)" }}>Selisih bulan ini</dt>
          <dd
            className="text-sm figure"
            style={{ color: totalIncome - totalExpense >= 0 ? "var(--lk-income)" : "var(--lk-expense)" }}
          >
            <CurrencyAmount amountIDR={totalIncome - totalExpense} />
          </dd>
        </div>
      </dl>
      </div>

      {pickerOpen && (
        <MonthPickerSheet
          year={currentYear}
          month={currentMonth}
          onClose={closePicker}
          onSelect={(y, m) => {
            setPickerOpen(false);
            goToMonth(y, m);
          }}
        />
      )}

      <Dialog isOpen={sheetOpen} onClose={() => setSheetOpen(false)} title="Filter transaksi">
        <div className="space-y-4">
          <div>
            <p className="text-[13px] font-medium" style={{ color: "var(--lk-text-muted)" }}>
              Jenis
            </p>
            <div className="mt-2 grid grid-cols-2 min-[400px]:grid-cols-3 gap-2">
              {typeChips.map((chip) => {
                const isSelected = stagedType === chip.value;
                return (
                  <button
                    key={chip.value}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setStagedType(chip.value)}
                    className="flex h-10 items-center justify-center rounded-lg border text-sm"
                    style={{
                      borderColor: isSelected
                        ? "color-mix(in srgb, var(--lk-primary) 40%, transparent)"
                        : "var(--lk-border-strong)",
                      background: isSelected ? "var(--lk-primary-dim)" : "var(--lk-surface)",
                      color: isSelected ? "var(--lk-primary-light)" : "var(--lk-text-muted)",
                      fontWeight: isSelected ? 500 : 400,
                    }}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="filter-kategori" className="mb-1.5 block text-[13px] font-medium" style={{ color: "var(--lk-text-muted)" }}>
                Kategori
              </label>
              <select
                id="filter-kategori"
                className="input-base select-base h-10 w-full"
                value={stagedCategory}
                onChange={(e) => setStagedCategory(e.target.value)}
              >
                {categoryOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="filter-dompet" className="mb-1.5 block text-[13px] font-medium" style={{ color: "var(--lk-text-muted)" }}>
                Dompet
              </label>
              <select
                id="filter-dompet"
                className="input-base select-base h-10 w-full"
                value={stagedWallet}
                onChange={(e) => setStagedWallet(e.target.value)}
              >
                {walletOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="filter-urutkan" className="mb-1.5 block text-[13px] font-medium" style={{ color: "var(--lk-text-muted)" }}>
                Urutkan
              </label>
              <select
                id="filter-urutkan"
                className="input-base select-base h-10 w-full"
                value={stagedSort}
                onChange={(e) => setStagedSort(e.target.value as SortMode)}
              >
                {sortOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Sticky footer */}
        <div
          className="sticky flex gap-3 border-t pt-4"
          style={{
            bottom: "calc(-1 * var(--lk-space-lg))",
            marginTop: "1.25rem",
            marginInline: "calc(-1 * var(--lk-space-lg))",
            marginBottom: "calc(-1 * var(--lk-space-lg))",
            padding: "1rem var(--lk-space-lg) max(1rem, env(safe-area-inset-bottom))",
            background: "var(--lk-surface)",
            borderColor: "var(--lk-border)",
          }}
        >
          <button
            type="button"
            onClick={resetStaged}
            className="btn-secondary h-10 shrink-0 px-4 text-sm font-medium"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={applyFilters}
            className="btn-primary h-10 flex-1 text-sm font-medium"
          >
            Terapkan
          </button>
        </div>
      </Dialog>
    </div>
  );
}
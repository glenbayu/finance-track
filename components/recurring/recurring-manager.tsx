"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  BellRing,
  CalendarClock,
  CheckCircle2,
  Database,
  Edit2,
  Loader2,
  Pause,
  Play,
  Plus,
  Repeat,
  SkipForward,
  Trash2,
  Wallet,
  Zap,
} from "lucide-react";
import Dialog from "@/components/ui/dialog";
import ConfirmationModal from "@/components/ui/confirmation-modal";
import FormSelect from "@/components/ui/form-select";
import DateInput from "@/components/ui/date-input";
import CurrencyAmount from "@/components/ui/currency-amount";
import { formatDate } from "@/lib/utils/format";
import { getCategoryVisuals } from "@/lib/utils/icons";
import {
  advanceDueDatePastToday,
  getDaysUntilDue,
  getDueStatus,
  summarizeMonthlyCommitments,
  type RecurringFrequency,
} from "@/lib/recurring/schedule";
import type { RecurringActionResult } from "@/app/(app)/recurring/actions";

export type RecurringRow = {
  id: string;
  name: string;
  type: "income" | "expense";
  amount: number;
  category_id: string | null;
  categoryName: string | null;
  wallet_id: string;
  walletName: string;
  note: string | null;
  frequency: RecurringFrequency;
  day_of_month: number | null;
  next_due_date: string;
  last_applied_at: string | null;
  is_active: boolean;
  auto_apply: boolean;
};

type WalletOption = {
  id: string;
  name: string;
  type: string;
};

type CategoryOption = {
  id: string;
  name: string;
  type: "income" | "expense";
};

type RecurringManagerProps = {
  items: RecurringRow[];
  wallets: WalletOption[];
  categories: CategoryOption[];
  today: string;
  migrationRequired?: boolean;
  createAction: (formData: FormData) => Promise<RecurringActionResult>;
  updateAction: (formData: FormData) => Promise<RecurringActionResult>;
  toggleAction: (formData: FormData) => Promise<RecurringActionResult>;
  deleteAction: (formData: FormData) => Promise<RecurringActionResult>;
  applyAction: (formData: FormData) => Promise<RecurringActionResult>;
  skipAction: (formData: FormData) => Promise<RecurringActionResult>;
};

function formatRupiahDigits(value: string) {
  const numeric = value.replace(/\D/g, "");
  if (!numeric) return "";
  return new Intl.NumberFormat("id-ID").format(Number(numeric));
}

function parseDigits(value: string) {
  const numeric = value.replace(/\D/g, "");
  return numeric ? Number(numeric) : 0;
}

function renderDueBadge(nextDueDate: string, today: string) {
  const status = getDueStatus(nextDueDate, today, 3);
  const diff = getDaysUntilDue(nextDueDate, today);

  if (status === "overdue") {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium"
        style={{ backgroundColor: "var(--lk-expense-dim)", color: "var(--lk-expense)" }}
      >
        <CalendarClock size={10} />
        Terlewat {Math.abs(diff)} hari
      </span>
    );
  }
  if (status === "due_today") {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium"
        style={{ backgroundColor: "var(--lk-amber-bg)", color: "var(--lk-amber)" }}
      >
        <CalendarClock size={10} />
        Jatuh tempo hari ini
      </span>
    );
  }
  if (status === "due_soon") {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium"
        style={{ backgroundColor: "var(--lk-amber-bg)", color: "var(--lk-amber)" }}
      >
        <CalendarClock size={10} />
        H-{diff} ({formatDate(nextDueDate)})
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium"
      style={{ backgroundColor: "var(--lk-surface)", color: "var(--lk-text-muted)", border: "1px solid var(--lk-border)" }}
    >
      <CalendarClock size={10} />
      {formatDate(nextDueDate)}
    </span>
  );
}

export default function RecurringManager({
  items,
  wallets,
  categories,
  today,
  migrationRequired = false,
  createAction,
  updateAction,
  toggleAction,
  deleteAction,
  applyAction,
  skipAction,
}: RecurringManagerProps) {
  const [filterTab, setFilterTab] = useState<"active" | "paused">("active");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<RecurringRow | null>(null);
  const [txType, setTxType] = useState<"expense" | "income">("expense");
  const [name, setName] = useState("");
  const [amountDisplay, setAmountDisplay] = useState("");
  const [frequency, setFrequency] = useState<RecurringFrequency>("monthly");
  const [nextDueDate, setNextDueDate] = useState(today);
  const [walletId, setWalletId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [note, setNote] = useState("");
  const [autoApply, setAutoApply] = useState(true);
  const [applyCurrentCycle, setApplyCurrentCycle] = useState(true);
  const [formError, setFormError] = useState("");
  const [isSaving, startSaving] = useTransition();

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [, startRowAction] = useTransition();

  const [itemToDelete, setItemToDelete] = useState<RecurringRow | null>(null);
  const [isDeleting, startDeleting] = useTransition();

  const summary = useMemo(() => summarizeMonthlyCommitments(items), [items]);

  const activeItems = useMemo(() => items.filter((item) => item.is_active), [items]);
  const pausedItems = useMemo(() => items.filter((item) => !item.is_active), [items]);

  const dueSoonCount = useMemo(
    () => activeItems.filter((item) => getDaysUntilDue(item.next_due_date, today) <= 3).length,
    [activeItems, today],
  );

  const visibleItems = filterTab === "active" ? activeItems : pausedItems;

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === txType),
    [categories, txType],
  );

  const isDueOnOrBeforeToday = useMemo(
    () => /^\d{4}-\d{2}-\d{2}$/.test(nextDueDate) && nextDueDate <= today,
    [nextDueDate, today],
  );

  const nextFutureCycle = useMemo(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDueDate)) return nextDueDate;
    const dayOfMonth = frequency === "monthly" ? Number(nextDueDate.split("-")[2]) : null;
    return advanceDueDatePastToday(nextDueDate, today, frequency, dayOfMonth);
  }, [nextDueDate, today, frequency]);

  const openCreateModal = () => {
    const defaultWallet =
      wallets.find((w) => w.type === "bank")?.id ??
      wallets.find((w) => w.type === "cash")?.id ??
      wallets[0]?.id ??
      "";
    setEditingItem(null);
    setTxType("expense");
    setName("");
    setAmountDisplay("");
    setFrequency("monthly");
    setNextDueDate(today);
    setWalletId(defaultWallet);
    setCategoryId("");
    setNote("");
    setAutoApply(true);
    setApplyCurrentCycle(true);
    setFormError("");
    setIsModalOpen(true);
  };

  const openEditModal = (item: RecurringRow) => {
    setEditingItem(item);
    setTxType(item.type);
    setName(item.name);
    setAmountDisplay(formatRupiahDigits(String(item.amount)));
    setFrequency(item.frequency);
    setNextDueDate(item.next_due_date);
    setWalletId(item.wallet_id);
    setCategoryId(item.category_id ?? "");
    setNote(item.note ?? "");
    setAutoApply(item.auto_apply);
    setApplyCurrentCycle(true);
    setFormError("");
    setIsModalOpen(true);
  };

  const handleTypeChange = (nextType: "expense" | "income") => {
    setTxType(nextType);
    const matchesNewType = categories.some((c) => c.id === categoryId && c.type === nextType);
    if (!matchesNewType) setCategoryId("");
  };

  const handleSaveSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    const parsedAmount = parseDigits(amountDisplay);
    if (!name.trim()) {
      setFormError("Nama jadwal rutin wajib diisi.");
      return;
    }
    if (parsedAmount <= 0) {
      setFormError("Nominal harus lebih dari Rp 0.");
      return;
    }
    if (!walletId) {
      setFormError("Pilih dompet terlebih dahulu.");
      return;
    }

    const fd = new FormData();
    if (editingItem) fd.append("id", editingItem.id);
    fd.append("name", name.trim());
    fd.append("type", txType);
    fd.append("amount", String(parsedAmount));
    fd.append("frequency", frequency);
    fd.append("next_due_date", nextDueDate);
    fd.append("wallet_id", walletId);
    fd.append("auto_apply", autoApply ? "true" : "false");
    fd.append("apply_current_cycle", applyCurrentCycle ? "true" : "false");
    if (categoryId) fd.append("category_id", categoryId);
    if (note.trim()) fd.append("note", note.trim());

    startSaving(async () => {
      const result = editingItem ? await updateAction(fd) : await createAction(fd);
      if (!result.ok) {
        setFormError(result.error ?? "Jadwal rutin gagal disimpan.");
        return;
      }
      setIsModalOpen(false);
      setEditingItem(null);
      if (result.autoAppliedCount && result.autoAppliedCount > 0) {
        toast.success(`Jadwal tersimpan & ${result.autoAppliedCount} transaksi langsung dicatat`);
        return;
      }
      toast.success(
        editingItem ? "Jadwal rutin berhasil diperbarui." : "Jadwal rutin baru berhasil ditambahkan.",
      );
    });
  };

  const handleApplyNow = (item: RecurringRow) => {
    const key = `apply:${item.id}`;
    setBusyKey(key);
    const fd = new FormData();
    fd.append("id", item.id);
    fd.append("transaction_date", today);

    startRowAction(async () => {
      const result = await applyAction(fd);
      setBusyKey(null);
      if (!result.ok) {
        toast.error(result.error ?? "Gagal mencatat transaksi rutin.");
        return;
      }
      toast.success(`"${item.name}" dicatat ke transaksi & jadwal maju ke periode berikutnya.`);
    });
  };

  const handleSkipCycle = (item: RecurringRow) => {
    const key = `skip:${item.id}`;
    setBusyKey(key);
    const fd = new FormData();
    fd.append("id", item.id);

    startRowAction(async () => {
      const result = await skipAction(fd);
      setBusyKey(null);
      if (!result.ok) {
        toast.error(result.error ?? "Gagal melewati periode.");
        return;
      }
      toast.success(
        result.nextDueDate
          ? `"${item.name}" dilewati. Jatuh tempo berikutnya: ${formatDate(result.nextDueDate)}.`
          : `"${item.name}" dimajukan ke periode berikutnya.`,
      );
    });
  };

  const handleToggleActive = (item: RecurringRow) => {
    const key = `toggle:${item.id}`;
    setBusyKey(key);
    const fd = new FormData();
    fd.append("id", item.id);
    fd.append("is_active", item.is_active ? "false" : "true");

    startRowAction(async () => {
      const result = await toggleAction(fd);
      setBusyKey(null);
      if (!result.ok) {
        toast.error(result.error ?? "Status jadwal gagal diubah.");
        return;
      }
      toast.success(
        item.is_active ? `"${item.name}" dijeda sementara.` : `"${item.name}" diaktifkan kembali.`,
      );
    });
  };

  const handleDeleteConfirm = () => {
    if (!itemToDelete) return;
    const fd = new FormData();
    fd.append("id", itemToDelete.id);

    startDeleting(async () => {
      const result = await deleteAction(fd);
      if (!result.ok) {
        toast.error(result.error ?? "Jadwal gagal dihapus.");
        return;
      }
      setItemToDelete(null);
      toast.success("Jadwal rutin berhasil dihapus.");
    });
  };

  return (
    <>
      <div className="space-y-5">
        {migrationRequired ? (
          <div
            className="flex items-start gap-3 rounded-xl p-4 sm:p-5 text-sm"
            style={{
              backgroundColor: "var(--lk-amber-bg)",
              border: "1px solid color-mix(in srgb, var(--lk-amber) 35%, transparent)",
              color: "var(--lk-text)",
            }}
          >
            <Database size={18} className="mt-0.5 shrink-0" style={{ color: "var(--lk-amber)" }} />
            <div className="min-w-0 space-y-1">
              <p className="font-medium">Migrasi SQL belum dijalankan di Supabase</p>
              <p className="text-xs leading-relaxed" style={{ color: "var(--lk-text-muted)" }}>
                Jalankan file{" "}
                <code className="rounded px-1.5 py-0.5 font-mono text-xs" style={{ backgroundColor: "var(--lk-surface)" }}>
                  supabase/migrations/20261127000400_receivables_and_recurring.sql
                </code>{" "}
                di Supabase SQL Editor agar fitur Tagihan &amp; Transaksi Rutin siap digunakan.
              </p>
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-stretch">
          <div className="lk-hero-balance lg:col-span-5 flex flex-col justify-between !p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--lk-hero-muted)" }}>
                Total komitmen / bulan
              </span>
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                style={{
                  backgroundColor: "var(--lk-hero-pill-bg)",
                  border: "1px solid var(--lk-hero-pill-border)",
                  color: dueSoonCount > 0 ? "var(--lk-hero-warn)" : "var(--lk-hero-accent)",
                }}
              >
                {dueSoonCount > 0 ? `${dueSoonCount} jatuh tempo` : "Terpantau"}
              </span>
            </div>
            <div className="mt-2.5 text-2xl sm:text-3xl font-bold figure text-white whitespace-nowrap">
              <CurrencyAmount amountIDR={summary.monthlyExpense} />
            </div>
            <p className="mt-1.5 text-xs" style={{ color: "var(--lk-hero-muted)" }}>
              Estimasi tagihan rutin aktif bulanan
            </p>
          </div>

          <div className="stat-card lg:col-span-4 flex flex-col justify-between">
            <span className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--lk-text-faint)" }}>
              Pemasukan rutin / bulan
            </span>
            <div className="mt-2 text-2xl font-bold figure whitespace-nowrap" style={{ color: "var(--lk-income)" }}>
              +<CurrencyAmount amountIDR={summary.monthlyIncome} />
            </div>
            <p className="mt-1 text-xs" style={{ color: "var(--lk-text-muted)" }}>
              Gaji, uang saku, atau pemasukan terjadwal
            </p>
          </div>

          <div className="stat-card lg:col-span-3 flex flex-col justify-between">
            <span className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--lk-text-faint)" }}>
              Jadwal aktif
            </span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold figure" style={{ color: "var(--lk-text)" }}>
                {summary.activeCount}
              </span>
              <span className="text-xs font-medium" style={{ color: "var(--lk-text-muted)" }}>
                jadwal berjalan
              </span>
            </div>
            <p className="mt-1 text-xs font-medium" style={{ color: dueSoonCount > 0 ? "var(--lk-amber)" : "var(--lk-income)" }}>
              {dueSoonCount > 0
                ? `${dueSoonCount} jadwal jatuh tempo <= 3 hari`
                : "Semua jadwal aman"}
            </p>
          </div>
        </div>

        <section
          className="rounded-2xl p-4 sm:p-5 shadow-xs"
          style={{ backgroundColor: "var(--lk-surface)", border: "1px solid var(--lk-border)" }}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b pb-4" style={{ borderColor: "var(--lk-border)" }}>
            <div
              className="inline-flex rounded-lg p-1 border self-start"
              style={{ backgroundColor: "var(--lk-surface-raised)", borderColor: "var(--lk-border)" }}
            >
              <button
                type="button"
                onClick={() => setFilterTab("active")}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  filterTab === "active"
                    ? "bg-[var(--lk-surface)] text-[var(--lk-text)] shadow-[0_0_0_1px_var(--lk-border-strong)]"
                    : "text-[var(--lk-text-muted)] hover:text-[var(--lk-text)]"
                }`}
              >
                Aktif ({activeItems.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab("paused")}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  filterTab === "paused"
                    ? "bg-[var(--lk-surface)] text-[var(--lk-text)] shadow-[0_0_0_1px_var(--lk-border-strong)]"
                    : "text-[var(--lk-text-muted)] hover:text-[var(--lk-text)]"
                }`}
              >
                Dijeda ({pausedItems.length})
              </button>
            </div>

            <button
              type="button"
              onClick={openCreateModal}
              disabled={migrationRequired}
              className="btn-primary inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-xs font-medium disabled:opacity-50"
            >
              <Plus size={15} />
              Tambah jadwal rutin
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {visibleItems.length === 0 ? (
              <div
                className="rounded-xl border border-dashed px-4 py-10 text-center"
                style={{ borderColor: "var(--lk-border-strong)", backgroundColor: "var(--lk-bg)" }}
              >
                <Repeat size={30} className="mx-auto mb-2.5 opacity-30" style={{ color: "var(--lk-text-muted)" }} />
                <p className="text-sm font-medium" style={{ color: "var(--lk-text)" }}>
                  {filterTab === "active" ? "Belum ada jadwal transaksi rutin" : "Tidak ada jadwal yang dijeda"}
                </p>
                <p className="mx-auto mt-1 max-w-md text-xs" style={{ color: "var(--lk-text-muted)" }}>
                  {filterTab === "active"
                    ? "Tambahkan tagihan bulanan (Spotify, Wi-Fi, kos, listrik) atau gaji rutin supaya aplikasi mengingatkanmu otomatis saat mendekati jatuh tempo."
                    : "Jadwal yang kamu jeda sementara akan tampil di sini dan bisa diaktifkan kembali kapan saja."}
                </p>
                {filterTab === "active" && !migrationRequired ? (
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="btn-secondary mt-4 inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-medium"
                    style={{ minHeight: "36px" }}
                  >
                    <Plus size={14} />
                    Buat jadwal pertama
                  </button>
                ) : null}
              </div>
            ) : (
              visibleItems.map((item) => {
                const visuals = getCategoryVisuals(item.categoryName || item.name, item.type, 16);
                const isApplying = busyKey === `apply:${item.id}`;
                const isSkipping = busyKey === `skip:${item.id}`;
                const isToggling = busyKey === `toggle:${item.id}`;
                const isRowBusy = isApplying || isSkipping || isToggling;

                return (
                  <div
                    key={item.id}
                    className="rounded-xl p-3.5 sm:p-4 transition-colors"
                    style={{
                      backgroundColor: "var(--lk-bg)",
                      border: "1px solid var(--lk-border)",
                      opacity: item.is_active ? 1 : 0.78,
                    }}
                  >
                    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${visuals.bg}`}>
                          {visuals.icon}
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h3 className="truncate text-sm font-medium" style={{ color: "var(--lk-text)" }}>
                              {item.name}
                            </h3>
                            <span
                              className="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium"
                              style={{ backgroundColor: "var(--lk-primary-dim)", color: "var(--lk-primary-light)" }}
                            >
                              {item.frequency === "weekly" ? "Mingguan" : "Bulanan"}
                            </span>
                            {item.auto_apply ? (
                              <span
                                className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium"
                                style={{ backgroundColor: "var(--lk-income-bg)", color: "var(--lk-income)" }}
                              >
                                <Zap size={10} />
                                Otomatis
                              </span>
                            ) : null}
                            {item.is_active ? renderDueBadge(item.next_due_date, today) : (
                              <span
                                className="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium"
                                style={{ backgroundColor: "var(--lk-surface)", color: "var(--lk-text-faint)" }}
                              >
                                Dijeda
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs" style={{ color: "var(--lk-text-muted)" }}>
                            <span className="inline-flex items-center gap-1">
                              <Wallet size={11} />
                              {item.walletName}
                            </span>
                            {item.categoryName ? (
                              <span>&bull; {item.categoryName}</span>
                            ) : null}
                            {item.note ? (
                              <span className="truncate max-w-[240px]">&bull; {item.note}</span>
                            ) : null}
                          </div>

                          {item.last_applied_at ? (
                            <p className="text-xs" style={{ color: "var(--lk-text-faint)" }}>
                              Terakhir dicatat: {formatDate(item.last_applied_at)}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2.5 md:justify-end shrink-0">
                        <div
                          className="text-base figure"
                          style={{ color: item.type === "income" ? "var(--lk-income)" : "var(--lk-expense)" }}
                        >
                          <CurrencyAmount
                            amountIDR={item.amount}
                            sign={item.type === "income" ? "+" : "-"}
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {item.is_active ? (
                            <>
                              {!item.auto_apply ? (
                                <button
                                  type="button"
                                  disabled={isRowBusy}
                                  onClick={() => handleApplyNow(item)}
                                  className="inline-flex min-h-[44px] md:min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-opacity hover:opacity-90 disabled:opacity-50"
                                  style={{ backgroundColor: "var(--lk-income-bg)", color: "var(--lk-income)" }}
                                >
                                  {isApplying ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />}
                                  Catat
                                </button>
                              ) : null}
                              <button
                                type="button"
                                disabled={isRowBusy}
                                onClick={() => handleSkipCycle(item)}
                                title="Lewati periode ini tanpa mencatat transaksi"
                                className="inline-flex min-h-[44px] md:min-h-[36px] items-center gap-1 rounded-lg px-3 py-2 text-xs font-medium transition-colors hover:opacity-80 disabled:opacity-50"
                                style={{ backgroundColor: "var(--lk-surface)", color: "var(--lk-text-muted)", border: "1px solid var(--lk-border)" }}
                              >
                                {isSkipping ? <Loader2 size={13} className="animate-spin" /> : <SkipForward size={13} />}
                                Lewati
                              </button>
                            </>
                          ) : null}

                          <button
                            type="button"
                            disabled={isRowBusy}
                            onClick={() => handleToggleActive(item)}
                            aria-label={item.is_active ? `Jeda ${item.name}` : `Aktifkan ${item.name}`}
                            title={item.is_active ? "Jeda sementara" : "Aktifkan kembali"}
                            className="inline-flex h-11 w-11 md:h-9 md:w-9 items-center justify-center rounded-lg transition-colors hover:opacity-80 disabled:opacity-50"
                            style={{ backgroundColor: "var(--lk-surface)", color: "var(--lk-text-muted)", border: "1px solid var(--lk-border)" }}
                          >
                            {isToggling ? (
                              <Loader2 size={15} className="animate-spin" />
                            ) : item.is_active ? (
                              <Pause size={15} />
                            ) : (
                              <Play size={15} />
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={isRowBusy}
                            onClick={() => openEditModal(item)}
                            aria-label={`Edit ${item.name}`}
                            title="Edit jadwal"
                            className="inline-flex h-11 w-11 md:h-9 md:w-9 items-center justify-center rounded-lg transition-colors hover:opacity-80 disabled:opacity-50"
                            style={{ backgroundColor: "var(--lk-surface)", color: "var(--lk-text-muted)", border: "1px solid var(--lk-border)" }}
                          >
                            <Edit2 size={15} />
                          </button>

                          <button
                            type="button"
                            disabled={isRowBusy}
                            onClick={() => setItemToDelete(item)}
                            aria-label={`Hapus ${item.name}`}
                            title="Hapus jadwal"
                            className="inline-flex h-11 w-11 md:h-9 md:w-9 items-center justify-center rounded-lg transition-colors hover:opacity-80 disabled:opacity-50"
                            style={{ backgroundColor: "var(--lk-expense-dim)", color: "var(--lk-expense)" }}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      <Dialog
        isOpen={isModalOpen}
        onClose={() => {
          if (!isSaving) setIsModalOpen(false);
        }}
        closeDisabled={isSaving}
        title={editingItem ? "Edit jadwal rutin" : "Tambah jadwal rutin"}
        description="Atur pengeluaran atau pemasukan berulang: otomatis tercatat saat jatuh tempo atau sebagai pengingat 1-klik."
      >
        {wallets.length === 0 ? (
          <div className="space-y-4">
            <p className="text-sm" style={{ color: "var(--lk-text-muted)" }}>
              Kamu perlu membuat minimal satu dompet terlebih dahulu sebelum menambah jadwal transaksi rutin.
            </p>
            <Link href="/wallets" className="btn-secondary inline-flex w-full justify-center">
              Buka halaman dompet
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSaveSubmit} className="space-y-4">
            {formError ? (
              <div
                role="alert"
                className="rounded-xl p-3 text-xs font-medium"
                style={{
                  backgroundColor: "var(--lk-expense-dim)",
                  color: "var(--lk-expense)",
                  border: "1px solid var(--lk-expense)",
                }}
              >
                {formError}
              </div>
            ) : null}

            <div
              className="grid grid-cols-2 gap-1 rounded-lg p-1"
              style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}
            >
              <button
                type="button"
                onClick={() => handleTypeChange("expense")}
                className="rounded-md py-2 text-xs font-medium transition-colors"
                style={
                  txType === "expense"
                    ? { backgroundColor: "var(--lk-surface)", color: "var(--lk-text)", boxShadow: "0 0 0 1px var(--lk-border-strong)" }
                    : { color: "var(--lk-text-muted)" }
                }
              >
                Pengeluaran / Tagihan
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange("income")}
                className="rounded-md py-2 text-xs font-medium transition-colors"
                style={
                  txType === "income"
                    ? { backgroundColor: "var(--lk-surface)", color: "var(--lk-text)", boxShadow: "0 0 0 1px var(--lk-border-strong)" }
                    : { color: "var(--lk-text-muted)" }
                }
              >
                Pemasukan Rutin
              </button>
            </div>

            <div>
              <label htmlFor="recurring-name" className="mb-1.5 block text-xs font-medium" style={{ color: "var(--lk-text)" }}>
                Nama Jadwal
              </label>
              <input
                id="recurring-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={txType === "expense" ? "Contoh: Spotify, Internet, Bayar Kos" : "Contoh: Gaji Bulanan, Uang Saku"}
                className="input-base"
                maxLength={100}
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="recurring-amount" className="mb-1.5 block text-xs font-medium" style={{ color: "var(--lk-text)" }}>
                  Nominal (Rp)
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium" style={{ color: "var(--lk-text-muted)" }}>
                    Rp
                  </span>
                  <input
                    id="recurring-amount"
                    type="text"
                    inputMode="numeric"
                    value={amountDisplay}
                    onChange={(e) => setAmountDisplay(formatRupiahDigits(e.target.value))}
                    placeholder="150.000"
                    className="input-base pl-9 figure"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium" style={{ color: "var(--lk-text)" }}>
                  Frekuensi
                </label>
                <FormSelect
                  name="frequency"
                  value={frequency}
                  onValueChange={(val) => setFrequency(val === "weekly" ? "weekly" : "monthly")}
                  options={[
                    { value: "monthly", label: "Bulanan (tiap bulan)" },
                    { value: "weekly", label: "Mingguan (tiap 7 hari)" },
                  ]}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="recurring-next-due" className="mb-1.5 block text-xs font-medium" style={{ color: "var(--lk-text)" }}>
                  Jatuh Tempo Berikutnya
                </label>
                <DateInput
                  id="recurring-next-due"
                  name="next_due_date"
                  value={nextDueDate}
                  onChange={(e) => setNextDueDate(e.target.value)}
                  className="input-base"
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium" style={{ color: "var(--lk-text)" }}>
                  Dompet
                </label>
                <FormSelect
                  name="wallet_id"
                  value={walletId}
                  onValueChange={setWalletId}
                  options={wallets.map((w) => ({ value: w.id, label: w.name }))}
                  placeholder="Pilih dompet"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium" style={{ color: "var(--lk-text)" }}>
                  Kategori (Opsional)
                </label>
                <FormSelect
                  name="category_id"
                  value={categoryId}
                  onValueChange={setCategoryId}
                  options={[
                    { value: "", label: "Tanpa kategori" },
                    ...filteredCategories.map((c) => ({ value: c.id, label: c.name })),
                  ]}
                />
              </div>

              <div>
                <label htmlFor="recurring-note" className="mb-1.5 block text-xs font-medium" style={{ color: "var(--lk-text)" }}>
                  Catatan Transaksi (Opsional)
                </label>
                <input
                  id="recurring-note"
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Default: nama jadwal"
                  className="input-base"
                  maxLength={140}
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="mb-1.5 block text-xs font-medium" style={{ color: "var(--lk-text)" }}>
                  Cara pencatatan
                </label>
                <div
                  className="grid grid-cols-2 gap-1 rounded-lg p-1"
                  style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}
                >
                  <button
                    type="button"
                    onClick={() => setAutoApply(true)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-medium transition-colors"
                    style={
                      autoApply
                        ? { backgroundColor: "var(--lk-surface)", color: "var(--lk-text)", boxShadow: "0 0 0 1px var(--lk-border-strong)" }
                        : { color: "var(--lk-text-muted)" }
                    }
                  >
                    <Zap size={12} />
                    Catat otomatis
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoApply(false)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-medium transition-colors"
                    style={
                      !autoApply
                        ? { backgroundColor: "var(--lk-surface)", color: "var(--lk-text)", boxShadow: "0 0 0 1px var(--lk-border-strong)" }
                        : { color: "var(--lk-text-muted)" }
                    }
                  >
                    <BellRing size={12} />
                    Pengingat saja
                  </button>
                </div>
                <p className="mt-1.5 text-xs" style={{ color: "var(--lk-text-muted)" }}>
                  {autoApply
                    ? "Otomatis mencatat transaksi & memotong/menambah saldo dompet saat jatuh tempo."
                    : "Tampil di Ringkasan agar kamu bisa catat 1-klik saat jatuh tempo."}
                </p>
              </div>

              {autoApply && isDueOnOrBeforeToday ? (
                <label
                  className="flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition-colors"
                  style={{
                    backgroundColor: "var(--lk-primary-dim)",
                    borderColor: "color-mix(in srgb, var(--lk-primary) 26%, var(--lk-border))",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={applyCurrentCycle}
                    onChange={(e) => setApplyCurrentCycle(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[var(--lk-primary)]"
                  />
                  <span className="min-w-0 flex-1 text-xs leading-relaxed" style={{ color: "var(--lk-text)" }}>
                    <span className="block font-medium">Catat transaksi periode ini sekarang</span>
                    <span className="mt-0.5 block" style={{ color: "var(--lk-text-muted)" }}>
                      {applyCurrentCycle
                        ? `Periode ${formatDate(nextDueDate)} langsung tercatat; jadwal otomatis berikutnya ${formatDate(nextFutureCycle)}.`
                        : `Periode ${formatDate(nextDueDate)} dilewati; jadwal otomatis dimulai ${formatDate(nextFutureCycle)}.`}
                    </span>
                  </span>
                </label>
              ) : null}
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                disabled={isSaving}
                className="btn-secondary flex-1"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="btn-primary inline-flex flex-1 items-center justify-center gap-2"
              >
                {isSaving ? <Loader2 size={15} className="animate-spin" /> : null}
                {isSaving ? "Menyimpan..." : editingItem ? "Simpan perubahan" : "Simpan jadwal"}
              </button>
            </div>
          </form>
        )}
      </Dialog>

      <ConfirmationModal
        isOpen={Boolean(itemToDelete)}
        onClose={() => {
          if (!isDeleting) setItemToDelete(null);
        }}
        closeDisabled={isDeleting}
        title="Hapus jadwal rutin"
        description={`Hapus jadwal "${itemToDelete?.name ?? ""}"?`}
        icon={
          <div
            className="flex h-12 w-12 items-center justify-center rounded-full"
            style={{ backgroundColor: "var(--lk-expense-dim)", color: "var(--lk-expense)" }}
          >
            <Trash2 size={22} />
          </div>
        }
      >
        <p className="mb-5 text-xs leading-relaxed" style={{ color: "var(--lk-text-muted)" }}>
          Transaksi yang sudah pernah dicatat sebelumnya <strong>tidak</strong> akan terhapus.
        </p>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => setItemToDelete(null)}
            disabled={isDeleting}
            className="btn-secondary flex-1"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleDeleteConfirm}
            disabled={isDeleting}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-85 disabled:opacity-50"
            style={{ backgroundColor: "var(--lk-expense)" }}
          >
            {isDeleting ? <Loader2 size={15} className="animate-spin" /> : null}
            {isDeleting ? "Menghapus..." : "Hapus"}
          </button>
        </div>
      </ConfirmationModal>
    </>
  );
}

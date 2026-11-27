"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Database,
  HandCoins,
  Loader2,
  Plus,
  Trash2,
  Wallet,
} from "lucide-react";
import Dialog from "@/components/ui/dialog";
import ConfirmationModal from "@/components/ui/confirmation-modal";
import FormSelect from "@/components/ui/form-select";
import DateInput from "@/components/ui/date-input";
import CurrencyAmount from "@/components/ui/currency-amount";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import {
  getReceivableProgressPct,
  getReceivableRemaining,
  summarizeReceivables,
} from "@/lib/receivables/summary";
import type { ReceivableActionResult } from "@/app/(app)/wallets/receivable-actions";

export type ReceivableItem = {
  id: string;
  receivable_wallet_id: string;
  counterparty_name: string;
  amount: number;
  paid_amount: number;
  status: "open" | "settled";
  due_date: string | null;
  note: string | null;
  settled_at: string | null;
  created_at: string;
};

type WalletOption = {
  id: string;
  name: string;
  type: string;
  balance: number;
};

type ReceivablesPanelProps = {
  receivables: ReceivableItem[];
  wallets: WalletOption[];
  receivableWalletTotalBalance: number;
  today: string;
  migrationRequired?: boolean;
  createAction: (formData: FormData) => Promise<ReceivableActionResult>;
  settleAction: (formData: FormData) => Promise<ReceivableActionResult>;
  deleteAction: (formData: FormData) => Promise<ReceivableActionResult>;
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

export default function ReceivablesPanel({
  receivables,
  wallets,
  receivableWalletTotalBalance,
  today,
  migrationRequired = false,
  createAction,
  settleAction,
  deleteAction,
}: ReceivablesPanelProps) {
  const [filterTab, setFilterTab] = useState<"open" | "settled">("open");

  // Create modal state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [counterpartyName, setCounterpartyName] = useState("");
  const [amountDisplay, setAmountDisplay] = useState("");
  const [receivableWalletId, setReceivableWalletId] = useState("");
  const [transferNow, setTransferNow] = useState(true);
  const [sourceWalletId, setSourceWalletId] = useState("");
  const [txDate, setTxDate] = useState(today);
  const [dueDate, setDueDate] = useState("");
  const [note, setNote] = useState("");
  const [createError, setCreateError] = useState("");
  const [isCreating, startCreating] = useTransition();

  // Settle modal state
  const [settlingItem, setSettlingItem] = useState<ReceivableItem | null>(null);
  const [destWalletId, setDestWalletId] = useState("");
  const [payAmountDisplay, setPayAmountDisplay] = useState("");
  const [settleDate, setSettleDate] = useState(today);
  const [settleError, setSettleError] = useState("");
  const [isSettling, startSettling] = useTransition();

  // Delete confirmation state
  const [itemToDelete, setItemToDelete] = useState<ReceivableItem | null>(null);
  const [isDeleting, startDeleting] = useTransition();

  const receivableWallets = useMemo(
    () => wallets.filter((w) => w.type === "receivable"),
    [wallets],
  );

  const liquidWallets = useMemo(
    () => wallets.filter((w) => w.type !== "receivable"),
    [wallets],
  );

  const walletNameMap = useMemo(
    () => new Map(wallets.map((w) => [w.id, w.name])),
    [wallets],
  );

  const summary = useMemo(
    () => summarizeReceivables(receivables, receivableWalletTotalBalance),
    [receivables, receivableWalletTotalBalance],
  );

  const visibleItems = useMemo(
    () => receivables.filter((item) => item.status === filterTab),
    [receivables, filterTab],
  );

  const openCreateModal = () => {
    const defaultRecWallet = receivableWallets[0]?.id ?? "";
    const defaultSrcWallet = liquidWallets[0]?.id ?? "";
    setCounterpartyName("");
    setAmountDisplay("");
    setReceivableWalletId(defaultRecWallet);
    setSourceWalletId(defaultSrcWallet);
    // If there is existing untracked balance, default transferNow off only if no liquid wallet exists
    setTransferNow(liquidWallets.length > 0 && summary.untrackedBalance <= 0);
    setTxDate(today);
    setDueDate("");
    setNote("");
    setCreateError("");
    setIsCreateOpen(true);
  };

  const openSettleModal = (item: ReceivableItem) => {
    const remaining = getReceivableRemaining(item);
    const preferredDest =
      liquidWallets.find((w) => w.type === "bank")?.id ??
      liquidWallets[0]?.id ??
      wallets.find((w) => w.id !== item.receivable_wallet_id)?.id ??
      "";
    setSettlingItem(item);
    setDestWalletId(preferredDest);
    setPayAmountDisplay(formatRupiahDigits(String(remaining)));
    setSettleDate(today);
    setSettleError("");
  };

  const handleCreateSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreateError("");
    const rawAmount = parseDigits(amountDisplay);
    if (!counterpartyName.trim()) {
      setCreateError("Nama peminjam atau pihak wajib diisi.");
      return;
    }
    if (rawAmount <= 0) {
      setCreateError("Nominal piutang harus lebih dari Rp 0.");
      return;
    }
    if (!receivableWalletId) {
      setCreateError("Buat dompet bertipe Saldo Tertahan / Piutang terlebih dahulu.");
      return;
    }
    if (transferNow && !sourceWalletId) {
      setCreateError("Pilih dompet sumber untuk memindahkan saldo.");
      return;
    }

    const fd = new FormData();
    fd.append("receivable_wallet_id", receivableWalletId);
    fd.append("counterparty_name", counterpartyName.trim());
    fd.append("amount", String(rawAmount));
    fd.append("transfer_now", transferNow ? "on" : "off");
    if (transferNow) {
      fd.append("source_wallet_id", sourceWalletId);
      fd.append("transaction_date", txDate);
    }
    if (dueDate) fd.append("due_date", dueDate);
    if (note.trim()) fd.append("note", note.trim());

    startCreating(async () => {
      const result = await createAction(fd);
      if (!result.ok) {
        setCreateError(result.error ?? "Gagal mencatat piutang.");
        return;
      }
      setIsCreateOpen(false);
      setFilterTab("open");
      toast.success(
        transferNow
          ? "Piutang dicatat & saldo berhasil dipindahkan."
          : "Catatan piutang berhasil ditambahkan.",
      );
    });
  };

  const handleSettleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!settlingItem) return;
    setSettleError("");

    const remaining = getReceivableRemaining(settlingItem);
    const payAmount = parseDigits(payAmountDisplay);
    if (!destWalletId) {
      setSettleError("Pilih dompet tujuan pengembalian.");
      return;
    }
    if (payAmount <= 0) {
      setSettleError("Nominal pelunasan harus lebih dari Rp 0.");
      return;
    }
    if (payAmount > remaining) {
      setSettleError(`Nominal pelunasan melebihi sisa piutang (${formatRupiah(remaining)}).`);
      return;
    }

    const fd = new FormData();
    fd.append("receivable_id", settlingItem.id);
    fd.append("destination_wallet_id", destWalletId);
    fd.append("pay_amount", String(payAmount));
    fd.append("transaction_date", settleDate);

    const isFull = payAmount >= remaining;

    startSettling(async () => {
      const result = await settleAction(fd);
      if (!result.ok) {
        setSettleError(result.error ?? "Pelunasan piutang gagal diproses.");
        return;
      }
      setSettlingItem(null);
      toast.success(
        isFull
          ? "Piutang ditandai lunas & saldo kembali ke dompet tujuan."
          : "Cicilan piutang berhasil dicatat & saldo dikembalikan.",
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
        toast.error(result.error ?? "Catatan piutang gagal dihapus.");
        return;
      }
      setItemToDelete(null);
      toast.success("Catatan piutang berhasil dihapus.");
    });
  };

  const settlingRemaining = settlingItem ? getReceivableRemaining(settlingItem) : 0;
  const parsedPayAmount = parseDigits(payAmountDisplay);
  const isPartialPay = parsedPayAmount > 0 && parsedPayAmount < settlingRemaining;

  const destinationWalletOptions = useMemo(() => {
    if (!settlingItem) return [];
    return wallets
      .filter((w) => w.id !== settlingItem.receivable_wallet_id)
      .map((w) => ({
        value: w.id,
        label: `${w.name} (${formatRupiah(w.balance)})`,
      }));
  }, [wallets, settlingItem]);

  return (
    <>
      <section
        className="mt-6 rounded-2xl p-4 sm:p-5 shadow-xs"
        style={{ backgroundColor: "var(--lk-surface)", border: "1px solid var(--lk-border)" }}
        aria-labelledby="receivables-panel-title"
      >
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: "var(--lk-amber-bg)", color: "var(--lk-amber)" }}
            >
              <HandCoins size={19} strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <h2
                id="receivables-panel-title"
                className="text-base font-bold tracking-tight"
                style={{ color: "var(--lk-text)" }}
              >
                Pelacak Piutang &amp; Saldo Tertahan
              </h2>
              <p className="mt-0.5 text-xs" style={{ color: "var(--lk-text-muted)" }}>
                Rinci siapa yang belum bayar dan lunasi 1-klik kembali ke dompet utama tanpa mengganggu laporan belanja.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            disabled={migrationRequired}
            className="btn-primary inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold disabled:opacity-50"
          >
            <Plus size={15} />
            Catat Piutang
          </button>
        </div>

        {/* Migration Notice */}
        {migrationRequired ? (
          <div
            className="mt-4 flex items-start gap-3 rounded-xl p-4 text-xs"
            style={{
              backgroundColor: "var(--lk-amber-bg)",
              border: "1px solid color-mix(in srgb, var(--lk-amber) 35%, transparent)",
              color: "var(--lk-text)",
            }}
          >
            <Database size={16} className="mt-0.5 shrink-0" style={{ color: "var(--lk-amber)" }} />
            <div className="min-w-0 space-y-1">
              <p className="font-semibold">Migrasi SQL belum dijalankan di Supabase</p>
              <p style={{ color: "var(--lk-text-muted)" }}>
                Jalankan file{" "}
                <code className="rounded px-1.5 py-0.5 font-mono text-[11px]" style={{ backgroundColor: "var(--lk-surface)" }}>
                  supabase/migrations/20261127000400_receivables_and_recurring.sql
                </code>{" "}
                di Supabase SQL Editor untuk mengaktifkan Pelacak Piutang &amp; Transaksi Rutin.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Summary Strip */}
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div
                className="rounded-xl p-3.5"
                style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}
              >
                <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--lk-text-muted)" }}>
                  Belum Lunas ({summary.openCount})
                </span>
                <div className="mt-1 text-lg font-bold tabular-nums" style={{ color: "var(--lk-amber)" }}>
                  <CurrencyAmount amountIDR={summary.totalOpenRemaining} />
                </div>
              </div>

              <div
                className="rounded-xl p-3.5"
                style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}
              >
                <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--lk-text-muted)" }}>
                  Saldo Dompet Tertahan
                </span>
                <div className="mt-1 text-lg font-bold tabular-nums" style={{ color: "var(--lk-text)" }}>
                  <CurrencyAmount amountIDR={receivableWalletTotalBalance} />
                </div>
              </div>

              <div
                className="rounded-xl p-3.5"
                style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}
              >
                <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--lk-text-muted)" }}>
                  Sudah Dilunasi ({summary.settledCount})
                </span>
                <div className="mt-1 text-lg font-bold tabular-nums" style={{ color: "var(--lk-income)" }}>
                  <CurrencyAmount amountIDR={summary.totalSettledAmount} />
                </div>
              </div>
            </div>

            {/* Untracked balance gentle hint */}
            {summary.untrackedBalance > 0 && receivableWallets.length > 0 ? (
              <div
                className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs"
                style={{
                  backgroundColor: "var(--lk-amber-bg)",
                  border: "1px solid color-mix(in srgb, var(--lk-amber) 25%, transparent)",
                  color: "var(--lk-text)",
                }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <AlertCircle size={15} className="shrink-0" style={{ color: "var(--lk-amber)" }} />
                  <span>
                    Ada <strong className="tabular-nums">{formatRupiah(summary.untrackedBalance)}</strong> di dompet Saldo Tertahan yang belum dirinci per peminjam.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="shrink-0 font-semibold underline underline-offset-4 hover:opacity-80"
                  style={{ color: "var(--lk-amber)" }}
                >
                  Rinci sekarang
                </button>
              </div>
            ) : null}

            {/* Filter Tabs */}
            <div className="mt-4 flex items-center gap-2 border-b pb-3" style={{ borderColor: "var(--lk-border)" }}>
              <button
                type="button"
                onClick={() => setFilterTab("open")}
                className="rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors"
                style={
                  filterTab === "open"
                    ? { backgroundColor: "var(--lk-primary-dim)", color: "var(--lk-primary-light)" }
                    : { backgroundColor: "transparent", color: "var(--lk-text-muted)" }
                }
              >
                Belum Lunas ({summary.openCount})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab("settled")}
                className="rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors"
                style={
                  filterTab === "settled"
                    ? { backgroundColor: "var(--lk-primary-dim)", color: "var(--lk-primary-light)" }
                    : { backgroundColor: "transparent", color: "var(--lk-text-muted)" }
                }
              >
                Sudah Lunas ({summary.settledCount})
              </button>
            </div>

            {/* List */}
            <div className="mt-3 space-y-2.5">
              {visibleItems.length === 0 ? (
                <div
                  className="rounded-xl border border-dashed px-4 py-8 text-center"
                  style={{ borderColor: "var(--lk-border-strong)", backgroundColor: "var(--lk-bg)" }}
                >
                  <HandCoins size={28} className="mx-auto mb-2 opacity-30" style={{ color: "var(--lk-text-muted)" }} />
                  <p className="text-sm font-semibold" style={{ color: "var(--lk-text)" }}>
                    {filterTab === "open" ? "Tidak ada piutang aktif" : "Belum ada piutang yang lunas"}
                  </p>
                  <p className="mx-auto mt-1 max-w-sm text-xs" style={{ color: "var(--lk-text-muted)" }}>
                    {filterTab === "open"
                      ? receivableWallets.length === 0
                        ? "Buat dulu dompet bertipe Saldo Tertahan / Piutang di atas, lalu catat rincian piutang di sini."
                        : "Catat dana titipan, talangan, atau pinjaman teman agar bisa kamu lunasi 1-klik saat uang kembali."
                      : "Piutang yang sudah kamu tandai lunas akan tampil rapi sebagai riwayat di sini."}
                  </p>
                </div>
              ) : (
                visibleItems.map((item) => {
                  const remaining = getReceivableRemaining(item);
                  const progressPct = getReceivableProgressPct(item);
                  const walletLabel = walletNameMap.get(item.receivable_wallet_id) ?? "Saldo Tertahan";
                  const isOverdue = Boolean(item.status === "open" && item.due_date && item.due_date < today);
                  const isDueToday = Boolean(item.status === "open" && item.due_date && item.due_date === today);

                  return (
                    <div
                      key={item.id}
                      className="rounded-xl p-3.5 transition-colors"
                      style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-sm font-semibold" style={{ color: "var(--lk-text)" }}>
                              {item.counterparty_name}
                            </span>
                            <span
                              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                              style={{ backgroundColor: "var(--lk-surface)", color: "var(--lk-text-muted)", border: "1px solid var(--lk-border)" }}
                            >
                              <Wallet size={10} />
                              {walletLabel}
                            </span>
                            {item.status === "settled" ? (
                              <span
                                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                                style={{ backgroundColor: "var(--lk-income-bg)", color: "var(--lk-income)" }}
                              >
                                <CheckCircle2 size={10} />
                                Lunas
                              </span>
                            ) : item.due_date ? (
                              <span
                                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                                style={
                                  isOverdue
                                    ? { backgroundColor: "var(--lk-expense-dim)", color: "var(--lk-expense)" }
                                    : isDueToday
                                      ? { backgroundColor: "var(--lk-amber-bg)", color: "var(--lk-amber)" }
                                      : { backgroundColor: "var(--lk-surface)", color: "var(--lk-text-muted)" }
                                }
                              >
                                <CalendarClock size={10} />
                                {isOverdue
                                  ? `Lewat tempo (${formatDate(item.due_date)})`
                                  : isDueToday
                                    ? "Jatuh tempo hari ini"
                                    : `Tempo ${formatDate(item.due_date)}`}
                              </span>
                            ) : null}
                          </div>

                          {item.note ? (
                            <p className="truncate text-xs" style={{ color: "var(--lk-text-muted)" }}>
                              {item.note}
                            </p>
                          ) : null}

                          {item.status === "open" && item.paid_amount > 0 ? (
                            <div className="pt-1 max-w-xs">
                              <div className="mb-1 flex items-center justify-between text-[11px] tabular-nums" style={{ color: "var(--lk-text-muted)" }}>
                                <span>Terbayar {progressPct}%</span>
                                <span>
                                  <CurrencyAmount amountIDR={item.paid_amount} /> / <CurrencyAmount amountIDR={item.amount} />
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: "var(--lk-border)" }}>
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{ width: `${progressPct}%`, backgroundColor: "var(--lk-income)" }}
                                />
                              </div>
                            </div>
                          ) : null}

                          {item.status === "settled" && item.settled_at ? (
                            <p className="text-[11px]" style={{ color: "var(--lk-text-faint)" }}>
                              Dilunasi pada {formatDate(item.settled_at)}
                            </p>
                          ) : null}
                        </div>

                        <div className="flex items-center justify-between gap-2 sm:justify-end shrink-0">
                          <div className="text-left sm:text-right">
                            <span className="block text-[10px] font-medium uppercase tracking-wider" style={{ color: "var(--lk-text-faint)" }}>
                              {item.status === "open" ? "Sisa" : "Total"}
                            </span>
                            <div
                              className="text-sm sm:text-base font-bold tabular-nums"
                              style={{ color: item.status === "open" ? "var(--lk-amber)" : "var(--lk-income)" }}
                            >
                              <CurrencyAmount amountIDR={item.status === "open" ? remaining : item.amount} />
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {item.status === "open" ? (
                              <button
                                type="button"
                                onClick={() => openSettleModal(item)}
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90"
                                style={{ backgroundColor: "var(--lk-income-bg)", color: "var(--lk-income)" }}
                              >
                                <CheckCircle2 size={14} />
                                Tandai Lunas
                              </button>
                            ) : null}

                            <button
                              type="button"
                              onClick={() => setItemToDelete(item)}
                              aria-label={`Hapus catatan piutang ${item.counterparty_name}`}
                              title="Hapus catatan"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-xl transition-colors hover:opacity-80"
                              style={{ backgroundColor: "var(--lk-surface)", color: "var(--lk-text-muted)", border: "1px solid var(--lk-border)" }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}
      </section>

      {/* Modal: Catat Piutang Baru */}
      <Dialog
        isOpen={isCreateOpen}
        onClose={() => {
          if (!isCreating) setIsCreateOpen(false);
        }}
        closeDisabled={isCreating}
        title="Catat Piutang / Saldo Tertahan"
        description="Catat dana yang dipinjamkan, talangan, atau titipan yang menunggu dikembalikan."
      >
        {receivableWallets.length === 0 ? (
          <div className="space-y-4">
            <div
              className="rounded-xl p-4 text-sm"
              style={{ backgroundColor: "var(--lk-amber-bg)", color: "var(--lk-text)" }}
            >
              Kamu belum memiliki dompet bertipe <strong>Saldo Tertahan / Piutang</strong>. Buat dompet tersebut dulu lewat tombol <strong>+ Tambah Dompet</strong> di bagian atas halaman ini.
            </div>
            <button type="button" onClick={() => setIsCreateOpen(false)} className="btn-secondary w-full">
              Mengerti
            </button>
          </div>
        ) : (
          <form onSubmit={handleCreateSubmit} className="space-y-4">
            {createError ? (
              <div
                role="alert"
                className="rounded-xl p-3 text-xs font-medium"
                style={{
                  backgroundColor: "var(--lk-expense-dim)",
                  color: "var(--lk-expense)",
                  border: "1px solid var(--lk-expense)",
                }}
              >
                {createError}
              </div>
            ) : null}

            <div>
              <label htmlFor="rec-counterparty" className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--lk-text)" }}>
                Nama Peminjam / Pihak
              </label>
              <input
                id="rec-counterparty"
                type="text"
                value={counterpartyName}
                onChange={(e) => setCounterpartyName(e.target.value)}
                placeholder="Contoh: Budi, Talangan Makan Tim, Refund"
                className="input-base"
                maxLength={100}
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="rec-amount" className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--lk-text)" }}>
                  Nominal (Rp)
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold" style={{ color: "var(--lk-text-muted)" }}>
                    Rp
                  </span>
                  <input
                    id="rec-amount"
                    type="text"
                    inputMode="numeric"
                    value={amountDisplay}
                    onChange={(e) => setAmountDisplay(formatRupiahDigits(e.target.value))}
                    placeholder="90.000"
                    className="input-base pl-9 font-bold tabular-nums"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--lk-text)" }}>
                  Dompet Saldo Tertahan
                </label>
                <FormSelect
                  name="receivable_wallet_id"
                  value={receivableWalletId}
                  onValueChange={setReceivableWalletId}
                  options={receivableWallets.map((w) => ({
                    value: w.id,
                    label: w.name,
                  }))}
                  required
                />
              </div>
            </div>

            {/* Toggle transfer now */}
            <div
              className="rounded-xl p-3.5"
              style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <label htmlFor="rec-transfer-now" className="block cursor-pointer text-xs font-semibold" style={{ color: "var(--lk-text)" }}>
                    Pindahkan saldo sekarang dari dompet lain
                  </label>
                  <p className="mt-0.5 text-[11px]" style={{ color: "var(--lk-text-muted)" }}>
                    Aktifkan untuk piutang baru (otomatis catat transfer). Matikan jika hanya merinci saldo tertahan yang sudah ada.
                  </p>
                </div>
                <label className="relative mt-0.5 inline-flex shrink-0 cursor-pointer items-center">
                  <input
                    id="rec-transfer-now"
                    type="checkbox"
                    className="peer sr-only"
                    checked={transferNow}
                    disabled={liquidWallets.length === 0}
                    onChange={(e) => setTransferNow(e.target.checked)}
                  />
                  <div className="h-6 w-11 rounded-full bg-slate-200 transition-colors after:absolute after:left-[2px] after:top-[2px] after:h-5 after:w-5 after:rounded-full after:border after:border-slate-300 after:bg-white after:transition-all after:content-[''] peer-checked:bg-emerald-600 peer-checked:after:translate-x-full peer-checked:after:border-white dark:bg-slate-700" />
                </label>
              </div>

              {transferNow && liquidWallets.length > 0 ? (
                <div className="mt-3.5 grid grid-cols-1 gap-3 border-t pt-3.5 sm:grid-cols-2" style={{ borderColor: "var(--lk-border)" }}>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--lk-text)" }}>
                      Dompet Sumber Dana
                    </label>
                    <FormSelect
                      name="source_wallet_id"
                      value={sourceWalletId}
                      onValueChange={setSourceWalletId}
                      options={liquidWallets.map((w) => ({
                        value: w.id,
                        label: `${w.name} (${formatRupiah(w.balance)})`,
                      }))}
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="rec-tx-date" className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--lk-text)" }}>
                      Tanggal Transfer
                    </label>
                    <DateInput
                      id="rec-tx-date"
                      name="transaction_date"
                      value={txDate}
                      onChange={(e) => setTxDate(e.target.value)}
                      className="input-base"
                      required
                    />
                  </div>
                </div>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="rec-due-date" className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--lk-text)" }}>
                  Target Kembali (Opsional)
                </label>
                <DateInput
                  id="rec-due-date"
                  name="due_date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="input-base"
                  ariaLabel="Target tanggal kembali"
                />
              </div>

              <div>
                <label htmlFor="rec-note" className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--lk-text)" }}>
                  Catatan (Opsional)
                </label>
                <input
                  id="rec-note"
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: Patungan futsal"
                  className="input-base"
                  maxLength={140}
                />
              </div>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                disabled={isCreating}
                className="btn-secondary flex-1"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isCreating}
                className="btn-primary inline-flex flex-1 items-center justify-center gap-2"
              >
                {isCreating ? <Loader2 size={15} className="animate-spin" /> : null}
                {isCreating ? "Menyimpan..." : "Simpan Piutang"}
              </button>
            </div>
          </form>
        )}
      </Dialog>

      {/* Modal: Tandai Lunas / Cicilan */}
      <Dialog
        isOpen={Boolean(settlingItem)}
        onClose={() => {
          if (!isSettling) setSettlingItem(null);
        }}
        closeDisabled={isSettling}
        title="Lunasi Piutang"
        description={
          settlingItem
            ? `Pengembalian dana dari ${settlingItem.counterparty_name}. Sisa piutang saat ini ${formatRupiah(settlingRemaining)}.`
            : undefined
        }
      >
        {settlingItem ? (
          <form onSubmit={handleSettleSubmit} className="space-y-4">
            {settleError ? (
              <div
                role="alert"
                className="rounded-xl p-3 text-xs font-medium"
                style={{
                  backgroundColor: "var(--lk-expense-dim)",
                  color: "var(--lk-expense)",
                  border: "1px solid var(--lk-expense)",
                }}
              >
                {settleError}
              </div>
            ) : null}

            <div>
              <label className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--lk-text)" }}>
                Masuk ke Dompet Tujuan
              </label>
              <FormSelect
                name="destination_wallet_id"
                value={destWalletId}
                onValueChange={setDestWalletId}
                options={destinationWalletOptions}
                placeholder="Pilih dompet tujuan"
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="settle-amount" className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--lk-text)" }}>
                  Nominal Diterima (Rp)
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold" style={{ color: "var(--lk-text-muted)" }}>
                    Rp
                  </span>
                  <input
                    id="settle-amount"
                    type="text"
                    inputMode="numeric"
                    value={payAmountDisplay}
                    onChange={(e) => setPayAmountDisplay(formatRupiahDigits(e.target.value))}
                    className="input-base pl-9 font-bold tabular-nums"
                    required
                  />
                </div>
                <p className="mt-1 text-[11px]" style={{ color: "var(--lk-text-muted)" }}>
                  {isPartialPay
                    ? `Cicilan — sisa ${formatRupiah(settlingRemaining - parsedPayAmount)}`
                    : "Bisa diubah jika dibayar sebagian (cicil)."}
                </p>
              </div>

              <div>
                <label htmlFor="settle-date" className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--lk-text)" }}>
                  Tanggal Diterima
                </label>
                <DateInput
                  id="settle-date"
                  name="transaction_date"
                  value={settleDate}
                  onChange={(e) => setSettleDate(e.target.value)}
                  className="input-base"
                  required
                />
              </div>
            </div>

            <p className="ui-alert text-xs">
              Saldo otomatis dipindahkan (transfer) dari dompet tertahan ke dompet tujuan tanpa tercatat sebagai pemasukan baru.
            </p>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setSettlingItem(null)}
                disabled={isSettling}
                className="btn-secondary flex-1"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSettling || destinationWalletOptions.length === 0}
                className="btn-primary inline-flex flex-1 items-center justify-center gap-2"
              >
                {isSettling ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
                {isSettling ? "Memproses..." : isPartialPay ? "Catat Cicilan" : "Konfirmasi Lunas"}
              </button>
            </div>
          </form>
        ) : null}
      </Dialog>

      {/* Confirmation: Hapus Catatan Piutang */}
      <ConfirmationModal
        isOpen={Boolean(itemToDelete)}
        onClose={() => {
          if (!isDeleting) setItemToDelete(null);
        }}
        closeDisabled={isDeleting}
        title="Hapus Catatan Piutang"
        description={`Hapus "${itemToDelete?.counterparty_name ?? ""}" dari daftar pelacak piutang?`}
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
          Menghapus catatan ini hanya menghapus item dari daftar pelacak piutang dan <strong>tidak</strong> mengubah riwayat transaksi transfer yang sudah tersimpan.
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
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-85 disabled:opacity-50"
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

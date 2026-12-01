"use client";

import { useState, useMemo } from "react";
import Dialog from "@/components/ui/dialog";
import FormSelect from "@/components/ui/form-select";
import SubmitButton from "@/components/ui/submit-button";
import CurrencyAmount from "@/components/ui/currency-amount";
import Link from "next/link";
import { Plus, Edit2, Trash2, Wallet, Landmark, HandCoins, ArrowRightLeft, SlidersHorizontal, ChevronRight } from "lucide-react";
import ConfirmationModal from "@/components/ui/confirmation-modal";

type WalletRow = {
  id: string;
  name: string;
  type: string;
  usageCount: number;
  monthlyCount?: number;
  balance: number;
  is_rollover_enabled: boolean;
  admin_fee_amount: number;
};

type WalletManagerProps = {
  wallets: WalletRow[];
  isCurrentMonth?: boolean;
  createAction: (formData: FormData) => Promise<void>;
  editAction: (formData: FormData) => Promise<void>;
  deleteAction: (formData: FormData) => Promise<void>;
  adjustAction: (formData: FormData) => Promise<void>;
};

const WALLET_TYPES = [
  { value: "cash", label: "Tunai" },
  { value: "bank", label: "Bank dan e-wallet" },
  { value: "receivable", label: "Saldo tertahan / piutang" },
];

function getWalletIcon(type: string) {
  switch (type) {
    case "cash":
      return <Wallet size={20} className="text-[var(--lk-text-muted)]" />;
    case "bank":
      return <Landmark size={20} className="text-[var(--lk-text-muted)]" />;
    case "receivable":
      return <HandCoins size={20} className="text-[var(--lk-text-muted)]" />;
    default:
      return <Wallet size={20} className="text-[var(--lk-text-muted)]" />;
  }
}

function formatRupiahInput(value: string) {
  const sign = value.startsWith("-") ? "-" : "";
  const numeric = value.replace(/\D/g, "");
  if (!numeric) return sign;
  return sign + new Intl.NumberFormat("id-ID").format(Number(numeric));
}

export default function WalletManager({ wallets, isCurrentMonth = true, createAction, editAction, deleteAction, adjustAction }: WalletManagerProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<WalletRow | null>(null);
  const [walletToDelete, setWalletToDelete] = useState<WalletRow | null>(null);
  
  // Adjust balance modal states
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [walletToAdjust, setWalletToAdjust] = useState<WalletRow | null>(null);
  const [adjustAmountDisplay, setAdjustAmountDisplay] = useState("");
  
  const [isRolloverEnabled, setIsRolloverEnabled] = useState(false);
  
  const [errorMsg, setErrorMsg] = useState("");

  const groupedWallets = useMemo(() => {
    const groups: Record<string, WalletRow[]> = {
      cash: [],
      bank: [],
      receivable: [],
      other: [],
    };
    wallets.forEach((w) => {
      if (w.type === "cash" || w.type === "bank" || w.type === "receivable") {
        groups[w.type].push(w);
      } else {
        groups.other.push(w);
      }
    });
    return groups;
  }, [wallets]);

  const totalBalance = useMemo(() => {
    return wallets.reduce((acc, w) => acc + (Number(w.balance) || 0), 0);
  }, [wallets]);

  const allocationSummary = useMemo(() => {
    const totals = { cash: 0, bank: 0, receivable: 0 };
    wallets.forEach((w) => {
      const val = Number(w.balance) || 0;
      if (w.type === "cash") totals.cash += val;
      else if (w.type === "receivable") totals.receivable += val;
      else totals.bank += val;
    });
    const positiveSum =
      Math.max(0, totals.cash) + Math.max(0, totals.bank) + Math.max(0, totals.receivable);
    return {
      totals,
      positiveSum,
      cashPct: positiveSum > 0 ? (Math.max(0, totals.cash) / positiveSum) * 100 : 0,
      bankPct: positiveSum > 0 ? (Math.max(0, totals.bank) / positiveSum) * 100 : 0,
      receivablePct: positiveSum > 0 ? (Math.max(0, totals.receivable) / positiveSum) * 100 : 0,
    };
  }, [wallets]);

  const openCreateModal = () => {
    setEditingWallet(null);
    setIsRolloverEnabled(false);
    setErrorMsg("");
    setIsModalOpen(true);
  };

  const openEditModal = (wallet: WalletRow) => {
    setEditingWallet(wallet);
    setIsRolloverEnabled(wallet.is_rollover_enabled);
    setErrorMsg("");
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingWallet(null);
    setErrorMsg("");
  };

  const openAdjustModal = (wallet: WalletRow) => {
    setWalletToAdjust(wallet);
    setAdjustAmountDisplay(formatRupiahInput(String(wallet.balance)));
    setErrorMsg("");
    setIsAdjustModalOpen(true);
  };

  const closeAdjustModal = () => {
    setIsAdjustModalOpen(false);
    setWalletToAdjust(null);
    setErrorMsg("");
  };

  const handleSubmit = async (formData: FormData) => {
    setErrorMsg("");
    try {
      if (editingWallet) {
        formData.append("id", editingWallet.id);
        await editAction(formData);
      } else {
        await createAction(formData);
      }
      closeModal();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Terjadi kesalahan";
      setErrorMsg(message);
    }
  };

  const handleAdjustSubmit = async (formData: FormData) => {
    setErrorMsg("");
    try {
      if (walletToAdjust) {
        formData.append("id", walletToAdjust.id);
        await adjustAction(formData);
      }
      closeAdjustModal();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Terjadi kesalahan";
      setErrorMsg(message);
    }
  };

  const renderWalletList = (title: string, list: WalletRow[]) => {
    if (list.length === 0) return null;
    return (
      <div className="mb-6">
        <h3 className="mb-2 px-1 text-xs font-medium" style={{ color: "var(--lk-text-muted)" }}>
          {title} ({list.length})
        </h3>
        <div className="overflow-hidden rounded-2xl border divide-y shadow-xs" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }}>
          {list.map((wallet) => (
            <details key={wallet.id} className="group hover-bg-surface-hover" style={{ borderColor: "var(--lk-border)" }}>
              <summary className="flex cursor-pointer items-center justify-between gap-4 p-4 outline-none list-none [&::-webkit-details-marker]:hidden">
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: "var(--lk-primary-dim)", color: "var(--lk-primary)" }}>
                    {getWalletIcon(wallet.type)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-medium" style={{ color: "var(--lk-text)" }}>{wallet.name}</p>
                      {wallet.is_rollover_enabled ? (
                        <span
                          className="inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-medium"
                          style={{ backgroundColor: "var(--lk-income-bg)", color: "var(--lk-income)" }}
                        >
                          Rollover aktif
                        </span>
                      ) : null}
                      {wallet.is_rollover_enabled && Number(wallet.admin_fee_amount) > 0 ? (
                        <span
                          className="inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-xs font-medium"
                          style={{ backgroundColor: "var(--lk-surface-raised)", color: "var(--lk-text-muted)" }}
                        >
                          Admin Rp {new Intl.NumberFormat("id-ID").format(Number(wallet.admin_fee_amount))}/bln
                        </span>
                      ) : null}
                    </div>
                    <p className="truncate text-xs mt-0.5" style={{ color: "var(--lk-text-muted)" }}>
                      {(wallet.monthlyCount ?? 0) > 0
                        ? `${wallet.monthlyCount} transaksi ${isCurrentMonth ? "bulan ini" : "di bulan ini"}`
                        : `Belum ada transaksi ${isCurrentMonth ? "bulan ini" : "di bulan ini"}`}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <div className="text-sm sm:text-base figure" style={{ color: wallet.balance < 0 ? "var(--lk-expense)" : "var(--lk-text)" }}>
                    <CurrencyAmount amountIDR={wallet.balance} />
                  </div>
                  <div className="transition-transform group-open:rotate-90 text-[var(--lk-text-faint)]">
                    <ChevronRight size={18} />
                  </div>
                </div>
              </summary>
              
              <div className="mx-4 mb-4 mt-1 flex flex-wrap gap-2 rounded-xl px-4 pb-4 pt-3.5" style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}>
                <Link 
                  href={`/transactions/new?type=transfer&source_id=${wallet.id}`}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors hover:opacity-85"
                  style={{ backgroundColor: "var(--lk-surface)", color: "var(--lk-text)", border: "1px solid var(--lk-border)" }}
                >
                  <ArrowRightLeft size={14} /> Pindah Saldo
                </Link>
                <button
                  type="button"
                  onClick={() => openAdjustModal(wallet)}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors hover:opacity-85"
                  style={{ backgroundColor: "var(--lk-surface)", color: "var(--lk-text)", border: "1px solid var(--lk-border)" }}
                >
                  <SlidersHorizontal size={14} /> Koreksi Saldo
                </button>
                <div className="flex w-full sm:w-auto items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(wallet)}
                    className="flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors hover:opacity-85"
                    style={{ backgroundColor: "var(--lk-surface)", color: "var(--lk-text)", border: "1px solid var(--lk-border)" }}
                  >
                    <Edit2 size={15} /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setWalletToDelete(wallet)}
                    className="flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors hover:opacity-85"
                    style={{ backgroundColor: "var(--lk-expense-dim)", color: "var(--lk-expense)" }}
                  >
                    <Trash2 size={15} /> Hapus
                  </button>
                </div>
              </div>
            </details>
          ))}
        </div>
      </div>
    );
  };

  return (
    <>
      <div className="wallet-layout grid gap-6 lg:grid-cols-12 items-start">
        {/* Kolom Kiri: Deep Forest Emerald Hero Saldo & Tambah Dompet */}
        <div className="min-w-0 lg:col-span-4 space-y-4">
          <div className="lk-hero-balance flex flex-col justify-between">
            <div
              className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full opacity-20 blur-2xl"
              style={{ background: "radial-gradient(circle, #6ee7b7 0%, transparent 70%)" }}
              aria-hidden="true"
            />
            <div className="relative z-10">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--lk-hero-muted)" }}>
                  Total saldo aktif
                </p>
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                  style={{
                    backgroundColor: totalBalance >= 0 ? "rgba(142, 248, 190, 0.16)" : "rgba(239, 91, 97, 0.22)",
                    color: totalBalance >= 0 ? "var(--lk-hero-accent)" : "#fecaca",
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: totalBalance >= 0 ? "var(--lk-hero-accent)" : "#f87171" }}
                  />
                  {totalBalance >= 0 ? "Positif" : "Defisit"}
                </span>
              </div>

              <div className="mt-2.5">
                <span className="text-2xl sm:text-3xl font-bold tracking-tight figure text-white">
                  <CurrencyAmount amountIDR={totalBalance} />
                </span>
              </div>
              <p className="mt-1 text-xs" style={{ color: "var(--lk-hero-muted)" }}>
                {wallets.length} dompet &amp; rekening terhubung
              </p>

              {/* Asset Allocation Bar */}
              {wallets.length > 0 && (
                <div className="mt-4 pt-4 border-t border-white/15 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px]" style={{ color: "var(--lk-hero-muted)" }}>
                    <span>Alokasi likuiditas</span>
                    <span className="figure">
                      Tunai {Math.round(allocationSummary.cashPct)}% &middot; Bank {Math.round(allocationSummary.bankPct)}%
                    </span>
                  </div>
                  <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-black/25 gap-0.5 p-[1px]">
                    {allocationSummary.cashPct > 0 && (
                      <div
                        className="h-full rounded-full transition-[width]"
                        style={{ backgroundColor: "#6ee7b7", width: `${allocationSummary.cashPct}%` }}
                        title={`Cash: ${Math.round(allocationSummary.cashPct)}%`}
                      />
                    )}
                    {allocationSummary.bankPct > 0 && (
                      <div
                        className="h-full rounded-full transition-[width]"
                        style={{ backgroundColor: "#93c5fd", width: `${allocationSummary.bankPct}%` }}
                        title={`Bank/E-Wallet: ${Math.round(allocationSummary.bankPct)}%`}
                      />
                    )}
                    {allocationSummary.receivablePct > 0 && (
                      <div
                        className="h-full rounded-full transition-[width]"
                        style={{ backgroundColor: "#fcd34d", width: `${allocationSummary.receivablePct}%` }}
                        title={`Tertahan: ${Math.round(allocationSummary.receivablePct)}%`}
                      />
                    )}
                  </div>
                  <div
                    className="grid grid-cols-3 gap-2 rounded-xl border border-white/10 p-2.5 text-xs backdrop-blur-xs"
                    style={{ backgroundColor: "var(--lk-hero-glass)" }}
                  >
                    <div className="min-w-0">
                      <span className="block text-[10.5px] uppercase tracking-wider truncate" style={{ color: "var(--lk-hero-muted)" }}>
                        Cash
                      </span>
                      <p className="mt-0.5 font-semibold figure whitespace-nowrap truncate text-white">
                        <CurrencyAmount amountIDR={allocationSummary.totals.cash} />
                      </p>
                    </div>
                    <div className="min-w-0 border-l border-white/15 pl-2">
                      <span className="block text-[10.5px] uppercase tracking-wider truncate" style={{ color: "var(--lk-hero-muted)" }}>
                        Bank
                      </span>
                      <p className="mt-0.5 font-semibold figure whitespace-nowrap truncate text-white">
                        <CurrencyAmount amountIDR={allocationSummary.totals.bank} />
                      </p>
                    </div>
                    <div className="min-w-0 border-l border-white/15 pl-2">
                      <span className="block text-[10.5px] uppercase tracking-wider truncate" style={{ color: "var(--lk-hero-muted)" }}>
                        Tertahan
                      </span>
                      <p className="mt-0.5 font-semibold figure whitespace-nowrap truncate" style={{ color: "rgba(255,255,255,0.85)" }}>
                        <CurrencyAmount amountIDR={allocationSummary.totals.receivable} />
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-4 grid grid-cols-2 gap-2">
                <Link
                  href="/transactions/new?type=transfer"
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/20"
                >
                  <ArrowRightLeft size={14} /> Transfer
                </Link>
                <button
                  onClick={openCreateModal}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-white px-3 text-xs font-semibold text-[#114232] shadow-xs transition-colors hover:bg-[#edf7f1]"
                >
                  <Plus size={15} /> Dompet baru
                </button>
              </div>
            </div>
          </div>

          <details className="section-card overflow-hidden" style={{ borderRadius: "1rem", padding: 0 }}>
            <summary
              className="flex cursor-pointer items-center justify-between px-5 py-4 outline-none list-none [&::-webkit-details-marker]:hidden select-none"
              style={{ color: "var(--lk-text)" }}
            >
              <h2 id="wallet-type-info-title" className="text-sm font-medium">Tentang tipe dompet</h2>
              <span className="text-xs" style={{ color: "var(--lk-text-faint)" }}>Lihat panduan</span>
            </summary>
            <div className="px-5 pb-4 space-y-3.5" style={{ borderTop: "1px solid var(--lk-border)" }}>
              <div className="mt-4 space-y-3.5">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}>
                  <Wallet size={15} className="text-[var(--lk-text-muted)]" />
                </div>
                <div>
                  <p className="text-xs font-medium" style={{ color: "var(--lk-text)" }}>Tunai</p>
                  <p className="text-[12px] mt-0.5" style={{ color: "var(--lk-text-muted)" }}>Uang fisik di dompet atau laci</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}>
                  <Landmark size={15} className="text-[var(--lk-text-muted)]" />
                </div>
                <div>
                  <p className="text-xs font-medium" style={{ color: "var(--lk-text)" }}>Bank dan e-wallet</p>
                  <p className="text-[12px] mt-0.5" style={{ color: "var(--lk-text-muted)" }}>BCA, Mandiri, GoPay, OVO, dll. Mendukung auto admin fee.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}>
                  <HandCoins size={15} className="text-[var(--lk-text-muted)]" />
                </div>
                <div>
                  <p className="text-xs font-medium" style={{ color: "var(--lk-text)" }}>Saldo tertahan</p>
                  <p className="text-[12px] mt-0.5" style={{ color: "var(--lk-text-muted)" }}>Piutang, titipan uang, atau simpanan darurat</p>
                </div>
              </div>
            </div>
            </div>
          </details>

        </div>

        {/* Kolom Kanan: Daftar Dompet Aktif */}
        <div className="min-w-0 lg:col-span-8 space-y-6">
          <div>
            {renderWalletList("Tunai", groupedWallets.cash)}
            {renderWalletList("Bank dan e-wallet", groupedWallets.bank)}
            {renderWalletList("Saldo tertahan / piutang", groupedWallets.receivable)}
            {renderWalletList("Lainnya", groupedWallets.other)}
            
            {wallets.length === 0 && (
              <div className="text-center py-10" style={{ color: "var(--lk-text-muted)" }}>
                <Wallet size={48} className="mx-auto mb-3 opacity-20" />
                <p>Belum ada dompet</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {isModalOpen && (
        <Dialog isOpen={isModalOpen} onClose={closeModal} title={editingWallet ? "Edit dompet" : "Tambah dompet"}>
            
            {errorMsg && (
              <div role="alert" className="mb-4 rounded p-3 text-sm" style={{ backgroundColor: "var(--lk-expense-dim)", color: "var(--lk-expense)", border: "1px solid var(--lk-expense)" }}>
                {errorMsg}
              </div>
            )}

            <form action={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium">Nama dompet</label>
                <input aria-label="Nama dompet"
                  type="text"
                  name="name"
                  defaultValue={editingWallet?.name || ""}
                  placeholder="Contoh: BCA, OVO, Dompet Fisik"
                  className="input-base"
                  required
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">Tipe dompet</label>
                <FormSelect
                  name="type"
                  defaultValue={editingWallet?.type || "cash"}
                  options={WALLET_TYPES}
                  required
                />
              </div>

              <div className="rounded-lg border border-[var(--lk-border)] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <label htmlFor="is_rollover_enabled" className="text-sm font-medium cursor-pointer block" style={{ color: "var(--lk-text)" }}>
                      Rollover otomatis &amp; Biaya admin bulanan
                    </label>
                    <p className="text-xs mt-0.5" style={{ color: "var(--lk-text-muted)" }}>
                      Otomatis bawa saldo akhir bulan ke bulan berikutnya, serta opsional potong biaya admin di akhir bulan (isi 0 jika tanpa biaya admin).
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5">
                    <input 
                      type="checkbox" 
                      id="is_rollover_enabled"
                      name="is_rollover_enabled" 
                      className="sr-only peer" 
                      checked={isRolloverEnabled}
                      onChange={(e) => setIsRolloverEnabled(e.target.checked)}
                    />
                    <div className="w-11 h-6 bg-[var(--lk-surface-raised)] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-[var(--lk-border-strong)] after:border after:rounded-full after:h-5 after:w-5 after:transition-transform peer-checked:bg-[var(--lk-primary)]"></div>
                  </label>
                </div>
                
                {isRolloverEnabled && (
                  <div className="mt-4 pt-4 border-t border-[var(--lk-border)]">
                    <label className="mb-2 block text-sm font-medium">Nominal biaya admin</label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: "var(--lk-text-muted)" }}>Rp</span>
                      <input aria-label="Biaya admin dalam Rupiah"
                        type="number"
                        name="admin_fee_amount"
                        defaultValue={editingWallet ? editingWallet.admin_fee_amount : 6000}
                        placeholder="Contoh: 6000"
                        className="input-base pl-9"
                        min="0"
                        required
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2">
                <SubmitButton className="btn-primary w-full py-3" pendingText="Menyimpan...">
                  {editingWallet ? "Simpan perubahan" : "Simpan dompet"}
                </SubmitButton>
              </div>
            </form>
        </Dialog>
      )}
      
      {isAdjustModalOpen && (
        <Dialog isOpen={isAdjustModalOpen} onClose={closeAdjustModal} title="Sesuaikan saldo">
            <p className="mb-4 text-sm" style={{ color: "var(--lk-text-muted)" }}>
              Koreksi saldo <strong>{walletToAdjust?.name}</strong> tanpa mempengaruhi laporan pengeluaran.
            </p>
            <p className="ui-alert mb-4">Koreksi dicatat pada tanggal hari ini dan dibandingkan dengan saldo bulan berjalan. Saldo negatif berarti dompet sedang defisit.</p>
            
            {errorMsg && (
              <div role="alert" className="mb-4 rounded p-3 text-sm" style={{ backgroundColor: "var(--lk-expense-dim)", color: "var(--lk-expense)", border: "1px solid var(--lk-expense)" }}>
                {errorMsg}
              </div>
            )}

            {!isCurrentMonth ? <div className="space-y-3"><p className="text-sm">Anda sedang melihat bulan lain. Buka bulan berjalan agar koreksi memakai saldo yang tepat.</p><Link href="/wallets" className="btn-primary">Buka bulan berjalan</Link></div> : <form action={handleAdjustSubmit} className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium">Saldo riil (saat ini)</label>
                <input aria-label="Saldo aktual dalam Rupiah"
                  type="text"
                  inputMode="decimal"
                  pattern="-?[0-9]+(\.[0-9]{3})*"
                  placeholder="Contoh: 1.000.000"
                  value={adjustAmountDisplay}
                  onChange={(e) => {
                    setAdjustAmountDisplay(formatRupiahInput(e.target.value));
                  }}
                  className="input-base text-lg figure"
                  required
                />
                <input
                  type="hidden"
                  name="balance"
                  value={adjustAmountDisplay.replace(/[^\d-]/g, "")}
                />
                <button type="button" className="btn-secondary mt-2" onClick={() => setAdjustAmountDisplay(current => current.startsWith("-") ? current.slice(1) : `-${current}`)}>
                  {adjustAmountDisplay.startsWith("-") ? "Jadikan saldo positif" : "Jadikan saldo negatif"}
                </button>
              </div>

              <div className="pt-2">
                <SubmitButton className="btn-primary w-full py-3" pendingText="Menyesuaikan...">
                  Simpan Saldo Aktual
                </SubmitButton>
              </div>
            </form>}
        </Dialog>
      )}

      <ConfirmationModal
        isOpen={!!walletToDelete}
        onClose={() => setWalletToDelete(null)}
        title="Hapus dompet"
        description={`Apakah Anda yakin ingin menghapus dompet "${walletToDelete?.name}"?`}
        icon={<div className="flex h-12 w-12 items-center justify-center rounded-full" style={{ backgroundColor: "var(--lk-expense-dim)", color: "var(--lk-expense)" }}><Trash2 size={24} /></div>}
      >
        {walletToDelete?.usageCount && walletToDelete.usageCount > 0 ? (
          <div className="mb-6 rounded-lg p-4" style={{ backgroundColor: "#fffbeb", color: "#b45309" }}>
            <p className="text-sm font-medium">Dompet tidak dapat dihapus</p>
            <p className="mt-1 text-xs">Dompet ini sedang digunakan dalam {walletToDelete.usageCount} transaksi. Harap pindahkan atau hapus transaksi tersebut terlebih dahulu.</p>
          </div>
        ) : (
          <p className="mb-6 text-sm" style={{ color: "var(--lk-text-muted)" }}>Tindakan ini tidak dapat dibatalkan.</p>
        )}
        
        <div className="flex gap-3">
          <button type="button" onClick={() => setWalletToDelete(null)} className="btn-secondary flex-1">
            Batal
          </button>
          {!walletToDelete?.usageCount && (
            <form action={async () => {
              if (walletToDelete) {
                const fd = new FormData();
                fd.append("id", walletToDelete.id);
                await deleteAction(fd);
                setWalletToDelete(null);
              }
            }} className="flex-1">
              <SubmitButton className="w-full text-white rounded-lg py-2.5 font-medium transition-colors hover:opacity-80 bg-[var(--lk-expense)]" pendingText="Menghapus...">
                Hapus
              </SubmitButton>
            </form>
          )}
        </div>
      </ConfirmationModal>
    </>
  );
}

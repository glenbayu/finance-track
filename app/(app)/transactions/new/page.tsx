import Link from "next/link";
import {
  HandCoins,
  Landmark,
  PlusCircle,
  ReceiptText,
  Sparkles,
  Wallet,
} from "lucide-react";
import TransactionForm from "@/components/transactions/transaction-form";
import AppShell from "@/components/layout/app-shell";
import CurrencyAmount from "@/components/ui/currency-amount";
import QuickAddTemplateCard from "@/components/quick-add/quick-add-template-card";
import type { QuickAddTemplateType } from "@/lib/transactions/quick-add";
import { byTemplateSort, mapQuickAddTemplateRow } from "@/lib/transactions/quick-add";
import { getCurrentDate, getCurrentMonth, getMonthRange } from "@/lib/utils/date";
import { requireUser } from "@/lib/supabase/auth";
import { createTransaction } from "@/app/(app)/transactions/actions";
import { getMonthlyWalletBalanceMap } from "@/lib/transactions/wallet-balance-server";

type NewTransactionPageProps = {
  searchParams?: Promise<{
    templateId?: string;
    duplicateId?: string;
    type?: string;
    source_id?: string;
  }>;
};

function renderWalletTypeIcon(type: string) {
  if (type === "bank") {
    return <Landmark size={15} className="text-blue-600 dark:text-blue-400" />;
  }
  if (type === "receivable") {
    return <HandCoins size={15} className="text-amber-600 dark:text-amber-400" />;
  }
  return <Wallet size={15} className="text-emerald-600 dark:text-emerald-400" />;
}

export default async function NewTransactionPage({ searchParams }: NewTransactionPageProps) {
  const { supabase, user } = await requireUser();
  const params = await searchParams;
  const templateId = String(params?.templateId ?? "").trim();
  const duplicateId = String(params?.duplicateId ?? "").trim();
  const typeParam = String(params?.type ?? "").trim();
  const sourceIdParam = String(params?.source_id ?? "").trim();

  const today = getCurrentDate();
  const currentMonth = getCurrentMonth();
  const { start, end } = getMonthRange(currentMonth);

  // Run all queries in parallel (eliminates 5-6 sequential round trips)
  const [
    categoriesResult,
    walletsResult,
    recentTxResult,
    activeTemplatesResult,
    walletBalanceMap,
    duplicateSourceResult,
    selectedTemplateResult,
  ] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, type")
      .or(`user_id.eq.${user.id},user_id.is.null`)
      .is("archived_at", null)
      .order("name", { ascending: true }),
    supabase
      .from("wallets")
      .select("id, name, type")
      .eq("user_id", user.id)
      .order("name", { ascending: true }),
    supabase
      .from("transactions")
      .select(`
        category_id,
        categories (
          id,
          name,
          type,
          archived_at
        )
      `)
      .eq("user_id", user.id)
      .order("transaction_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("quick_add_templates")
      .select(`
        id,
        user_id,
        name,
        type,
        category_id,
        amount,
        note,
        icon,
        color,
        is_active,
        sort_order,
        created_at,
        categories (
          name
        )
      `)
      .eq("user_id", user.id)
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true })
      .limit(6),
    getMonthlyWalletBalanceMap(supabase, user.id, start, end),
    typeParam !== "transfer" && duplicateId
      ? supabase
          .from("transactions")
          .select("id, type, category_id, amount, note")
          .eq("id", duplicateId)
          .eq("user_id", user.id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    typeParam !== "transfer" && !duplicateId && templateId
      ? supabase
          .from("quick_add_templates")
          .select("id, type, category_id, amount, note, is_active")
          .eq("id", templateId)
          .eq("user_id", user.id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  const { data: categories, error } = categoriesResult;
  const { data: wallets, error: walletsError } = walletsResult;

  if (error || walletsError) {
    return (
      <main className="page-shell">
        <div className="page-container">
          <p className="text-red-600">Gagal load data: {error?.message || walletsError?.message}</p>
        </div>
      </main>
    );
  }

  if (!wallets || wallets.length === 0) {
    return (
      <AppShell
        activeNav="add"
        maxWidth="3xl"
        heroIcon={<PlusCircle size={19} strokeWidth={2.2} />}
        title="Tambah Transaksi"
        description="Pilih jenis transaksi untuk mulai mencatat keuanganmu."
      >
        <div className="rounded-2xl border p-6 text-center" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }}>
          <h2 className="text-base font-bold" style={{ color: "var(--lk-text)" }}>Belum Ada Dompet Aktif</h2>
          <p className="mt-2 text-sm" style={{ color: "var(--lk-text-muted)" }}>
            Kamu perlu membuat minimal satu dompet (seperti Kas Tunai atau Rekening Bank) sebelum mencatat transaksi.
          </p>
          <Link href="/wallets" className="btn-primary mt-5 inline-flex">
            + Buat Dompet Sekarang
          </Link>
        </div>
      </AppShell>
    );
  }

  const walletsWithBalance = wallets.map((w) => ({
    ...w,
    balance: walletBalanceMap.get(w.id) ?? 0,
  }));
  const totalBalance = walletsWithBalance.reduce((sum, w) => sum + w.balance, 0);

  const recentCategoryMap = new Map<
    string,
    { id: string; name: string; type: "income" | "expense"; count: number }
  >();

  (recentTxResult.data ?? []).forEach((row) => {
    const relation = Array.isArray(row.categories) ? row.categories[0] : row.categories;
    if (!relation?.id || !relation?.name || !relation?.type) return;
    if (relation.archived_at) return;
    const current = recentCategoryMap.get(relation.id) ?? {
      id: relation.id,
      name: relation.name,
      type: relation.type === "income" ? "income" : "expense",
      count: 0,
    };
    current.count += 1;
    recentCategoryMap.set(relation.id, current);
  });
  const recentCategories = Array.from(recentCategoryMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  let infoMessage: string | null = null;
  let initialValues: {
    type?: QuickAddTemplateType | "transfer";
    categoryId?: string | null;
    amountIDR?: number | null;
    note?: string | null;
    walletId?: string;
  } = {};

  if (typeParam === "transfer") {
    initialValues = {
      type: "transfer",
      walletId: sourceIdParam || undefined,
    };
    infoMessage = "Mode transfer. Masukkan nominal dan pilih dompet tujuan.";
  } else if (duplicateId) {
    const { data: sourceTransaction, error: sourceError } = duplicateSourceResult;
    if (!sourceError && sourceTransaction) {
      if (sourceTransaction.type === "income" || sourceTransaction.type === "expense") {
        const safeType = sourceTransaction.type;
        const categoryStillValid = categories?.some(
          (category) => category.id === sourceTransaction.category_id && category.type === safeType,
        );
        initialValues = {
          type: safeType,
          categoryId: categoryStillValid ? sourceTransaction.category_id : null,
          amountIDR: Number.isFinite(Number(sourceTransaction.amount))
            ? Number(sourceTransaction.amount)
            : null,
          note: typeof sourceTransaction.note === "string" ? sourceTransaction.note : null,
        };
        infoMessage = "Form diisi dari transaksi sebelumnya. Tanggal otomatis diset ke hari ini.";
      } else {
        infoMessage = "Duplikat hanya tersedia untuk transaksi pemasukan atau pengeluaran.";
      }
    } else if (!sourceError) {
      infoMessage = "Transaksi sumber tidak ditemukan. Form dibuka dengan mode manual.";
    }
  } else if (templateId) {
    const { data: template, error: templateError } = selectedTemplateResult;
    if (!templateError && template?.is_active && (template.type === "income" || template.type === "expense")) {
      const safeType = template.type;
      const categoryStillValid = categories?.some(
        (category) => category.id === template.category_id && category.type === safeType,
      );
      initialValues = {
        type: safeType,
        categoryId: categoryStillValid ? template.category_id : null,
        amountIDR: Number.isFinite(Number(template.amount)) ? Number(template.amount) : null,
        note: typeof template.note === "string" ? template.note : null,
      };
      infoMessage = "Form diisi dari template. Cek detailnya lalu simpan transaksi.";
    } else if (!templateError) {
      infoMessage = "Template tidak aktif atau tidak ditemukan. Form dibuka dengan mode manual.";
    }
  }

  const activeTemplates = ((activeTemplatesResult.data ?? []) as Record<string, unknown>[])
    .map(mapQuickAddTemplateRow)
    .sort(byTemplateSort);

  return (
    <AppShell
      className="journal-entry"
      maxWidth="5xl"
      activeNav="add"
      eyebrow="Catat Transaksi"
      heroIcon={<PlusCircle size={19} strokeWidth={2.2} />}
      title="Tambah Transaksi"
      description="Catat pemasukan, pengeluaran, atau transfer antar dompet dengan cepat."
      layoutStyle="default"
      backPath="/"
      headerActions={
        <Link href="/transactions" className="btn-secondary h-10 px-4 gap-2 text-sm font-semibold">
          <ReceiptText size={15} />
          <span>Daftar Transaksi</span>
        </Link>
      }
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* Main form — left 7 columns on desktop */}
        <div className="lg:col-span-7 min-w-0">
          <TransactionForm
            key={`tx-form-${templateId || duplicateId || typeParam || "manual"}`}
            categories={categories ?? []}
            wallets={walletsWithBalance}
            recentCategories={recentCategories}
            defaultDate={today}
            action={createTransaction}
            initialValues={initialValues}
            infoMessage={infoMessage}
          />
        </div>

        {/* Live Context Panel — right 5 columns on desktop */}
        <aside className="hidden lg:col-span-5 lg:flex lg:flex-col lg:gap-4 min-w-0">
          {/* Card 1: Live Wallet Balances */}
          <div className="section-card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold" style={{ color: "var(--lk-text)" }}>
                  Saldo Dompet Saat Ini
                </h2>
                <p className="text-xs mt-0.5" style={{ color: "var(--lk-text-muted)" }}>
                  Total saldo:{" "}
                  <span className="font-semibold tabular-nums" style={{ color: totalBalance < 0 ? "var(--lk-expense)" : "var(--lk-text)" }}>
                    <CurrencyAmount amountIDR={totalBalance} />
                  </span>
                </p>
              </div>
              <Link
                href="/wallets"
                className="text-xs font-semibold hover:underline underline-offset-4"
                style={{ color: "var(--lk-primary-light)" }}
              >
                Kelola
              </Link>
            </div>

            <div className="divide-y rounded-xl border overflow-hidden" style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-bg)" }}>
              {walletsWithBalance.map((wallet) => (
                <div
                  key={wallet.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                  style={{ borderColor: "var(--lk-border)" }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
                      style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }}
                    >
                      {renderWalletTypeIcon(wallet.type)}
                    </div>
                    <span className="truncate text-xs font-semibold" style={{ color: "var(--lk-text)" }}>
                      {wallet.name}
                    </span>
                  </div>
                  <span
                    className="shrink-0 text-xs font-bold tabular-nums"
                    style={{ color: wallet.balance < 0 ? "var(--lk-expense)" : "var(--lk-text)" }}
                  >
                    <CurrencyAmount amountIDR={wallet.balance} />
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Card 2: Quick Add Templates */}
          <div className="section-card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles size={15} style={{ color: "var(--lk-primary-light)" }} />
                <h2 className="text-sm font-semibold" style={{ color: "var(--lk-text)" }}>
                  Template Cepat
                </h2>
              </div>
              <Link
                href="/settings/templates"
                className="text-xs font-semibold hover:underline underline-offset-4"
                style={{ color: "var(--lk-primary-light)" }}
              >
                Kelola
              </Link>
            </div>

            {activeTemplates.length > 0 ? (
              <div className="grid gap-2">
                {activeTemplates.map((template) => (
                  <QuickAddTemplateCard key={template.id} template={template} variant="default" />
                ))}
              </div>
            ) : (
              <div
                className="rounded-xl border border-dashed p-3.5 text-center"
                style={{ borderColor: "var(--lk-border-strong)", backgroundColor: "var(--lk-bg)" }}
              >
                <p className="text-xs" style={{ color: "var(--lk-text-muted)" }}>
                  Sering mencatat kopi, parkir, atau jajan dengan nominal sama? Buat template agar cukup 1 klik.
                </p>
                <Link
                  href="/settings/templates"
                  className="btn-secondary mt-3 h-8 px-3 text-xs font-semibold inline-flex"
                  style={{ minHeight: "34px" }}
                >
                  + Buat Template Cepat
                </Link>
              </div>
            )}
          </div>

          {/* Card 3: Compact Tips */}
          <div className="section-card space-y-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--lk-text-faint)" }}>
              Panduan Singkat
            </h2>
            <ul className="space-y-2 text-xs" style={{ color: "var(--lk-text-muted)" }}>
              <li className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                <span><strong style={{ color: "var(--lk-text)" }}>Pengeluaran</strong> mengurangi saldo dompet sumber.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                <span><strong style={{ color: "var(--lk-text)" }}>Pemasukan</strong> menambah saldo dompet sumber.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                <span><strong style={{ color: "var(--lk-text)" }}>Transfer</strong> memindahkan saldo antar dompet tanpa memengaruhi laporan belanja.</span>
              </li>
            </ul>
          </div>
        </aside>
      </div>

      {/* Mobile: quick add templates as collapsible */}
      {activeTemplates.length > 0 && (
        <details className="section-card mt-4 group lg:hidden">
          <summary className="flex cursor-pointer items-center justify-between gap-2 list-none [&::-webkit-details-marker]:hidden">
            <span className="text-sm font-semibold" style={{ color: "var(--lk-text)" }}>
              Template Cepat ({activeTemplates.length})
            </span>
            <span className="text-xs text-slate-400 group-open:hidden">Tampilkan ▸</span>
            <span className="text-xs text-slate-400 hidden group-open:inline">Sembunyikan ▾</span>
          </summary>
          <div className="mt-3">
            <div className="grid gap-2 sm:grid-cols-2">
              {activeTemplates.map((template) => (
                <QuickAddTemplateCard key={template.id} template={template} variant="default" />
              ))}
            </div>
            <div className="mt-2.5">
              <Link
                href="/settings/templates"
                className="text-xs font-semibold underline underline-offset-4"
                style={{ color: "var(--lk-primary-light)" }}
              >
                Kelola Template
              </Link>
            </div>
          </div>
        </details>
      )}
    </AppShell>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { Copy, HandCoins, Info, Landmark, Wallet } from "lucide-react";
import TransactionEditForm from "@/components/transactions/transaction-edit-form";
import AppShell from "@/components/layout/app-shell";
import PageHeaderIcon from "@/components/ui/page-header-icon";
import CurrencyAmount from "@/components/ui/currency-amount";
import { requireUser } from "@/lib/supabase/auth";
import { isMissingRelationError } from "@/lib/supabase/missing-relation";
import { TransactionReturnLink } from "@/components/transactions/transaction-list-context";
import { getCurrentMonth, getMonthRange, isMonthValue } from "@/lib/utils/date";
import { formatDate } from "@/lib/utils/format";
import { isRolloverTransaction } from "@/lib/transactions/rollover";
import { getMonthlyWalletBalanceMap } from "@/lib/transactions/wallet-balance-server";
import {
  deleteTransactionAndRedirect,
  updateTransaction,
} from "@/app/(app)/transactions/actions";

type EditPageProps = {
  params: Promise<{
    id: string;
  }>;
};

function renderWalletTypeIcon(type: string) {
  if (type === "bank") {
    return <Landmark size={15} className="text-[var(--lk-text-muted)]" />;
  }
  if (type === "receivable") {
    return <HandCoins size={15} className="text-[var(--lk-text-muted)]" />;
  }
  return <Wallet size={15} className="text-[var(--lk-text-muted)]" />;
}

function getTypeSummaryMeta(type: string) {
  if (type === "income") {
    return { label: "Pemasukan", color: "var(--lk-income)", bg: "var(--lk-income-bg)" };
  }
  if (type === "transfer") {
    return { label: "Transfer", color: "var(--lk-transfer)", bg: "var(--lk-surface-raised)" };
  }
  if (type === "adjustment") {
    return { label: "Penyesuaian", color: "var(--lk-amber)", bg: "var(--lk-amber-bg)" };
  }
  return { label: "Pengeluaran", color: "var(--lk-expense)", bg: "var(--lk-expense-bg)" };
}

export default async function EditTransactionPage({ params }: EditPageProps) {
  const { supabase, user } = await requireUser();
  const { id } = await params;

  const [
    { data: transaction, error: transactionError },
    { data: categories, error: categoriesError },
    { data: wallets, error: walletsError },
    linkedReceivableResult,
    receivableNamesResult,
  ] = await Promise.all([
    supabase
      .from("transactions")
      .select("*")
      .eq("user_id", user.id)
      .eq("id", id)
      .single(),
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
      .from("receivables")
      .select("id, counterparty_name, due_date, paid_amount")
      .eq("user_id", user.id)
      .eq("created_transaction_id", id)
      .maybeSingle(),
    supabase
      .from("receivables")
      .select("counterparty_name")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  if (transactionError || !transaction) {
    notFound();
  }

  if (categoriesError || walletsError) {
    return (
      <main className="page-shell">
        <div className="page-container">
          <p style={{ color: "var(--lk-expense)" }}>
            Gagal load data: {categoriesError?.message || walletsError?.message}
          </p>
        </div>
      </main>
    );
  }

  let categoryOptions = categories ?? [];
  if (
    transaction.category_id &&
    !categoryOptions.some((category) => category.id === transaction.category_id)
  ) {
    const { data: archivedCategory } = await supabase
      .from("categories")
      .select("id, name, type")
      .eq("id", transaction.category_id)
      .or(`user_id.eq.${user.id},user_id.is.null`)
      .maybeSingle();

    if (archivedCategory) {
      categoryOptions = [archivedCategory, ...categoryOptions];
    }
  }

  const rawMonth = transaction.transaction_date?.slice(0, 7) ?? "";
  const txMonth = isMonthValue(rawMonth) ? rawMonth : getCurrentMonth();
  const { start, end } = getMonthRange(txMonth);
  const walletBalanceMap = await getMonthlyWalletBalanceMap(supabase, user.id, start, end);

  const walletsWithBalance = (wallets ?? []).map((w) => ({
    ...w,
    balance: walletBalanceMap.get(w.id) ?? 0,
  }));
  const totalBalance = walletsWithBalance.reduce((sum, w) => sum + w.balance, 0);
  const sourceWallet = walletsWithBalance.find((w) => w.id === transaction.wallet_id);
  const destWallet = transaction.destination_wallet_id
    ? walletsWithBalance.find((w) => w.id === transaction.destination_wallet_id)
    : null;
  const selectedCategory = categoryOptions.find((c) => c.id === transaction.category_id);
  const typeMeta = getTypeSummaryMeta(transaction.type);
  const isRollover = isRolloverTransaction(transaction.note);

  const linkedReceivable =
    linkedReceivableResult.error && isMissingRelationError(linkedReceivableResult.error)
      ? null
      : linkedReceivableResult.data
        ? {
            id: linkedReceivableResult.data.id,
            counterparty_name: linkedReceivableResult.data.counterparty_name,
            due_date: linkedReceivableResult.data.due_date,
            paid_amount: Number(linkedReceivableResult.data.paid_amount ?? 0),
          }
        : null;

  const counterpartySuggestions: string[] = [];
  const seenCounterparties = new Set<string>();
  const nameRows =
    receivableNamesResult.error && isMissingRelationError(receivableNamesResult.error)
      ? []
      : (receivableNamesResult.data ?? []);
  for (const row of nameRows) {
    const clean = String(row.counterparty_name ?? "").trim();
    const key = clean.toLowerCase();
    if (clean && !seenCounterparties.has(key)) {
      seenCounterparties.add(key);
      counterpartySuggestions.push(clean);
    }
  }

  return (
    <AppShell
      className="journal-entry"
      maxWidth="6xl"
      activeNav="transactions"
      eyebrow="Transaksi"
      heroIcon={<PageHeaderIcon variant="edit" />}
      title="Edit transaksi"
      description="Ubah nominal, kategori, dompet, atau catatan transaksi yang tersimpan."
      layoutStyle="default"
      backPath="/transactions"
      headerActions={
        <TransactionReturnLink className="btn-secondary h-9 rounded-xl px-4 text-sm font-medium">
          Kembali
        </TransactionReturnLink>
      }
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 min-w-0">
          <TransactionEditForm
            transaction={transaction}
            categories={categoryOptions}
            wallets={wallets ?? []}
            action={updateTransaction}
            deleteAction={deleteTransactionAndRedirect}
            linkedReceivable={linkedReceivable}
            counterpartySuggestions={counterpartySuggestions}
          />
        </div>

        <aside className="hidden lg:col-span-5 lg:flex lg:flex-col lg:gap-4 min-w-0">
          <div className="section-card space-y-3">
            <div className="lk-hero-balance !p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--lk-hero-muted)" }}>
                    Saldo dompet saat ini
                  </h2>
                  <p className="mt-1 text-xl font-bold figure text-white">
                    <CurrencyAmount amountIDR={totalBalance} />
                  </p>
                </div>
                <Link
                  href="/wallets"
                  className="rounded-full border border-white/20 bg-white/12 px-3 py-1 text-xs font-medium text-white hover:bg-white/20 transition-colors"
                >
                  Kelola
                </Link>
              </div>
            </div>

            <div className="divide-y" style={{ borderColor: "var(--lk-border)" }}>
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
                    <span className="truncate text-xs font-medium" style={{ color: "var(--lk-text)" }}>
                      {wallet.name}
                    </span>
                  </div>
                  <span
                    className="shrink-0 text-xs figure"
                    style={{ color: wallet.balance < 0 ? "var(--lk-expense)" : "var(--lk-text)" }}
                  >
                    <CurrencyAmount amountIDR={wallet.balance} />
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="section-card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Info size={15} style={{ color: "var(--lk-primary-light)" }} />
                <h2 className="text-sm font-medium" style={{ color: "var(--lk-text)" }}>
                  Info transaksi
                </h2>
              </div>
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                style={{ backgroundColor: typeMeta.bg, color: typeMeta.color }}
              >
                {typeMeta.label}
              </span>
            </div>

            {isRollover && (
              <div
                className="rounded-xl border px-3 py-2.5 text-xs leading-relaxed"
                style={{
                  borderColor: "var(--lk-border-strong)",
                  backgroundColor: "var(--lk-amber-bg)",
                  color: "var(--lk-text)",
                }}
              >
                Transaksi ini merupakan <strong>saldo rollover awal bulan</strong> yang dibawa dari bulan sebelumnya.
              </div>
            )}

            <dl className="divide-y text-xs" style={{ borderColor: "var(--lk-border)" }}>
              <div className="flex items-center justify-between gap-3 py-2">
                <dt style={{ color: "var(--lk-text-muted)" }}>Tanggal</dt>
                <dd className="font-medium figure" style={{ color: "var(--lk-text)" }}>
                  {formatDate(transaction.transaction_date)}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3 py-2">
                <dt style={{ color: "var(--lk-text-muted)" }}>Dompet</dt>
                <dd className="font-medium text-right" style={{ color: "var(--lk-text)" }}>
                  {transaction.type === "transfer" && destWallet
                    ? `${sourceWallet?.name ?? "-"} -> ${destWallet.name}`
                    : (sourceWallet?.name ?? "-")}
                </dd>
              </div>

              {selectedCategory && (
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt style={{ color: "var(--lk-text-muted)" }}>Kategori</dt>
                  <dd className="font-medium" style={{ color: "var(--lk-text)" }}>
                    {selectedCategory.name}
                  </dd>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 py-2">
                <dt style={{ color: "var(--lk-text-muted)" }}>Nominal tersimpan</dt>
                <dd className="font-semibold figure" style={{ color: typeMeta.color }}>
                  {transaction.type === "expense"
                    ? "-"
                    : transaction.type === "income"
                      ? "+"
                      : transaction.type === "adjustment" && transaction.amount < 0
                        ? "-"
                        : transaction.type === "adjustment"
                          ? "+"
                          : ""}
                  <CurrencyAmount amountIDR={Math.abs(transaction.amount)} />
                </dd>
              </div>
            </dl>

            {(transaction.type === "income" || transaction.type === "expense") && (
              <Link
                href={`/transactions/new?duplicateId=${encodeURIComponent(transaction.id)}`}
                className="btn-secondary w-full justify-center gap-2 rounded-xl text-xs font-medium"
              >
                <Copy size={14} />
                <span>Duplikat ke transaksi baru</span>
              </Link>
            )}
          </div>
        </aside>
      </div>
    </AppShell>
  );
}

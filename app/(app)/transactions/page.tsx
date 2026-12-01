import Link from "next/link";
import { redirect } from "next/navigation";
import { Fragment, Suspense } from "react";
import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight, Plus, ReceiptText, SearchX, TrendingUp } from "lucide-react";
import AppShell from "@/components/layout/app-shell";
import MonthFilter from "@/components/ui/month-filter";
import CurrencyAmount from "@/components/ui/currency-amount";
import EditTransactionButton from "@/components/transactions/edit-transaction-button";
import DeleteTransactionButton from "@/components/transactions/delete-transaction-button";
import DuplicateTransactionButton from "@/components/transactions/duplicate-transaction-button";
import ExportTransactionsCsvButton from "@/components/transactions/export-transactions-csv-button";
import TransactionTableRow from "@/components/transactions/transaction-table-row";
import TransactionsSearch from "@/components/transactions/transactions-search";
import TransactionsFilterControls from "@/components/transactions/transactions-filter-controls";
import TransactionMobileFilter from "@/components/transactions/transaction-mobile-filter";
import SwipeableRow from "@/components/ui/swipeable-row";
import SubmitButton from "@/components/ui/submit-button";
import { buildDailyTotalsMap, groupTransactionsByDay } from "@/lib/transactions/daily-groups";
import { getCurrentDate, getCurrentMonth, getMonthRange, getPreviousMonth, isMonthValue, pad2 } from "@/lib/utils/date";
import { formatDate } from "@/lib/utils/format";
import { requireUser } from "@/lib/supabase/auth";
import { isRolloverTransaction } from "@/lib/transactions/rollover";
import type { CsvTransactionRow } from "@/lib/transactions/csv";
import { deleteTransaction, runMonthlyRollover } from "@/app/(app)/transactions/actions";
import { getCategoryVisuals } from "@/lib/utils/icons";

type TransactionsPageProps = {
  searchParams?: Promise<{
    month?: string;
    search?: string;
    page?: string;
    type?: string;
    category?: string;
    wallet?: string;
    sort?: string;
  }>;
};

type TxType = "income" | "expense" | "transfer" | "adjustment";
type SortMode = "date_desc" | "date_asc" | "amount_desc" | "amount_asc";
type TypeFilter = "all" | TxType;

type CategoryRelation = { id?: string; name?: string; type?: TxType } | null;
type TransactionRow = {
  id: string;
  type: TxType;
  amount: number;
  note: string | null;
  transaction_date: string;
  created_at: string | null;
  wallet_id: string | null;
  destination_wallet_id: string | null;
  categories: CategoryRelation | CategoryRelation[];
};

type CategoryOption = {
  id: string;
  name: string;
  type: TxType;
  archived_at: string | null;
};

function parseSort(value: string | undefined): SortMode {
  if (value === "date_asc") return "date_asc";
  if (value === "amount_desc") return "amount_desc";
  if (value === "amount_asc") return "amount_asc";
  return "date_desc";
}

function parseTypeFilter(value: string | undefined): TypeFilter {
  if (value === "income") return "income";
  if (value === "expense") return "expense";
  if (value === "transfer") return "transfer";
  if (value === "adjustment") return "adjustment";
  return "all";
}

function toCategory(category: TransactionRow["categories"]) {
  if (Array.isArray(category)) return category[0] ?? null;
  return category;
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function highlightText(text: string, query: string) {
  const tokens = query
    .split(/\s+/)
    .map((token) => token.trim())
    .filter(Boolean)
    .slice(0, 6);

  if (!tokens.length) return text;

  const regex = new RegExp(`(${tokens.map(escapeRegex).join("|")})`, "gi");
  const parts = text.split(regex);

  if (parts.length === 1) return text;

  return parts.map((part, index) =>
    index % 2 === 1 ? (
      <mark
        key={`${index}-${part}`}
        className="rounded px-1 py-0.5"
        style={{ backgroundColor: "var(--lk-amber-bg)", color: "var(--lk-amber)" }}
      >
        {part}
      </mark>
    ) : (
      <span key={`${index}-${part}`}>{part}</span>
    ),
  );
}

function matchesSearch(
  transaction: TransactionRow,
  keyword: string,
  walletsMap: Map<string, string>,
) {
  if (!keyword) return true;

  const normalized = keyword.toLowerCase();
  const categoryName = toCategory(transaction.categories)?.name ?? "";
  const walletName = walletsMap.get(transaction.wallet_id || "") ?? "";
  const destWalletName = walletsMap.get(transaction.destination_wallet_id || "") ?? "";
  const note = transaction.note ?? "";
  const typeTokens =
    transaction.type === "income"
      ? ["income", "pemasukan", "masuk"]
      : transaction.type === "expense"
        ? ["expense", "pengeluaran", "keluar"]
        : transaction.type === "transfer"
          ? ["transfer", "pindah"]
          : ["adjustment", "penyesuaian", "koreksi"];

  const amount = Number(transaction.amount);
  const amountRaw = String(Math.trunc(amount));
  const amountFormatted = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 })
    .format(amount)
    .toLowerCase();
  const amountDigitsOnly = normalized.replace(/[^\d]/g, "");

  const textMatch =
    note.toLowerCase().includes(normalized) ||
    categoryName.toLowerCase().includes(normalized) ||
    walletName.toLowerCase().includes(normalized) ||
    destWalletName.toLowerCase().includes(normalized) ||
    typeTokens.some((token) => token.includes(normalized));

  const amountMatch =
    amountRaw.includes(normalized) ||
    amountFormatted.includes(normalized) ||
    (amountDigitsOnly ? amountRaw.includes(amountDigitsOnly) : false);

  return textMatch || amountMatch;
}

function getPaginationItems(currentPage: number, totalPages: number) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1).map(
      (page) => page as number | null,
    );
  }

  const includedPages = new Set<number>([
    1,
    totalPages,
    currentPage - 1,
    currentPage,
    currentPage + 1,
  ]);

  const sortedPages = Array.from(includedPages)
    .filter((page) => page >= 1 && page <= totalPages)
    .sort((a, b) => a - b);

  const paginationItems: Array<number | null> = [];

  sortedPages.forEach((page, index) => {
    const previousPage = sortedPages[index - 1];
    if (previousPage && page - previousPage > 1) {
      paginationItems.push(null);
    }
    paginationItems.push(page);
  });

  return paginationItems;
}

function getMobilePaginationItems(currentPage: number, totalPages: number) {
  if (totalPages <= 6) {
    return Array.from({ length: totalPages }, (_, index) => index + 1).map(
      (page) => page as number | null,
    );
  }

  if (currentPage <= 3) {
    return [1, 2, 3, null, totalPages];
  }

  if (currentPage >= totalPages - 2) {
    return [1, null, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  }

  return [1, null, currentPage - 1, currentPage, currentPage + 1, null, totalPages];
}

function renderTypeChip(type: TxType) {
  if (type === "income") {
    return <span className="chip-income inline-flex items-center">Pemasukan</span>;
  }
  if (type === "expense") {
    return <span className="chip-expense inline-flex items-center">Pengeluaran</span>;
  }
  if (type === "transfer") {
    return <span className="chip-neutral inline-flex items-center">Transfer</span>;
  }
  return <span className="chip-neutral inline-flex items-center">Koreksi</span>;
}

function renderSignedAmount(type: TxType, rawAmount: number) {
  const prefix =
    type === "income"
      ? "+"
      : type === "expense"
        ? "\u2212"
        : type === "adjustment"
          ? rawAmount < 0
            ? "\u2212"
            : "+"
          : "";
  return (
    <>
      {prefix}
      <CurrencyAmount amountIDR={rawAmount} absolute />
    </>
  );
}

export default async function TransactionsPage({ searchParams }: TransactionsPageProps) {
  const { supabase, user } = await requireUser();
  const params = await searchParams;

  const currentMonth = getCurrentMonth();
  const today = getCurrentDate();
  const selectedMonth = isMonthValue(params?.month ?? "") ? (params?.month as string) : currentMonth;
  const isViewingCurrentMonth = selectedMonth === currentMonth;

  const searchValue = String(params?.search ?? "");
  const searchQuery = searchValue.trim();
  const selectedType = parseTypeFilter(params?.type);
  const selectedCategoryId = String(params?.category ?? "").trim();
  const selectedWalletId = String(params?.wallet ?? "").trim();
  const selectedSort = parseSort(params?.sort);
  const isDateSorted = selectedSort === "date_desc" || selectedSort === "date_asc";

  const parsedPage = Number(params?.page);
  const currentPage = Number.isFinite(parsedPage) && parsedPage > 0 ? Math.floor(parsedPage) : 1;

  const ITEMS_PER_PAGE = 10;
  const { start, end } = getMonthRange(selectedMonth);

  const prevMonth = getPreviousMonth(currentMonth);
  const [prevYear, prevMonthNum] = prevMonth.split("-").map(Number);
  const lastDayOfPreviousMonth = `${prevYear}-${pad2(prevMonthNum)}-${pad2(
    new Date(Date.UTC(prevYear, prevMonthNum, 0)).getUTCDate(),
  )}`;

  const [transactionsResult, categoriesResult, walletsResult, adminFeeMarkersResult] = await Promise.all([
    supabase
      .from("transactions")
      .select(`
        id,
        type,
        amount,
        note,
        transaction_date,
        created_at,
        wallet_id,
        destination_wallet_id,
        categories (
          id,
          name,
          type
        )
      `)
      .eq("user_id", user.id)
      .gte("transaction_date", start)
      .lt("transaction_date", end),
    supabase
      .from("categories")
      .select("id, name, type, archived_at")
      .or(`user_id.eq.${user.id},user_id.is.null`)
      .order("name", { ascending: true }),
    supabase
      .from("wallets")
      .select("id, name, is_rollover_enabled")
      .eq("user_id", user.id)
      .order("name", { ascending: true }),
    isViewingCurrentMonth
      ? supabase
          .from("transactions")
          .select("id")
          .eq("user_id", user.id)
          .eq("transaction_date", lastDayOfPreviousMonth)
          .eq("note", "Biaya Admin Rekening")
          .limit(1)
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (transactionsResult.error) {
    throw new Error(`Gagal memuat transaksi: ${transactionsResult.error.message}`);
  }
  if (categoriesResult.error) {
    throw new Error(`Gagal memuat kategori: ${categoriesResult.error.message}`);
  }
  if (walletsResult.error) {
    throw new Error(`Gagal memuat dompet: ${walletsResult.error.message}`);
  }

  const allTransactions = (transactionsResult.data ?? []) as TransactionRow[];
  const hasRolloverWallet = (walletsResult.data ?? []).some((w) => w.is_rollover_enabled);
  const hasRolloverThisMonth = !isViewingCurrentMonth || !hasRolloverWallet
    ? true
    : allTransactions.some((t) => isRolloverTransaction(t.note)) ||
      Boolean(adminFeeMarkersResult.data && adminFeeMarkersResult.data.length > 0);
  const categories = (categoriesResult.data ?? []) as CategoryOption[];
  const walletOptions = (walletsResult.data ?? []).map((w) => ({ id: w.id, name: w.name }));
  const walletsMap = new Map(walletOptions.map((w) => [w.id, w.name]));

  const activeFilterCategories = categories
    .filter((category) => !category.archived_at)
    .map((category) => ({
      id: category.id,
      name: category.name,
      type: category.type,
    }));

  const selectedCategoryFromData = (() => {
    if (!selectedCategoryId) return null;
    const fromActive = activeFilterCategories.find((category) => category.id === selectedCategoryId);
    if (fromActive) return fromActive;

    const fromTransactions = allTransactions.find(
      (item) => toCategory(item.categories)?.id === selectedCategoryId,
    );
    const relation = fromTransactions ? toCategory(fromTransactions.categories) : null;
    if (!relation?.id || !relation?.name || !relation?.type) return null;
    return {
      id: relation.id,
      name: `${relation.name} (arsip)`,
      type: relation.type,
    };
  })();

  const filterCategories =
    selectedCategoryFromData &&
    !activeFilterCategories.some((category) => category.id === selectedCategoryFromData.id)
      ? [...activeFilterCategories, selectedCategoryFromData]
      : activeFilterCategories;

  const filteredBySearch = allTransactions.filter((item) =>
    matchesSearch(item, searchQuery, walletsMap),
  );

  const filteredByType = filteredBySearch.filter((item) =>
    selectedType === "all" ? true : item.type === selectedType,
  );

  const filteredByCategory = filteredByType.filter((item) => {
    if (!selectedCategoryId) return true;
    const category = toCategory(item.categories);
    return category?.id === selectedCategoryId;
  });

  const filteredByWallet = filteredByCategory.filter((item) => {
    if (!selectedWalletId) return true;
    return (
      item.wallet_id === selectedWalletId ||
      item.destination_wallet_id === selectedWalletId
    );
  });

  const sortedTransactions = [...filteredByWallet].sort((a, b) => {
    if (selectedSort === "date_asc") {
      const dateDiff = a.transaction_date.localeCompare(b.transaction_date);
      if (dateDiff !== 0) return dateDiff;
      return (a.created_at ?? "").localeCompare(b.created_at ?? "");
    }
    if (selectedSort === "amount_desc") {
      const amountDiff = Number(b.amount) - Number(a.amount);
      if (amountDiff !== 0) return amountDiff;
      return b.transaction_date.localeCompare(a.transaction_date);
    }
    if (selectedSort === "amount_asc") {
      const amountDiff = Number(a.amount) - Number(b.amount);
      if (amountDiff !== 0) return amountDiff;
      return b.transaction_date.localeCompare(a.transaction_date);
    }
    const dateDiff = b.transaction_date.localeCompare(a.transaction_date);
    if (dateDiff !== 0) return dateDiff;
    return (b.created_at ?? "").localeCompare(a.created_at ?? "");
  });

  const totalCount = sortedTransactions.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / ITEMS_PER_PAGE));
  const from = (currentPage - 1) * ITEMS_PER_PAGE;
  const to = from + ITEMS_PER_PAGE;
  const paginatedTransactions = sortedTransactions.slice(from, to);

  if (currentPage > totalPages) {
    const next = new URLSearchParams();
    next.set("month", selectedMonth);
    if (searchQuery) next.set("search", searchQuery);
    if (selectedType !== "all") next.set("type", selectedType);
    if (selectedCategoryId) next.set("category", selectedCategoryId);
    if (selectedWalletId) next.set("wallet", selectedWalletId);
    if (selectedSort !== "date_desc") next.set("sort", selectedSort);
    if (totalPages > 1) next.set("page", String(totalPages));
    redirect(`/transactions?${next.toString()}`);
  }

  const buildPageHref = (page: number) => {
    const next = new URLSearchParams();
    next.set("month", selectedMonth);
    if (searchQuery) next.set("search", searchQuery);
    if (selectedType !== "all") next.set("type", selectedType);
    if (selectedCategoryId) next.set("category", selectedCategoryId);
    if (selectedWalletId) next.set("wallet", selectedWalletId);
    if (selectedSort !== "date_desc") next.set("sort", selectedSort);
    if (page > 1) next.set("page", String(page));
    return `/transactions?${next.toString()}`;
  };

  const paginationItems = getPaginationItems(currentPage, totalPages);
  const mobilePaginationItems = getMobilePaginationItems(currentPage, totalPages);
  const highlightQuery = searchQuery;

  const monthlyIncome = filteredByWallet
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const monthlyExpense = filteredByWallet
    .filter((t) => t.type === "expense" && !isRolloverTransaction(t.note))
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const csvRows: CsvTransactionRow[] = sortedTransactions.map((tx) => {
    const cat = toCategory(tx.categories);
    return {
      transaction_date: tx.transaction_date,
      type: tx.type,
      categoryName: cat?.name ?? (tx.type === "transfer" ? "Transfer" : tx.type === "adjustment" ? "Koreksi" : "Tanpa kategori"),
      walletName: walletsMap.get(tx.wallet_id || "") ?? "",
      destinationWalletName: walletsMap.get(tx.destination_wallet_id || "") ?? "",
      note: tx.note ?? "",
      amount: Number(tx.amount),
    };
  });

  const hasAnyActiveFilter =
    Boolean(searchQuery) ||
    selectedType !== "all" ||
    Boolean(selectedCategoryId) ||
    Boolean(selectedWalletId) ||
    selectedSort !== "date_desc";

  // Build daily totals across ALL matching transactions in this month so pagination preserves accurate daily subtotals
  const fullDayTotalsMap = buildDailyTotalsMap(sortedTransactions, isRolloverTransaction);
  const dailyGroups = groupTransactionsByDay(
    paginatedTransactions,
    today,
    fullDayTotalsMap,
    isRolloverTransaction,
  );

  const renderDesktopRow = (transaction: TransactionRow) => {
    const category = toCategory(transaction.categories);
    const walletName = walletsMap.get(transaction.wallet_id || "");
    const visuals = getCategoryVisuals(category?.name || "", transaction.type);
    const isRollover = isRolloverTransaction(transaction.note);

    return (
      <TransactionTableRow
        key={transaction.id}
        href={`/transactions/${transaction.id}/edit`}
      >
        <td className="px-3.5 lg:px-4 py-3 align-middle">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${visuals.bg}`}>
              {visuals.icon}
            </div>
            <div className="min-w-0">
              <p className="truncate font-medium text-[13px] lg:text-sm" style={{ color: "var(--lk-text)" }}>
                {transaction.type === "transfer"
                  ? `${walletName || "Dompet"} ➔ ${walletsMap.get(transaction.destination_wallet_id || "") || "Tujuan"}`
                  : transaction.type === "adjustment"
                    ? `${walletName || "Dompet"} (Koreksi)`
                    : category?.name
                      ? highlightText(category.name, highlightQuery)
                      : "Tanpa kategori"}
              </p>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs" style={{ color: "var(--lk-text-faint)" }}>
                {walletName && transaction.type !== "transfer" ? (
                  <span>{highlightText(walletName, highlightQuery)}</span>
                ) : null}
                {!isDateSorted ? (
                  <span>{walletName && transaction.type !== "transfer" ? "· " : ""}{formatDate(transaction.transaction_date)}</span>
                ) : null}
              </div>
            </div>
          </div>
        </td>

        <td className="hidden lg:table-cell px-3.5 py-3 align-middle whitespace-nowrap">
          {renderTypeChip(transaction.type)}
        </td>

        <td className="px-3.5 lg:px-4 py-3 align-middle text-xs lg:text-sm max-w-[170px] xl:max-w-xs" style={{ color: "var(--lk-text-muted)" }}>
          {transaction.note ? (
            <span className="line-clamp-2">
              {highlightText(transaction.note, highlightQuery)}
              {isRollover ? (
                <span
                  className="ml-1.5 inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium"
                  style={{ backgroundColor: "var(--lk-surface-raised)", color: "var(--lk-text-muted)" }}
                >
                  Rollover
                </span>
              ) : null}
            </span>
          ) : (
            <span style={{ color: "var(--lk-text-faint)" }}>—</span>
          )}
        </td>

        <td
          className="px-3.5 lg:px-4 py-3 align-middle text-right figure whitespace-nowrap text-xs lg:text-sm"
          style={{
            color:
              transaction.type === "income"
                ? "var(--lk-income)"
                : transaction.type === "transfer"
                  ? "var(--lk-text-muted)"
                  : "var(--lk-text)",
          }}
        >
          {renderSignedAmount(transaction.type, Number(transaction.amount))}
        </td>

        <td className="px-3 lg:px-4 py-3 align-middle text-right whitespace-nowrap">
          <div className="inline-flex items-center justify-end gap-1 opacity-90 group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-150">
            {(transaction.type === "income" || transaction.type === "expense") && (
              <DuplicateTransactionButton
                id={transaction.id}
                label=""
                iconSize={15}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--lk-text-muted)] transition-colors hover:bg-[var(--lk-surface-hover)] hover:text-[var(--lk-text)]"
              />
            )}
            <EditTransactionButton
              id={transaction.id}
              label=""
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--lk-text-muted)] transition-colors hover:bg-[var(--lk-surface-hover)] hover:text-[var(--lk-text)]"
            />
            <DeleteTransactionButton
              id={transaction.id}
              action={deleteTransaction}
              label=""
              iconSize={15}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--lk-text-muted)] transition-colors hover:bg-[var(--lk-expense-bg)] hover:text-[var(--lk-expense)]"
            />
          </div>
        </td>
      </TransactionTableRow>
    );
  };

  return (
    <AppShell
      className="transactions-page journal-transactions"
      activeNav="transactions"
      month={selectedMonth}
      maxWidth="7xl"
      eyebrow="Aktivitas keuangan"
      heroIcon={<ReceiptText size={19} />}
      title="Daftar transaksi"
      description="Pemasukan, pengeluaran, dan transfer pada bulan terpilih"
      headerActionsClassName="hidden md:flex md:items-center md:gap-2.5"
      headerActions={
        <div className="flex items-center gap-2.5">
          <Suspense fallback={<div className="h-9 w-[165px] animate-pulse rounded-xl bg-[var(--lk-surface-raised)]" />}>
            <MonthFilter
              selectedMonth={selectedMonth}
              compact
              showCalendarIcon
              className="w-[165px] shrink-0"
              buttonClassName="btn-secondary h-9 w-full min-w-0 justify-between gap-2 rounded-xl px-3 text-[13px] font-medium transition-colors duration-150"
            />
          </Suspense>
          <ExportTransactionsCsvButton
            rows={csvRows}
            filename={`finance-journal-${selectedMonth}.csv`}
            className="btn-secondary h-9 shrink-0 gap-2 rounded-xl px-3.5 text-xs font-medium"
          />
          <Link
            href="/transactions/new"
            className="btn-primary h-9 shrink-0 flex items-center gap-1.5 rounded-xl px-4 text-sm font-medium shadow-xs"
          >
            <Plus size={16} />
            <span>Catat transaksi</span>
          </Link>
        </div>
      }
      mobileActions={
        <Suspense fallback={<div className="h-10 w-full animate-pulse rounded-md bg-[var(--lk-surface-raised)]" />}>
          <TransactionMobileFilter
            selectedMonth={selectedMonth}
            totalIncome={monthlyIncome}
            totalExpense={monthlyExpense}
            categories={filterCategories}
            wallets={walletOptions}
            selectedType={selectedType}
            selectedCategoryId={selectedCategoryId}
            selectedWalletId={selectedWalletId}
            selectedSort={selectedSort}
            searchSlot={
              <TransactionsSearch
                defaultValue={searchValue}
                className="flex-1 min-w-0"
                placeholder="Cari catatan, dompet, nominal..."
                smallScreenPlaceholder="Cari transaksi..."
                useSmallScreenPlaceholder
              />
            }
            csvSlot={
              <ExportTransactionsCsvButton
                rows={csvRows}
                filename={`finance-journal-${selectedMonth}.csv`}
                iconOnly
                className="btn-secondary h-10 w-10 shrink-0 items-center justify-center px-0"
              />
            }
          />
        </Suspense>
      }
    >
      {/* Top 3-Card Bento KPI Strip (Tablet & Desktop) — matches Stitch Forest Ledger V2 */}
      <div className="hidden md:grid md:grid-cols-3 gap-4 mb-4">
        <div className="stat-card flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--lk-text-faint)" }}>
              Total pemasukan
            </span>
            <span
              className="flex h-7 w-7 items-center justify-center rounded-lg"
              style={{ backgroundColor: "var(--lk-income-bg)", color: "var(--lk-income)" }}
              aria-hidden="true"
            >
              <ArrowUpRight size={15} />
            </span>
          </div>
          <span className="mt-2 text-2xl font-bold figure whitespace-nowrap" style={{ color: monthlyIncome > 0 ? "var(--lk-income)" : "var(--lk-text)" }}>
            {monthlyIncome > 0 ? "+" : ""}<CurrencyAmount amountIDR={monthlyIncome} />
          </span>
        </div>

        <div className="stat-card flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--lk-text-faint)" }}>
              Total pengeluaran
            </span>
            <span
              className="flex h-7 w-7 items-center justify-center rounded-lg"
              style={{ backgroundColor: "var(--lk-expense-bg)", color: "var(--lk-expense)" }}
              aria-hidden="true"
            >
              <ArrowDownRight size={15} />
            </span>
          </div>
          <span className="mt-2 text-2xl font-bold figure whitespace-nowrap" style={{ color: monthlyExpense > 0 ? "var(--lk-expense)" : "var(--lk-text)" }}>
            {monthlyExpense > 0 ? "\u2212" : ""}<CurrencyAmount amountIDR={monthlyExpense} />
          </span>
        </div>

        <div className="lk-hero-balance flex flex-col justify-between !p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--lk-hero-muted)" }}>
              Selisih bulan ini
            </span>
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
              style={{
                backgroundColor: monthlyIncome - monthlyExpense >= 0 ? "rgba(142, 248, 190, 0.16)" : "rgba(239, 91, 97, 0.22)",
                color: monthlyIncome - monthlyExpense >= 0 ? "var(--lk-hero-accent)" : "#fecaca",
              }}
            >
              <TrendingUp size={11} />
              {monthlyIncome - monthlyExpense >= 0 ? "Surplus" : "Defisit"}
            </span>
          </div>
          <span className="mt-2 text-2xl font-bold figure whitespace-nowrap text-white">
            {monthlyIncome - monthlyExpense > 0 ? "+" : ""}
            <CurrencyAmount amountIDR={monthlyIncome - monthlyExpense} />
          </span>
        </div>
      </div>

      {/* Unified Filter Toolbar (Tablet & Desktop — 2 clean rows at 1024px, 1 row at >=1280px) */}
      <div
        className="hidden md:flex md:flex-col xl:flex-row xl:items-center gap-3 p-3.5 sm:p-4 rounded-2xl border mb-4 shadow-xs"
        style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)" }}
      >
        <div className="w-full xl:w-[270px] shrink-0">
          <Suspense fallback={<div className="h-10 w-full animate-pulse rounded-md bg-[var(--lk-surface-raised)]" />}>
            <TransactionsSearch
              defaultValue={searchValue}
              className="w-full"
              placeholder="Cari transaksi, dompet..."
              enableShortcut
            />
          </Suspense>
        </div>
        <div className="flex-1 min-w-0">
          <Suspense fallback={<div className="h-10 w-full animate-pulse rounded-md bg-[var(--lk-surface-raised)]" />}>
            <TransactionsFilterControls
              categories={filterCategories}
              wallets={walletOptions}
              selectedType={selectedType}
              selectedCategoryId={selectedCategoryId}
              selectedWalletId={selectedWalletId}
              selectedSort={selectedSort}
            />
          </Suspense>
        </div>
      </div>

      {!hasRolloverThisMonth && (
        <div className="mb-4 rounded-xl p-4" style={{ backgroundColor: "var(--lk-primary-dim)", border: "1px solid var(--lk-border-strong)" }}>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="text-sm font-medium" style={{ color: "var(--lk-primary-light)" }}>
                Rollover saldo belum diterapkan
              </h3>
              <p className="mt-1 text-xs" style={{ color: "var(--lk-text-muted)" }}>
                Rollover dan biaya admin mengikuti pengaturan tiap dompet. Proses otomatis juga berjalan saat Ringkasan dibuka.
              </p>
            </div>
            <form action={runMonthlyRollover} className="shrink-0">
              <SubmitButton
                className="btn-primary h-9 rounded-lg px-4 text-xs font-medium border-none"
                pendingText="Memproses..."
              >
                Terapkan Rollover
              </SubmitButton>
            </form>
          </div>
        </div>
      )}

      <section
        className="w-full rounded-2xl border overflow-hidden shadow-xs"
        style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)" }}
      >
        {paginatedTransactions.length === 0 ? (
          <div className="p-6 text-center sm:p-10">
            <div className="mx-auto mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl text-[var(--lk-text-muted)]" style={{ backgroundColor: "var(--lk-surface-raised)" }}>
              <SearchX size={22} />
            </div>
            <h3 className="text-base font-medium" style={{ color: "var(--lk-text)" }}>
              {hasAnyActiveFilter ? "Transaksi tidak ditemukan" : "Belum ada transaksi bulan ini"}
            </h3>
            <p className="mx-auto mt-2 max-w-sm text-sm" style={{ color: "var(--lk-text-muted)" }}>
              {hasAnyActiveFilter
                ? "Coba ubah kata kunci, tipe transaksi, kategori, atau dompet agar data yang kamu cari muncul lagi."
                : "Mulai catat pemasukan atau pengeluaran supaya dashboard, laporan, dan estimasi kamu makin akurat."}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Link href="/transactions/new" className="btn-primary px-4 py-2 text-sm font-medium">
                Tambah transaksi
              </Link>
              {hasAnyActiveFilter ? (
                <Link href={`/transactions?month=${selectedMonth}`} className="btn-secondary px-4 py-2 text-sm font-medium">
                  Reset filter
                </Link>
              ) : null}
            </div>
          </div>
        ) : (
          <>
            {/* Mobile List View (< md) — grouped by day with daily subtotals & ⋮ reveal button */}
            <div className="md:hidden flex flex-col">
              {dailyGroups.map((group, dateIdx) => (
                <section key={`${group.date}-${dateIdx}`}>
                  <div
                    className={`flex items-center justify-between gap-2 px-4 py-2 border-b ${dateIdx > 0 ? "border-t" : ""}`}
                    style={{ backgroundColor: "var(--lk-surface-raised)", borderColor: "var(--lk-border)" }}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <p className="text-xs font-medium truncate" style={{ color: "var(--lk-text)" }}>
                        {formatDate(group.date)}
                      </p>
                      {group.relativeLabel ? (
                        <span
                          className="inline-flex shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium"
                          style={{ backgroundColor: "var(--lk-primary-dim)", color: "var(--lk-primary-light)" }}
                        >
                          {group.relativeLabel}
                        </span>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-2 shrink-0 text-[11px] figure">
                      {group.incomeTotal > 0 ? (
                        <span style={{ color: "var(--lk-income)" }}>
                          +<CurrencyAmount amountIDR={group.incomeTotal} />
                        </span>
                      ) : null}
                      {group.expenseTotal > 0 ? (
                        <span style={{ color: "var(--lk-text-muted)" }}>
                          {"\u2212"}<CurrencyAmount amountIDR={group.expenseTotal} />
                        </span>
                      ) : null}
                      {group.incomeTotal === 0 && group.expenseTotal === 0 ? (
                        <span style={{ color: "var(--lk-text-faint)" }}>{group.totalCount} aktivitas</span>
                      ) : null}
                    </div>
                  </div>

                  <div className="divide-y" style={{ borderColor: "var(--lk-border)" }}>
                    {group.items.map((transaction) => {
                      const category = toCategory(transaction.categories);
                      const amountValue = Number(transaction.amount);
                      const walletName = walletsMap.get(transaction.wallet_id || "");
                      const isRollover = isRolloverTransaction(transaction.note);

                      const categoryName =
                        transaction.type === "transfer"
                          ? `${walletName || "Dompet"} ➔ ${walletsMap.get(transaction.destination_wallet_id || "") || "Tujuan"}`
                          : transaction.type === "adjustment"
                            ? `${walletName || "Dompet"} (Koreksi)`
                            : category?.name || "Tanpa kategori";

                      const visuals = getCategoryVisuals(category?.name || "", transaction.type);
                      const secondaryText =
                        transaction.note
                          ? `${walletName && transaction.type !== "transfer" ? `${walletName} · ` : ""}${transaction.note}`
                          : walletName && transaction.type !== "transfer"
                            ? walletName
                            : null;

                      return (
                        <SwipeableRow
                          key={transaction.id}
                          showRevealButton
                          className="rounded-none"
                          actions={
                            <div className="flex h-full items-stretch">
                              {(transaction.type === "income" || transaction.type === "expense") && (
                                <DuplicateTransactionButton
                                  id={transaction.id}
                                  className="flex h-full w-16 items-center justify-center bg-[var(--lk-surface-raised)] text-[var(--lk-text-muted)] hover:bg-[var(--lk-surface-hover)] transition-colors"
                                  label=""
                                  iconSize={19}
                                />
                              )}
                              <DeleteTransactionButton
                                id={transaction.id}
                                action={deleteTransaction}
                                className="flex h-full w-16 items-center justify-center bg-[var(--lk-expense-bg)] text-[var(--lk-expense)]"
                                label=""
                                iconSize={19}
                              />
                            </div>
                          }
                          actionWidth={transaction.type === "income" || transaction.type === "expense" ? 128 : 64}
                        >
                          <Link href={`/transactions/${transaction.id}/edit`} className="block group">
                            <article
                              className="pl-4 pr-1.5 py-3 transition-colors active:opacity-80"
                              style={{ backgroundColor: "var(--lk-surface)" }}
                            >
                              <div className="flex items-center justify-between gap-2.5">
                                <div className="flex flex-1 items-center gap-3 min-w-0">
                                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${visuals.bg}`}>
                                    {visuals.icon}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      <p className="truncate font-medium text-sm text-[var(--lk-text)]">
                                        {transaction.type === "transfer" || transaction.type === "adjustment"
                                          ? categoryName
                                          : category?.name
                                            ? highlightText(category.name, highlightQuery)
                                            : "Tanpa kategori"}
                                      </p>
                                      {isRollover ? (
                                        <span className="chip-neutral !text-[10px] !px-1.5 !py-0 shrink-0">
                                          Rollover
                                        </span>
                                      ) : null}
                                    </div>
                                    {secondaryText ? (
                                      <p className="mt-0.5 truncate text-xs text-[var(--lk-text-muted)]">
                                        {highlightText(secondaryText, highlightQuery)}
                                      </p>
                                    ) : null}
                                  </div>
                                </div>

                                <div className="ml-auto flex flex-col items-end shrink-0 text-right">
                                  <p
                                    className="whitespace-nowrap text-sm figure"
                                    style={{
                                      color:
                                        transaction.type === "income"
                                          ? "var(--lk-income)"
                                          : transaction.type === "transfer"
                                            ? "var(--lk-text-muted)"
                                            : "var(--lk-text)",
                                    }}
                                  >
                                    {renderSignedAmount(transaction.type, amountValue)}
                                  </p>
                                  {transaction.type === "transfer" || transaction.type === "adjustment" ? (
                                    <span className="text-[11px]" style={{ color: "var(--lk-text-faint)" }}>
                                      {transaction.type === "transfer" ? "Transfer" : "Koreksi"}
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                            </article>
                          </Link>
                        </SwipeableRow>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>

            {/* Tablet & Desktop Table View (>= md) — fits cleanly at 1024px+ without clipping Aksi */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full caption-bottom text-sm border-collapse">
                <thead
                  className="[&_tr]:border-b"
                  style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface-raised)" }}
                >
                  <tr className="border-b" style={{ borderColor: "var(--lk-border)" }}>
                    <th className="h-10 px-3.5 lg:px-4 text-left align-middle font-medium text-xs" style={{ color: "var(--lk-text-muted)" }}>
                      Kategori &amp; Dompet
                    </th>
                    <th className="hidden lg:table-cell h-10 px-3.5 text-left align-middle font-medium text-xs" style={{ color: "var(--lk-text-muted)" }}>
                      Tipe
                    </th>
                    <th className="h-10 px-3.5 lg:px-4 text-left align-middle font-medium text-xs" style={{ color: "var(--lk-text-muted)" }}>
                      Catatan
                    </th>
                    <th className="h-10 px-3.5 lg:px-4 text-right align-middle font-medium text-xs" style={{ color: "var(--lk-text-muted)" }}>
                      Jumlah
                    </th>
                    <th className="h-10 px-3 lg:px-4 text-right align-middle font-medium text-xs w-[112px]" style={{ color: "var(--lk-text-muted)" }}>
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="[&_tr:last-child]:border-0">
                  {isDateSorted
                    ? dailyGroups.map((group, groupIdx) => (
                        <Fragment key={`${group.date}-${groupIdx}`}>
                          <tr
                            className="border-b"
                            style={{
                              borderColor: "var(--lk-border)",
                              backgroundColor: "var(--lk-surface-raised)",
                            }}
                          >
                            <td colSpan={5} className="px-3.5 lg:px-4 py-2">
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-medium" style={{ color: "var(--lk-text)" }}>
                                    {formatDate(group.date)}
                                  </span>
                                  {group.relativeLabel ? (
                                    <span
                                      className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium"
                                      style={{ backgroundColor: "var(--lk-primary-dim)", color: "var(--lk-primary-light)" }}
                                    >
                                      {group.relativeLabel}
                                    </span>
                                  ) : null}
                                  <span className="text-[11px]" style={{ color: "var(--lk-text-faint)" }}>
                                    · {group.totalCount} transaksi
                                  </span>
                                </div>

                                <div className="flex items-center gap-3 text-xs figure">
                                  {group.incomeTotal > 0 ? (
                                    <span style={{ color: "var(--lk-income)" }}>
                                      +<CurrencyAmount amountIDR={group.incomeTotal} />
                                    </span>
                                  ) : null}
                                  {group.expenseTotal > 0 ? (
                                    <span style={{ color: "var(--lk-text-muted)" }}>
                                      {"\u2212"}<CurrencyAmount amountIDR={group.expenseTotal} />
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                            </td>
                          </tr>
                          {group.items.map(renderDesktopRow)}
                        </Fragment>
                      ))
                    : paginatedTransactions.map(renderDesktopRow)}
                </tbody>
              </table>
            </div>

            {totalPages > 1 ? (
              <div className="p-3.5 border-t" style={{ borderColor: "var(--lk-border)" }}>
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <p className="text-xs md:text-sm" style={{ color: "var(--lk-text-muted)" }}>
                    <span className="md:hidden">
                      Hal. {currentPage}/{totalPages} &bull; {totalCount} transaksi
                    </span>
                    <span className="hidden md:inline">
                      Halaman {currentPage} dari {totalPages} · {totalCount} transaksi
                    </span>
                  </p>

                  <nav aria-label="Pagination transaksi" className="w-full md:hidden">
                    <div className="flex items-center justify-between gap-1.5">
                      {currentPage > 1 ? (
                        <Link
                          href={buildPageHref(currentPage - 1)}
                          aria-label="Halaman sebelumnya"
                          className="btn-secondary h-8 w-8 shrink-0 px-0"
                        >
                          <ChevronLeft size={14} />
                        </Link>
                      ) : (
                        <span
                          aria-hidden="true"
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[color:var(--lk-border)] bg-[var(--lk-surface)] text-[var(--lk-text-faint)]"
                        >
                          <ChevronLeft size={14} />
                        </span>
                      )}

                      <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5">
                        {mobilePaginationItems.map((item, index) =>
                          item ? (
                            <Link
                              key={`mobile-page-${item}`}
                              href={buildPageHref(item)}
                              aria-current={item === currentPage ? "page" : undefined}
                              className={
                                item === currentPage
                                  ? "inline-flex h-8 min-w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--lk-primary)] px-2.5 text-xs font-medium text-[var(--lk-primary-ink)]"
                                  : "btn-secondary h-8 min-w-8 shrink-0 px-2.5 text-xs"
                              }
                            >
                              {item}
                            </Link>
                          ) : (
                            <span
                              key={`mobile-ellipsis-${index}`}
                              className="inline-flex h-8 min-w-4 shrink-0 items-center justify-center px-0.5 text-xs text-[var(--lk-text-muted)]"
                            >
                              ...
                            </span>
                          ),
                        )}
                      </div>

                      {currentPage < totalPages ? (
                        <Link
                          href={buildPageHref(currentPage + 1)}
                          aria-label="Halaman berikutnya"
                          className="btn-secondary h-8 w-8 shrink-0 px-0"
                        >
                          <ChevronRight size={14} />
                        </Link>
                      ) : (
                        <span
                          aria-hidden="true"
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[color:var(--lk-border)] bg-[var(--lk-surface)] text-[var(--lk-text-faint)]"
                        >
                          <ChevronRight size={14} />
                        </span>
                      )}
                    </div>
                  </nav>

                  <nav aria-label="Pagination transaksi" className="hidden md:block md:w-auto">
                    <div className="flex items-center gap-1.5 md:min-w-0 md:flex-nowrap md:justify-end">
                      {currentPage > 1 ? (
                        <Link
                          href={buildPageHref(currentPage - 1)}
                          aria-label="Halaman sebelumnya"
                          className="btn-secondary h-9 w-9 shrink-0 px-0"
                        >
                          <ChevronLeft size={16} />
                        </Link>
                      ) : (
                        <span
                          aria-hidden="true"
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[color:var(--lk-border)] bg-[var(--lk-surface)] text-[var(--lk-text-faint)]"
                        >
                          <ChevronLeft size={16} />
                        </span>
                      )}

                      {paginationItems.map((item, index) =>
                        item ? (
                          <Link
                            key={`page-${item}`}
                            href={buildPageHref(item)}
                            aria-current={item === currentPage ? "page" : undefined}
                            className={
                              item === currentPage
                                ? "inline-flex h-9 min-w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--lk-primary)] px-3 text-sm font-medium text-[var(--lk-primary-ink)]"
                                : "btn-secondary h-9 min-w-9 shrink-0 px-3"
                            }
                          >
                            {item}
                          </Link>
                        ) : (
                          <span
                            key={`ellipsis-${index}`}
                            className="inline-flex h-9 min-w-9 shrink-0 items-center justify-center px-1 text-sm text-[var(--lk-text-muted)]"
                          >
                            ...
                          </span>
                        ),
                      )}

                      {currentPage < totalPages ? (
                        <Link
                          href={buildPageHref(currentPage + 1)}
                          aria-label="Halaman berikutnya"
                          className="btn-secondary h-9 w-9 shrink-0 px-0"
                        >
                          <ChevronRight size={16} />
                        </Link>
                      ) : (
                        <span
                          aria-hidden="true"
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[color:var(--lk-border)] bg-[var(--lk-surface)] text-[var(--lk-text-faint)]"
                        >
                          <ChevronRight size={16} />
                        </span>
                      )}
                    </div>
                  </nav>
                </div>
              </div>
            ) : (
              <div
                className="px-4 py-3 border-t flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs"
                style={{ borderColor: "var(--lk-border)", color: "var(--lk-text-muted)" }}
              >
                <span>{totalCount} transaksi tercatat</span>
                <span>Halaman 1 dari 1</span>
              </div>
            )}
          </>
        )}
      </section>
    </AppShell>
  );
}

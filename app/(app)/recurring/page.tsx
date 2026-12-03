import Link from "next/link";
import { Plus } from "lucide-react";
import AppShell from "@/components/layout/app-shell";
import PageHeaderIcon from "@/components/ui/page-header-icon";
import RecurringManager, { type RecurringRow } from "@/components/recurring/recurring-manager";
import { requireUser } from "@/lib/supabase/auth";
import { isMissingRelationError } from "@/lib/supabase/missing-relation";
import { syncDueAutoRecurring } from "@/lib/recurring/sync-server";
import { getCurrentDate } from "@/lib/utils/date";
import {
  applyRecurringNow,
  createRecurringTransaction,
  deleteRecurringTransaction,
  skipRecurringCycle,
  toggleRecurringActive,
  updateRecurringTransaction,
} from "@/app/(app)/recurring/actions";

export default async function RecurringPage() {
  const { supabase, user } = await requireUser();
  const today = getCurrentDate();

  await syncDueAutoRecurring(supabase, today);

  const recurringSelectWithAuto = `
    id,
    name,
    type,
    amount,
    category_id,
    wallet_id,
    note,
    frequency,
    day_of_month,
    next_due_date,
    last_applied_at,
    is_active,
    auto_apply,
    categories ( name ),
    wallets ( name )
  `;
  const recurringSelectLegacy = `
    id,
    name,
    type,
    amount,
    category_id,
    wallet_id,
    note,
    frequency,
    day_of_month,
    next_due_date,
    last_applied_at,
    is_active,
    categories ( name ),
    wallets ( name )
  `;

  const [initialRecurringResult, walletsResult, categoriesResult] = await Promise.all([
    supabase
      .from("recurring_transactions")
      .select(recurringSelectWithAuto)
      .eq("user_id", user.id)
      .order("is_active", { ascending: false })
      .order("next_due_date", { ascending: true }),
    supabase
      .from("wallets")
      .select("id, name, type")
      .eq("user_id", user.id)
      .order("type", { ascending: true })
      .order("name", { ascending: true }),
    supabase
      .from("categories")
      .select("id, name, type")
      .in("type", ["income", "expense"])
      .is("archived_at", null)
      .order("name", { ascending: true }),
  ]);

  if (walletsResult.error || categoriesResult.error) {
    throw new Error("Data dompet atau kategori belum dapat dimuat.");
  }

  let recurringData: Array<{
    id: string;
    name: string;
    type: string;
    amount: number | string;
    category_id: string | null;
    wallet_id: string;
    note: string | null;
    frequency: string;
    day_of_month: number | null;
    next_due_date: string;
    last_applied_at: string | null;
    is_active: boolean;
    auto_apply?: boolean | null;
    categories: { name: string } | { name: string }[] | null;
    wallets: { name: string } | { name: string }[] | null;
  }> = (initialRecurringResult.data ?? []) as unknown as Array<{
    id: string;
    name: string;
    type: string;
    amount: number | string;
    category_id: string | null;
    wallet_id: string;
    note: string | null;
    frequency: string;
    day_of_month: number | null;
    next_due_date: string;
    last_applied_at: string | null;
    is_active: boolean;
    auto_apply?: boolean | null;
    categories: { name: string } | { name: string }[] | null;
    wallets: { name: string } | { name: string }[] | null;
  }>;
  let recurringError = initialRecurringResult.error;

  if (
    recurringError &&
    (recurringError.code === "42703" || recurringError.message.includes("auto_apply"))
  ) {
    const legacyResult = await supabase
      .from("recurring_transactions")
      .select(recurringSelectLegacy)
      .eq("user_id", user.id)
      .order("is_active", { ascending: false })
      .order("next_due_date", { ascending: true });
    recurringData = (legacyResult.data ?? []) as unknown as typeof recurringData;
    recurringError = legacyResult.error;
  }

  const migrationRequired = isMissingRelationError(recurringError);
  if (recurringError && !migrationRequired) {
    throw new Error(`Gagal memuat jadwal transaksi rutin: ${recurringError.message}`);
  }

  const items: RecurringRow[] = recurringData.map((row) => {
    const category = Array.isArray(row.categories) ? row.categories[0] : row.categories;
    const wallet = Array.isArray(row.wallets) ? row.wallets[0] : row.wallets;
    return {
      id: row.id,
      name: row.name,
      type: row.type === "income" ? "income" : "expense",
      amount: Number(row.amount),
      category_id: row.category_id ?? null,
      categoryName: category?.name ?? null,
      wallet_id: row.wallet_id,
      walletName: wallet?.name ?? "Dompet",
      note: row.note ?? null,
      frequency: row.frequency === "weekly" ? "weekly" : "monthly",
      day_of_month: row.day_of_month ?? null,
      next_due_date: row.next_due_date,
      last_applied_at: row.last_applied_at ?? null,
      is_active: Boolean(row.is_active),
      auto_apply: Boolean(row.auto_apply),
    };
  });

  const wallets = walletsResult.data ?? [];
  const categories = (categoriesResult.data ?? [])
    .filter((c): c is { id: string; name: string; type: "income" | "expense" } =>
      c.type === "income" || c.type === "expense",
    );

  return (
    <AppShell
      className="bg-[var(--lk-bg)]"
      activeNav="recurring"
      maxWidth="6xl"
      eyebrow="Jadwal & Pengingat"
      heroIcon={<PageHeaderIcon variant="recurring" />}
      title="Tagihan dan transaksi rutin"
      description="Kelola langganan, tagihan bulanan, serta pemasukan tetap — bisa catat otomatis atau pengingat 1-klik."
      headerActions={
        <Link href="/transactions/new" className="btn-primary h-9 rounded-xl px-4 gap-1.5 text-sm font-medium shadow-xs">
          <Plus size={16} />
          Catat transaksi
        </Link>
      }
    >
      <RecurringManager
        items={items}
        wallets={wallets}
        categories={categories}
        today={today}
        migrationRequired={migrationRequired}
        createAction={createRecurringTransaction}
        updateAction={updateRecurringTransaction}
        toggleAction={toggleRecurringActive}
        deleteAction={deleteRecurringTransaction}
        applyAction={applyRecurringNow}
        skipAction={skipRecurringCycle}
      />
    </AppShell>
  );
}

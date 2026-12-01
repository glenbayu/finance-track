import Link from "next/link";
import { Plus, Repeat } from "lucide-react";
import AppShell from "@/components/layout/app-shell";
import RecurringManager, { type RecurringRow } from "@/components/recurring/recurring-manager";
import { requireUser } from "@/lib/supabase/auth";
import { isMissingRelationError } from "@/lib/supabase/missing-relation";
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

  const [recurringResult, walletsResult, categoriesResult] = await Promise.all([
    supabase
      .from("recurring_transactions")
      .select(`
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
      `)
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

  const migrationRequired = isMissingRelationError(recurringResult.error);
  if (recurringResult.error && !migrationRequired) {
    throw new Error(`Gagal memuat jadwal transaksi rutin: ${recurringResult.error.message}`);
  }

  const items: RecurringRow[] = (recurringResult.data ?? []).map((row) => {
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
      maxWidth="7xl"
      eyebrow="Jadwal & Pengingat"
      heroIcon={<Repeat size={19} strokeWidth={2.2} />}
      title="Tagihan dan transaksi rutin"
      description="Kelola langganan, tagihan bulanan, serta pemasukan tetap dan catat 1-klik saat jatuh tempo."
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

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentDate } from "@/lib/utils/date";
import { isMissingRelationError } from "@/lib/supabase/missing-relation";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [walletsRes, categoriesRes, recentTxRes, templatesRes, receivablesRes] = await Promise.all([
    supabase
      .from("wallets")
      .select("id, name, type")
      .eq("user_id", user.id)
      .order("name", { ascending: true }),
    supabase
      .from("categories")
      .select("id, name, type")
      .or(`user_id.eq.${user.id},user_id.is.null`)
      .is("archived_at", null)
      .in("type", ["income", "expense"])
      .order("name", { ascending: true }),
    supabase
      .from("transactions")
      .select("category_id")
      .eq("user_id", user.id)
      .not("category_id", "is", null)
      .order("transaction_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("quick_add_templates")
      .select("id, name, type, category_id, amount, note")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true })
      .limit(4),
    supabase
      .from("receivables")
      .select("id, receivable_wallet_id, counterparty_name, amount, paid_amount, status")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  if (walletsRes.error || categoriesRes.error) {
    return NextResponse.json(
      { error: "Gagal memuat konteks transaksi." },
      { status: 500 },
    );
  }

  const recentCategoryIds: string[] = [];
  const seenCategories = new Set<string>();
  for (const row of recentTxRes.data ?? []) {
    if (row.category_id && !seenCategories.has(row.category_id)) {
      seenCategories.add(row.category_id);
      recentCategoryIds.push(row.category_id);
    }
  }

  const templates =
    templatesRes.error && isMissingRelationError(templatesRes.error)
      ? []
      : (templatesRes.data ?? []);

  const receivableRows =
    receivablesRes.error && isMissingRelationError(receivablesRes.error)
      ? []
      : (receivablesRes.data ?? []);

  const openReceivables = receivableRows
    .filter((r) => r.status === "open")
    .map((r) => ({
      id: r.id,
      receivable_wallet_id: r.receivable_wallet_id,
      counterparty_name: r.counterparty_name,
      amount: Number(r.amount),
      paid_amount: Number(r.paid_amount),
    }));

  const counterpartySuggestions: string[] = [];
  const seenCounterparties = new Set<string>();
  for (const row of receivableRows) {
    const clean = String(row.counterparty_name ?? "").trim();
    const key = clean.toLowerCase();
    if (clean && !seenCounterparties.has(key)) {
      seenCounterparties.add(key);
      counterpartySuggestions.push(clean);
    }
  }

  return NextResponse.json({
    wallets: walletsRes.data ?? [],
    categories: categoriesRes.data ?? [],
    recentCategoryIds,
    templates,
    openReceivables,
    counterpartySuggestions,
    defaultDate: getCurrentDate(),
  });
}

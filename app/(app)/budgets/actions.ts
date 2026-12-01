"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/auth";
import { getPreviousMonth } from "@/lib/utils/date";
import { isSystemRolloverCategory } from "@/lib/budgets/filter";

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

export type BudgetActionResult = {
  ok: boolean;
  error?: string;
  copiedCount?: number;
};

function parseValidMonth(value: FormDataEntryValue | null): string | null {
  const month = String(value || "").trim();
  return MONTH_REGEX.test(month) ? month : null;
}

function revalidateBudgetPaths() {
  revalidatePath("/budgets");
  revalidatePath("/");
  revalidatePath("/reports");
  revalidatePath("/transactions");
}

export async function upsertBudgetAction(formData: FormData): Promise<BudgetActionResult> {
  const { supabase, user } = await requireUser();
  const categoryId = String(formData.get("category_id") || "").trim();
  const month = parseValidMonth(formData.get("month"));
  const amount = Number(String(formData.get("amount") || "").replace(/\D/g, ""));

  if (!categoryId) return { ok: false, error: "Kategori wajib dipilih." };
  if (!month) return { ok: false, error: "Format bulan tidak valid." };
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: "Nominal anggaran harus lebih dari Rp 0." };
  }

  const { data: category, error: categoryError } = await supabase
    .from("categories")
    .select("id, type")
    .eq("id", categoryId)
    .or(`user_id.eq.${user.id},user_id.is.null`)
    .is("archived_at", null)
    .single();

  if (categoryError || !category || category.type !== "expense") {
    return { ok: false, error: "Kategori anggaran tidak valid." };
  }

  const { error } = await supabase.from("budgets").upsert(
    {
      user_id: user.id,
      category_id: categoryId,
      month,
      amount,
    },
    { onConflict: "user_id,category_id,month", ignoreDuplicates: false },
  );

  if (error) return { ok: false, error: "Anggaran gagal disimpan." };
  revalidateBudgetPaths();
  return { ok: true };
}

export async function copyPreviousMonthBudgetsAction(
  formData: FormData,
): Promise<BudgetActionResult> {
  const { supabase, user } = await requireUser();
  const targetMonth = parseValidMonth(formData.get("month"));
  if (!targetMonth) return { ok: false, error: "Format bulan tidak valid." };
  const previousMonth = getPreviousMonth(targetMonth);

  const [prevBudgetsRes, activeCategoriesRes, existingTargetRes] = await Promise.all([
    supabase
      .from("budgets")
      .select("category_id, amount")
      .eq("user_id", user.id)
      .eq("month", previousMonth),
    supabase
      .from("categories")
      .select("id, name, type")
      .or(`user_id.eq.${user.id},user_id.is.null`)
      .eq("type", "expense")
      .is("archived_at", null),
    supabase
      .from("budgets")
      .select("category_id")
      .eq("user_id", user.id)
      .eq("month", targetMonth),
  ]);

  if (prevBudgetsRes.error) return { ok: false, error: "Gagal membaca anggaran bulan lalu." };
  if (activeCategoriesRes.error) return { ok: false, error: "Gagal membaca kategori aktif." };
  if (existingTargetRes.error) return { ok: false, error: "Gagal memeriksa anggaran bulan ini." };

  const validCategoryIds = new Set(
    (activeCategoriesRes.data ?? [])
      .filter((c) => !isSystemRolloverCategory(c.name))
      .map((c) => c.id),
  );
  const existingCategoryIds = new Set((existingTargetRes.data ?? []).map((b) => b.category_id));

  const rowsToInsert = (prevBudgetsRes.data ?? [])
    .filter(
      (b) =>
        validCategoryIds.has(b.category_id) &&
        !existingCategoryIds.has(b.category_id) &&
        Number(b.amount) > 0,
    )
    .map((b) => ({
      user_id: user.id,
      category_id: b.category_id,
      month: targetMonth,
      amount: Number(b.amount),
    }));

  if (!rowsToInsert.length) {
    return { ok: true, copiedCount: 0 };
  }

  const { error } = await supabase
    .from("budgets")
    .upsert(rowsToInsert, {
      onConflict: "user_id,category_id,month",
      ignoreDuplicates: true,
    });

  if (error) return { ok: false, error: "Gagal menyalin anggaran dari bulan lalu." };
  revalidateBudgetPaths();
  return { ok: true, copiedCount: rowsToInsert.length };
}

export async function deleteBudgetAction(formData: FormData): Promise<BudgetActionResult> {
  const { supabase, user } = await requireUser();
  const budgetId = String(formData.get("budget_id") || "").trim();

  if (!budgetId) return { ok: false, error: "Anggaran tidak valid." };

  const { data: budget, error: readError } = await supabase
    .from("budgets")
    .select("id")
    .eq("id", budgetId)
    .eq("user_id", user.id)
    .single();

  if (readError || !budget) return { ok: false, error: "Anggaran tidak ditemukan." };

  const { error } = await supabase
    .from("budgets")
    .delete()
    .eq("id", budgetId)
    .eq("user_id", user.id);

  if (error) return { ok: false, error: "Anggaran gagal dihapus." };
  revalidateBudgetPaths();
  return { ok: true };
}

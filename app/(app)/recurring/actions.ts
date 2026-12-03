"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/auth";
import { isMissingRelationError } from "@/lib/supabase/missing-relation";
import { advanceDueDatePastToday, computeNextDueDate, type RecurringFrequency } from "@/lib/recurring/schedule";
import { syncDueAutoRecurring } from "@/lib/recurring/sync-server";
import { forceRecalculateRollovers } from "@/lib/transactions/rollover";
import { getCurrentDate, getCurrentMonth, isDateValue, normalizeTransactionDate } from "@/lib/utils/date";

export type RecurringActionResult = {
  ok: boolean;
  error?: string;
  nextDueDate?: string;
  autoAppliedCount?: number;
};

function revalidateRecurringPaths(includeTransactions = false) {
  revalidatePath("/recurring");
  revalidatePath("/");
  if (includeTransactions) {
    revalidatePath("/transactions");
    revalidatePath("/transactions/new");
    revalidatePath("/wallets");
    revalidatePath("/reports");
    revalidatePath("/budgets");
  }
}

function parsePositiveRupiah(raw: FormDataEntryValue | null): number | null {
  const cleaned = String(raw ?? "").replace(/[^\d.-]/g, "").trim();
  const value = Number(cleaned);
  if (!cleaned || !Number.isFinite(value) || value <= 0) return null;
  return Math.round(value);
}

function parseRecurringType(raw: FormDataEntryValue | null): "income" | "expense" | null {
  const value = String(raw ?? "").trim();
  if (value === "income" || value === "expense") return value;
  return null;
}

function parseRecurringFrequency(raw: FormDataEntryValue | null): RecurringFrequency | null {
  const value = String(raw ?? "").trim();
  if (value === "monthly" || value === "weekly") return value;
  return null;
}

export async function createRecurringTransaction(
  formData: FormData,
): Promise<RecurringActionResult> {
  const { supabase, user } = await requireUser();

  const name = String(formData.get("name") ?? "").trim();
  const type = parseRecurringType(formData.get("type"));
  const amount = parsePositiveRupiah(formData.get("amount"));
  const walletId = String(formData.get("wallet_id") ?? "").trim();
  const rawCategoryId = String(formData.get("category_id") ?? "").trim();
  const frequency = parseRecurringFrequency(formData.get("frequency"));
  const nextDueDate = String(formData.get("next_due_date") ?? "").trim();
  const note = String(formData.get("note") ?? "").trim();
  const autoApply = String(formData.get("auto_apply") ?? "true").trim() !== "false";
  const applyCurrentCycle = String(formData.get("apply_current_cycle") ?? "true").trim() !== "false";

  if (!name) return { ok: false, error: "Nama jadwal rutin wajib diisi." };
  if (name.length > 100) return { ok: false, error: "Nama jadwal maksimal 100 karakter." };
  if (!type) return { ok: false, error: "Jenis transaksi rutin tidak valid." };
  if (!amount) return { ok: false, error: "Nominal harus lebih dari Rp 0." };
  if (!walletId) return { ok: false, error: "Pilih dompet terlebih dahulu." };
  if (!frequency) return { ok: false, error: "Frekuensi jadwal tidak valid." };
  if (!isDateValue(nextDueDate)) return { ok: false, error: "Tanggal jatuh tempo tidak valid." };
  if (note.length > 140) return { ok: false, error: "Catatan maksimal 140 karakter." };

  const { data: wallet, error: walletError } = await supabase
    .from("wallets")
    .select("id")
    .eq("id", walletId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (walletError || !wallet) {
    return { ok: false, error: "Dompet tidak valid atau bukan milik akun ini." };
  }

  let validatedCategoryId: string | null = null;
  if (rawCategoryId) {
    const { data: cat, error: catError } = await supabase
      .from("categories")
      .select("id")
      .eq("id", rawCategoryId)
      .eq("type", type)
      .is("archived_at", null)
      .maybeSingle();

    if (catError || !cat) {
      return { ok: false, error: "Kategori tidak valid atau tidak sesuai dengan jenis transaksi." };
    }
    validatedCategoryId = cat.id;
  }

  const today = getCurrentDate();
  const dayOfMonth = frequency === "monthly" ? Number(nextDueDate.split("-")[2]) : null;
  const effectiveNextDueDate =
    autoApply && nextDueDate <= today && !applyCurrentCycle
      ? advanceDueDatePastToday(nextDueDate, today, frequency, dayOfMonth)
      : nextDueDate;

  const { error } = await supabase.from("recurring_transactions").insert({
    user_id: user.id,
    name,
    type,
    amount,
    wallet_id: walletId,
    category_id: validatedCategoryId,
    note: note || null,
    frequency,
    day_of_month: dayOfMonth,
    next_due_date: effectiveNextDueDate,
    is_active: true,
    auto_apply: autoApply,
  });

  if (error) {
    if (error.code === "42703" || error.message?.includes("auto_apply")) {
      return {
        ok: false,
        error: "Fitur catat otomatis membutuhkan migrasi SQL terbaru di Supabase terlebih dahulu.",
      };
    }
    if (isMissingRelationError(error)) {
      return {
        ok: false,
        error: "Tabel transaksi rutin belum tersedia di database. Jalankan migrasi SQL terbaru di Supabase terlebih dahulu.",
      };
    }
    return { ok: false, error: error.message || "Jadwal rutin gagal disimpan." };
  }

  if (autoApply && effectiveNextDueDate <= today && applyCurrentCycle) {
    const appliedCount = await syncDueAutoRecurring(supabase, today);
    revalidateRecurringPaths(true);
    return { ok: true, autoAppliedCount: appliedCount };
  }

  revalidateRecurringPaths();
  return { ok: true };
}

export async function updateRecurringTransaction(
  formData: FormData,
): Promise<RecurringActionResult> {
  const { supabase, user } = await requireUser();

  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const type = parseRecurringType(formData.get("type"));
  const amount = parsePositiveRupiah(formData.get("amount"));
  const walletId = String(formData.get("wallet_id") ?? "").trim();
  const rawCategoryId = String(formData.get("category_id") ?? "").trim();
  const frequency = parseRecurringFrequency(formData.get("frequency"));
  const nextDueDate = String(formData.get("next_due_date") ?? "").trim();
  const note = String(formData.get("note") ?? "").trim();
  const autoApply = String(formData.get("auto_apply") ?? "true").trim() !== "false";
  const applyCurrentCycle = String(formData.get("apply_current_cycle") ?? "true").trim() !== "false";

  if (!id) return { ok: false, error: "ID jadwal rutin tidak valid." };
  if (!name) return { ok: false, error: "Nama jadwal rutin wajib diisi." };
  if (name.length > 100) return { ok: false, error: "Nama jadwal maksimal 100 karakter." };
  if (!type) return { ok: false, error: "Jenis transaksi rutin tidak valid." };
  if (!amount) return { ok: false, error: "Nominal harus lebih dari Rp 0." };
  if (!walletId) return { ok: false, error: "Pilih dompet terlebih dahulu." };
  if (!frequency) return { ok: false, error: "Frekuensi jadwal tidak valid." };
  if (!isDateValue(nextDueDate)) return { ok: false, error: "Tanggal jatuh tempo tidak valid." };
  if (note.length > 140) return { ok: false, error: "Catatan maksimal 140 karakter." };

  const { data: wallet, error: walletError } = await supabase
    .from("wallets")
    .select("id")
    .eq("id", walletId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (walletError || !wallet) {
    return { ok: false, error: "Dompet tidak valid atau bukan milik akun ini." };
  }

  let validatedCategoryId: string | null = null;
  if (rawCategoryId) {
    const { data: cat, error: catError } = await supabase
      .from("categories")
      .select("id")
      .eq("id", rawCategoryId)
      .eq("type", type)
      .is("archived_at", null)
      .maybeSingle();

    if (catError || !cat) {
      return { ok: false, error: "Kategori tidak valid atau tidak sesuai dengan jenis transaksi." };
    }
    validatedCategoryId = cat.id;
  }

  const today = getCurrentDate();
  const dayOfMonth = frequency === "monthly" ? Number(nextDueDate.split("-")[2]) : null;
  const effectiveNextDueDate =
    autoApply && nextDueDate <= today && !applyCurrentCycle
      ? advanceDueDatePastToday(nextDueDate, today, frequency, dayOfMonth)
      : nextDueDate;

  const { error } = await supabase
    .from("recurring_transactions")
    .update({
      name,
      type,
      amount,
      wallet_id: walletId,
      category_id: validatedCategoryId,
      note: note || null,
      frequency,
      day_of_month: dayOfMonth,
      next_due_date: effectiveNextDueDate,
      auto_apply: autoApply,
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    if (error.code === "42703" || error.message?.includes("auto_apply")) {
      return {
        ok: false,
        error: "Fitur catat otomatis membutuhkan migrasi SQL terbaru di Supabase terlebih dahulu.",
      };
    }
    if (isMissingRelationError(error)) {
      return { ok: false, error: "Tabel transaksi rutin belum tersedia di database." };
    }
    return { ok: false, error: error.message || "Jadwal rutin gagal diperbarui." };
  }

  if (autoApply && effectiveNextDueDate <= today && applyCurrentCycle) {
    const appliedCount = await syncDueAutoRecurring(supabase, today);
    revalidateRecurringPaths(true);
    return { ok: true, autoAppliedCount: appliedCount };
  }

  revalidateRecurringPaths();
  return { ok: true };
}

export async function toggleRecurringActive(
  formData: FormData,
): Promise<RecurringActionResult> {
  const { supabase, user } = await requireUser();
  const id = String(formData.get("id") ?? "").trim();
  const nextActive = String(formData.get("is_active") ?? "").trim() === "true";

  if (!id) return { ok: false, error: "ID jadwal tidak valid." };

  const { error } = await supabase
    .from("recurring_transactions")
    .update({ is_active: nextActive })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    if (isMissingRelationError(error)) {
      return { ok: false, error: "Tabel transaksi rutin belum tersedia di database." };
    }
    return { ok: false, error: "Status jadwal gagal diubah." };
  }

  revalidateRecurringPaths();
  return { ok: true };
}

export async function deleteRecurringTransaction(
  formData: FormData,
): Promise<RecurringActionResult> {
  const { supabase, user } = await requireUser();
  const id = String(formData.get("id") ?? "").trim();

  if (!id) return { ok: false, error: "ID jadwal tidak valid." };

  const { error } = await supabase
    .from("recurring_transactions")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    if (isMissingRelationError(error)) {
      return { ok: false, error: "Tabel transaksi rutin belum tersedia di database." };
    }
    return { ok: false, error: "Jadwal rutin gagal dihapus." };
  }

  revalidateRecurringPaths();
  return { ok: true };
}

export async function applyRecurringNow(
  formData: FormData,
): Promise<RecurringActionResult> {
  const { supabase, user } = await requireUser();
  const id = String(formData.get("id") ?? "").trim();
  const txDate = normalizeTransactionDate(String(formData.get("transaction_date") ?? ""));

  if (!id) return { ok: false, error: "ID jadwal tidak valid." };
  if (!txDate) return { ok: false, error: "Tanggal pencatatan tidak valid." };

  const { error } = await supabase.rpc("apply_recurring_transaction", {
    p_recurring_id: id,
    p_transaction_date: txDate,
  });

  if (error) {
    if (isMissingRelationError(error)) {
      return {
        ok: false,
        error: "Fungsi pencatatan transaksi rutin belum tersedia di database. Jalankan migrasi SQL terbaru terlebih dahulu.",
      };
    }
    return { ok: false, error: error.message || "Gagal mencatat transaksi rutin." };
  }

  if (txDate.slice(0, 7) < getCurrentMonth()) {
    await forceRecalculateRollovers(supabase, user.id);
  }

  revalidateRecurringPaths(true);
  return { ok: true };
}

export async function skipRecurringCycle(
  formData: FormData,
): Promise<RecurringActionResult> {
  const { supabase, user } = await requireUser();
  const id = String(formData.get("id") ?? "").trim();

  if (!id) return { ok: false, error: "ID jadwal tidak valid." };

  const { data: row, error: fetchError } = await supabase
    .from("recurring_transactions")
    .select("id, frequency, day_of_month, next_due_date")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError) {
    if (isMissingRelationError(fetchError)) {
      return { ok: false, error: "Tabel transaksi rutin belum tersedia di database." };
    }
    return { ok: false, error: "Gagal membaca jadwal rutin." };
  }

  if (!row) {
    return { ok: false, error: "Jadwal transaksi rutin tidak ditemukan." };
  }

  const frequency: RecurringFrequency = row.frequency === "weekly" ? "weekly" : "monthly";
  const nextDue = computeNextDueDate(row.next_due_date, frequency, row.day_of_month);

  const { error: updateError } = await supabase
    .from("recurring_transactions")
    .update({ next_due_date: nextDue })
    .eq("id", id)
    .eq("user_id", user.id);

  if (updateError) {
    return { ok: false, error: "Gagal melewati periode jadwal." };
  }

  revalidateRecurringPaths();
  return { ok: true, nextDueDate: nextDue };
}

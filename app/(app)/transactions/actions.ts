"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/auth";
import { isMissingRelationError } from "@/lib/supabase/missing-relation";
import { getCurrentMonth, isDateValue } from "@/lib/utils/date";
import { forceRecalculateRollovers } from "@/lib/transactions/rollover";

const NOTE_MAX_LENGTH = 140;

async function syncRolloverIfPastMonth(
  supabase: Awaited<ReturnType<typeof requireUser>>["supabase"],
  userId: string,
  dates: Array<string | null | undefined>,
) {
  const currentMonth = getCurrentMonth();
  const touchesPastMonth = dates.some(
    (date) => typeof date === "string" && date.length >= 7 && date.slice(0, 7) < currentMonth,
  );
  if (touchesPastMonth) {
    await forceRecalculateRollovers(supabase, userId);
  }
}

function revalidateTransactionPaths() {
  revalidatePath("/");
  revalidatePath("/transactions");
  revalidatePath("/transactions/new");
  revalidatePath("/wallets");
  revalidatePath("/reports");
  revalidatePath("/budgets");
}

function parseTransactionType(
  value: FormDataEntryValue | null,
): "income" | "expense" | "transfer" {
  if (value !== "income" && value !== "expense" && value !== "transfer") {
    throw new Error("Tipe transaksi tidak valid.");
  }
  return value;
}

function parseTransactionFields(formData: FormData) {
  const type = parseTransactionType(formData.get("type"));
  const amount = Number(formData.get("amount"));
  const categoryId = String(formData.get("category_id") ?? "").trim();
  const walletId = String(formData.get("wallet_id") ?? "").trim();
  const destinationWalletId = String(formData.get("destination_wallet_id") ?? "").trim();
  const rawNote = String(formData.get("note") || "").trim();
  const note = rawNote ? rawNote.slice(0, NOTE_MAX_LENGTH) : null;
  const transactionDate = String(formData.get("transaction_date") ?? "").trim();

  if (!transactionDate || !walletId) {
    throw new Error("Data transaksi belum lengkap.");
  }

  if (type !== "transfer" && !categoryId) {
    throw new Error("Kategori harus dipilih.");
  }

  if (type === "transfer" && (!destinationWalletId || walletId === destinationWalletId)) {
    throw new Error("Dompet tujuan tidak valid.");
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Jumlah transaksi harus lebih dari 0.");
  }

  if (!isDateValue(transactionDate)) {
    throw new Error("Tanggal transaksi tidak valid.");
  }

  return { type, amount, categoryId, walletId, destinationWalletId, note, transactionDate };
}

function parseBooleanField(value: FormDataEntryValue | null): boolean {
  const normalized = String(value ?? "").trim().toLowerCase();
  return normalized === "on" || normalized === "true" || normalized === "1";
}

function parseReceivableFields(formData: FormData) {
  const recordAsReceivable = parseBooleanField(formData.get("record_as_receivable"));
  const counterpartyName = String(formData.get("counterparty_name") ?? "").trim().slice(0, 100);
  const receivableDueDate = String(formData.get("receivable_due_date") ?? "").trim();
  const settleReceivableCheck = parseBooleanField(formData.get("settle_receivable"));
  const settleReceivableId = String(formData.get("settle_receivable_id") ?? "").trim();

  if (receivableDueDate && !isDateValue(receivableDueDate)) {
    throw new Error("Format tanggal jatuh tempo piutang tidak valid.");
  }

  return {
    recordAsReceivable,
    counterpartyName,
    receivableDueDate,
    settleReceivableCheck,
    settleReceivableId,
  };
}

async function validateTransactionReferences(
  supabase: Awaited<ReturnType<typeof requireUser>>["supabase"],
  userId: string,
  fields: {
    type: "income" | "expense" | "transfer" | "adjustment";
    categoryId: string;
    walletId: string;
    destinationWalletId: string;
  },
) {
  const walletIds = fields.type === "transfer"
    ? [fields.walletId, fields.destinationWalletId]
    : [fields.walletId];

  const [categoryResult, walletResult] = await Promise.all([
    fields.type !== "transfer" && fields.type !== "adjustment"
      ? supabase
          .from("categories")
          .select("id, type")
          .eq("id", fields.categoryId)
          .eq("type", fields.type)
          .or(`user_id.eq.${userId},user_id.is.null`)
          .is("archived_at", null)
          .single()
      : Promise.resolve({ data: null, error: null }),
    supabase
      .from("wallets")
      .select("id, type")
      .eq("user_id", userId)
      .in("id", walletIds),
  ]);

  let validCategoryId: string | null = null;
  if (fields.type !== "transfer" && fields.type !== "adjustment") {
    if (categoryResult.error || !categoryResult.data) {
      throw new Error("Kategori tidak valid.");
    }
    validCategoryId = categoryResult.data.id;
  }

  if (walletResult.error || (walletResult.data?.length ?? 0) !== walletIds.length) {
    throw new Error("Dompet tidak valid atau bukan milik user ini.");
  }

  const walletTypeMap = new Map((walletResult.data ?? []).map((w) => [w.id, w.type]));

  return {
    validCategoryId,
    sourceWalletType: walletTypeMap.get(fields.walletId) ?? null,
    destinationWalletType: fields.type === "transfer" ? (walletTypeMap.get(fields.destinationWalletId) ?? null) : null,
  };
}

async function executeCreateTransaction(
  supabase: Awaited<ReturnType<typeof requireUser>>["supabase"],
  userId: string,
  formData: FormData,
) {
  const fields = parseTransactionFields(formData);
  const receivableFields = parseReceivableFields(formData);
  const { validCategoryId, sourceWalletType, destinationWalletType } =
    await validateTransactionReferences(supabase, userId, fields);

  if (
    fields.type === "transfer" &&
    receivableFields.recordAsReceivable &&
    destinationWalletType === "receivable"
  ) {
    if (!receivableFields.counterpartyName) {
      throw new Error("Nama peminjam atau pihak wajib diisi untuk mencatat piutang.");
    }

    const { error } = await supabase.rpc("create_receivable_with_transfer", {
      p_receivable_wallet_id: fields.destinationWalletId,
      p_counterparty_name: receivableFields.counterpartyName,
      p_amount: fields.amount,
      p_due_date: receivableFields.receivableDueDate || null,
      p_note: fields.note,
      p_source_wallet_id: fields.walletId,
      p_transaction_date: fields.transactionDate,
    });

    if (error) {
      if (isMissingRelationError(error)) {
        throw new Error("Tabel/RPC piutang belum tersedia di database.");
      }
      throw new Error(error.message || "Transaksi & piutang gagal dicatat.");
    }
  } else if (
    fields.type === "transfer" &&
    receivableFields.settleReceivableCheck &&
    sourceWalletType === "receivable"
  ) {
    if (!receivableFields.settleReceivableId) {
      throw new Error("Pilih piutang yang ingin dilunasi.");
    }

    const { error } = await supabase.rpc("settle_receivable", {
      p_receivable_id: receivableFields.settleReceivableId,
      p_destination_wallet_id: fields.destinationWalletId,
      p_pay_amount: fields.amount,
      p_transaction_date: fields.transactionDate,
    });

    if (error) {
      if (isMissingRelationError(error)) {
        throw new Error("Tabel/RPC piutang belum tersedia di database.");
      }
      throw new Error(error.message || "Pelunasan piutang gagal diproses.");
    }
  } else {
    const { data: inserted, error } = await supabase
      .from("transactions")
      .insert({
        user_id: userId,
        type: fields.type,
        amount: fields.amount,
        category_id: validCategoryId,
        wallet_id: fields.walletId,
        destination_wallet_id: fields.type === "transfer" ? fields.destinationWalletId : null,
        note: fields.note,
        transaction_date: fields.transactionDate,
      })
      .select("id")
      .single();

    if (error || !inserted) {
      throw new Error("Transaksi gagal tersimpan.");
    }
  }

  await syncRolloverIfPastMonth(supabase, userId, [fields.transactionDate]);
  revalidateTransactionPaths();
  return { type: fields.type, amount: fields.amount };
}

export async function createTransaction(formData: FormData) {
  const { supabase, user } = await requireUser();
  await executeCreateTransaction(supabase, user.id, formData);
  redirect("/transactions?toast=transaction_created");
}

export async function createQuickTransaction(
  formData: FormData,
): Promise<
  | { ok: true; type: "income" | "expense" | "transfer"; amount: number }
  | { ok: false; error: string }
> {
  const { supabase, user } = await requireUser();

  try {
    const result = await executeCreateTransaction(supabase, user.id, formData);
    return { ok: true, type: result.type, amount: result.amount };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Transaksi gagal tersimpan.",
    };
  }
}

export async function updateTransaction(formData: FormData) {
  const { supabase, user } = await requireUser();
  const id = String(formData.get("id") ?? "").trim();
  const rawType = formData.get("type");

  if (!id) throw new Error("ID transaksi tidak valid.");
  if (rawType !== "income" && rawType !== "expense" && rawType !== "transfer" && rawType !== "adjustment") {
    throw new Error("Tipe transaksi tidak valid.");
  }

  const type = rawType;
  const amount = Number(formData.get("amount"));
  const categoryId = String(formData.get("category_id") ?? "").trim();
  const walletId = String(formData.get("wallet_id") ?? "").trim();
  const destinationWalletId = String(formData.get("destination_wallet_id") ?? "").trim();
  const rawNote = String(formData.get("note") || "").trim();
  const note = rawNote ? rawNote.slice(0, NOTE_MAX_LENGTH) : null;
  const transactionDate = String(formData.get("transaction_date") ?? "").trim();

  if (!transactionDate || !walletId) {
    throw new Error("Data transaksi belum lengkap.");
  }

  if (type !== "transfer" && type !== "adjustment" && !categoryId) {
    throw new Error("Kategori harus dipilih.");
  }

  if (type === "transfer" && (!destinationWalletId || walletId === destinationWalletId)) {
    throw new Error("Dompet tujuan tidak valid.");
  }

  if (!Number.isFinite(amount) || (type === "adjustment" ? amount === 0 : amount <= 0)) {
    throw new Error(
      type === "adjustment"
        ? "Nominal koreksi saldo tidak boleh 0."
        : "Jumlah transaksi harus lebih dari 0.",
    );
  }

  if (!isDateValue(transactionDate)) {
    throw new Error("Tanggal transaksi tidak valid.");
  }

  const receivableFields = parseReceivableFields(formData);
  const [{ validCategoryId, destinationWalletType }, existingTxResult, linkedReceivableResult] =
    await Promise.all([
      validateTransactionReferences(supabase, user.id, {
        type,
        categoryId,
        walletId,
        destinationWalletId,
      }),
      supabase
        .from("transactions")
        .select("transaction_date")
        .eq("id", id)
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("receivables")
        .select("id, paid_amount, settled_at, counterparty_name")
        .eq("created_transaction_id", id)
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

  const linkedReceivable = linkedReceivableResult.error ? null : linkedReceivableResult.data;
  const shouldKeepAsReceivable =
    type === "transfer" &&
    destinationWalletType === "receivable" &&
    receivableFields.recordAsReceivable;

  if (linkedReceivable) {
    const paidAmount = Number(linkedReceivable.paid_amount ?? 0);
    if (!shouldKeepAsReceivable) {
      if (paidAmount > 0) {
        throw new Error(
          "Transaksi ini terhubung ke piutang yang sudah memiliki pembayaran. Kelola piutang di menu Dompet terlebih dahulu.",
        );
      }
    } else {
      if (!receivableFields.counterpartyName) {
        throw new Error("Nama peminjam atau pihak wajib diisi untuk mencatat piutang.");
      }
      if (amount < paidAmount) {
        throw new Error(
          `Nominal transaksi tidak boleh lebih kecil dari jumlah yang sudah dilunasi (Rp ${new Intl.NumberFormat("id-ID").format(paidAmount)}).`,
        );
      }
    }
  } else if (shouldKeepAsReceivable && !receivableFields.counterpartyName) {
    throw new Error("Nama peminjam atau pihak wajib diisi untuk mencatat piutang.");
  }

  const { error } = await supabase
    .from("transactions")
    .update({
      type,
      amount,
      category_id: validCategoryId,
      wallet_id: walletId,
      destination_wallet_id: type === "transfer" ? destinationWalletId : null,
      note,
      transaction_date: transactionDate,
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) throw new Error("Transaksi gagal diperbarui.");

  if (linkedReceivable) {
    if (!shouldKeepAsReceivable) {
      const { error: deleteRecErr } = await supabase
        .from("receivables")
        .delete()
        .eq("id", linkedReceivable.id)
        .eq("user_id", user.id);
      if (deleteRecErr) throw new Error("Piutang terhubung gagal dihapus.");
    } else {
      const paidAmount = Number(linkedReceivable.paid_amount ?? 0);
      const isSettled = paidAmount >= amount;
      const { error: updateRecErr } = await supabase
        .from("receivables")
        .update({
          receivable_wallet_id: destinationWalletId,
          counterparty_name: receivableFields.counterpartyName,
          amount,
          due_date: receivableFields.receivableDueDate || null,
          note,
          status: isSettled ? "settled" : "open",
          settled_at: isSettled ? (linkedReceivable.settled_at ?? new Date().toISOString()) : null,
        })
        .eq("id", linkedReceivable.id)
        .eq("user_id", user.id);
      if (updateRecErr) throw new Error("Piutang terhubung gagal diperbarui.");
    }
  } else if (shouldKeepAsReceivable) {
    const { error: insertRecErr } = await supabase
      .from("receivables")
      .insert({
        user_id: user.id,
        receivable_wallet_id: destinationWalletId,
        counterparty_name: receivableFields.counterpartyName,
        amount,
        paid_amount: 0,
        status: "open",
        due_date: receivableFields.receivableDueDate || null,
        note,
        created_transaction_id: id,
      });
    if (insertRecErr && !isMissingRelationError(insertRecErr)) {
      throw new Error("Transaksi tersimpan, tetapi piutang gagal dicatat.");
    }
  }

  await syncRolloverIfPastMonth(supabase, user.id, [
    existingTxResult.data?.transaction_date,
    transactionDate,
  ]);
  revalidateTransactionPaths();
  redirect("/transactions?toast=transaction_updated");
}

export async function deleteTransaction(formData: FormData) {
  const { supabase, user } = await requireUser();
  const id = String(formData.get("id") ?? "").trim();
  if (!id) throw new Error("ID transaksi tidak valid.");

  const { data: linkedReceivable, error: linkedErr } = await supabase
    .from("receivables")
    .select("id")
    .eq("created_transaction_id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  const { data: deleted, error } = await supabase
    .from("transactions")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .select("transaction_date")
    .maybeSingle();

  if (error) {
    if (error.message.includes("System-generated")) {
      throw new Error("Transaksi rollover otomatis tidak dapat dihapus secara manual.");
    }
    throw new Error("Transaksi gagal dihapus.");
  }

  if (!linkedErr && linkedReceivable) {
    await supabase
      .from("receivables")
      .delete()
      .eq("id", linkedReceivable.id)
      .eq("user_id", user.id);
  }

  await syncRolloverIfPastMonth(supabase, user.id, [deleted?.transaction_date]);
  revalidateTransactionPaths();
}

export async function deleteTransactionAndRedirect(formData: FormData) {
  await deleteTransaction(formData);
  redirect("/transactions?toast=transaction_deleted");
}

export async function runMonthlyRollover() {
  const { supabase, user } = await requireUser();
  await forceRecalculateRollovers(supabase, user.id);
  revalidateTransactionPaths();
}

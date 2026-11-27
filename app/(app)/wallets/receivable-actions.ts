"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/auth";
import { isMissingRelationError } from "@/lib/supabase/missing-relation";
import { forceRecalculateRollovers } from "@/lib/transactions/rollover";
import { getCurrentMonth, isDateValue, normalizeTransactionDate } from "@/lib/utils/date";

export type ReceivableActionResult = {
  ok: boolean;
  error?: string;
};

function revalidateReceivablePaths() {
  revalidatePath("/wallets");
  revalidatePath("/");
  revalidatePath("/transactions");
  revalidatePath("/transactions/new");
  revalidatePath("/reports");
}

function parsePositiveRupiah(raw: FormDataEntryValue | null): number | null {
  const cleaned = String(raw ?? "").replace(/[^\d.-]/g, "").trim();
  const value = Number(cleaned);
  if (!cleaned || !Number.isFinite(value) || value <= 0) return null;
  return Math.round(value);
}

export async function createReceivable(formData: FormData): Promise<ReceivableActionResult> {
  const { supabase, user } = await requireUser();

  const receivableWalletId = String(formData.get("receivable_wallet_id") ?? "").trim();
  const counterpartyName = String(formData.get("counterparty_name") ?? "").trim();
  const amount = parsePositiveRupiah(formData.get("amount"));
  const rawDueDate = String(formData.get("due_date") ?? "").trim();
  const note = String(formData.get("note") ?? "").trim();
  const transferNowRaw = String(formData.get("transfer_now") ?? "").trim().toLowerCase();
  const transferNow = transferNowRaw === "on" || transferNowRaw === "true" || transferNowRaw === "1";
  const sourceWalletId = String(formData.get("source_wallet_id") ?? "").trim();
  const txDate = normalizeTransactionDate(String(formData.get("transaction_date") ?? ""));

  if (!counterpartyName) {
    return { ok: false, error: "Nama peminjam atau pihak wajib diisi." };
  }
  if (counterpartyName.length > 100) {
    return { ok: false, error: "Nama peminjam maksimal 100 karakter." };
  }
  if (!amount) {
    return { ok: false, error: "Nominal piutang harus lebih dari Rp 0." };
  }
  if (!receivableWalletId) {
    return { ok: false, error: "Pilih dompet Saldo Tertahan / Piutang terlebih dahulu." };
  }
  if (rawDueDate && !isDateValue(rawDueDate)) {
    return { ok: false, error: "Format tanggal jatuh tempo tidak valid." };
  }
  if (!txDate) {
    return { ok: false, error: "Format tanggal transaksi tidak valid." };
  }
  if (note.length > 140) {
    return { ok: false, error: "Catatan maksimal 140 karakter." };
  }
  if (transferNow) {
    if (!sourceWalletId) {
      return { ok: false, error: "Pilih dompet sumber dana untuk memindahkan saldo." };
    }
    if (sourceWalletId === receivableWalletId) {
      return { ok: false, error: "Dompet sumber tidak boleh sama dengan dompet saldo tertahan." };
    }
  }

  const { error } = await supabase.rpc("create_receivable_with_transfer", {
    p_receivable_wallet_id: receivableWalletId,
    p_counterparty_name: counterpartyName,
    p_amount: amount,
    p_due_date: rawDueDate || null,
    p_note: note || null,
    p_source_wallet_id: transferNow ? sourceWalletId : null,
    p_transaction_date: txDate,
  });

  if (error) {
    if (isMissingRelationError(error)) {
      return {
        ok: false,
        error: "Tabel/RPC piutang belum tersedia di database. Jalankan migrasi SQL terbaru di Supabase terlebih dahulu.",
      };
    }
    return { ok: false, error: error.message || "Piutang gagal dicatat." };
  }

  if (transferNow && txDate.slice(0, 7) < getCurrentMonth()) {
    await forceRecalculateRollovers(supabase, user.id);
  }

  revalidateReceivablePaths();
  return { ok: true };
}

export async function settleReceivable(formData: FormData): Promise<ReceivableActionResult> {
  const { supabase, user } = await requireUser();

  const receivableId = String(formData.get("receivable_id") ?? "").trim();
  const destinationWalletId = String(formData.get("destination_wallet_id") ?? "").trim();
  const payAmount = parsePositiveRupiah(formData.get("pay_amount"));
  const txDate = normalizeTransactionDate(String(formData.get("transaction_date") ?? ""));

  if (!receivableId) {
    return { ok: false, error: "Item piutang tidak valid." };
  }
  if (!destinationWalletId) {
    return { ok: false, error: "Pilih dompet tujuan pengembalian dana." };
  }
  if (!payAmount) {
    return { ok: false, error: "Nominal pelunasan harus lebih dari Rp 0." };
  }
  if (!txDate) {
    return { ok: false, error: "Format tanggal pelunasan tidak valid." };
  }

  const { error } = await supabase.rpc("settle_receivable", {
    p_receivable_id: receivableId,
    p_destination_wallet_id: destinationWalletId,
    p_pay_amount: payAmount,
    p_transaction_date: txDate,
  });

  if (error) {
    if (isMissingRelationError(error)) {
      return {
        ok: false,
        error: "Tabel/RPC piutang belum tersedia di database. Jalankan migrasi SQL terbaru di Supabase terlebih dahulu.",
      };
    }
    return { ok: false, error: error.message || "Pelunasan piutang gagal diproses." };
  }

  if (txDate.slice(0, 7) < getCurrentMonth()) {
    await forceRecalculateRollovers(supabase, user.id);
  }

  revalidateReceivablePaths();
  return { ok: true };
}

export async function deleteReceivable(formData: FormData): Promise<ReceivableActionResult> {
  const { supabase, user } = await requireUser();
  const id = String(formData.get("id") ?? "").trim();

  if (!id) {
    return { ok: false, error: "ID piutang tidak valid." };
  }

  const { error } = await supabase
    .from("receivables")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    if (isMissingRelationError(error)) {
      return { ok: false, error: "Tabel piutang belum tersedia di database." };
    }
    return { ok: false, error: "Catatan piutang gagal dihapus." };
  }

  revalidatePath("/wallets");
  return { ok: true };
}

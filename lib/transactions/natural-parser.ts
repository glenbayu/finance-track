export type ParserWalletOption = {
  id: string;
  name: string;
  type: string;
};

export type ParserCategoryOption = {
  id: string;
  name: string;
  type: "income" | "expense";
};

export type ParsedNaturalTransaction = {
  type: "expense" | "income" | "transfer";
  amount: number | null;
  walletId: string | null;
  destinationWalletId: string | null;
  categoryId: string | null;
  transactionDate: string | null;
  note: string;
};

const TRANSFER_KEYWORDS = /\b(transfer|tf|pindah|pindahin|pindahkan|topup|top\s+up|tarik\s+tunai|setor\s+tunai)\b/i;
const INCOME_KEYWORDS = /\b(gaji|bonus|pemasukan|pendapatan|masuk|terima|dapat|dapet|thr|dividen|freelance|jual|penjualan|refund|cashback|hadiah)\b/i;

const CATEGORY_HINTS: Array<{
  type: "expense" | "income";
  keywords: RegExp;
  categoryNames: RegExp;
}> = [
  {
    type: "expense",
    keywords: /\b(kopi|coffee|latte|matcha|boba|teh|minum|makan|sarapan|siang|malam|jajan|bakso|mie|ayam|nasi|warteg|soto|sate|pizza|burger|resto|cafe|kafe|kuliner|snack|roti)\b/i,
    categoryNames: /makan|minum|food|f&b|kuliner|kopi|jajan/i,
  },
  {
    type: "expense",
    keywords: /\b(bensin|pertalite|pertamax|bbm|parkir|tol|gojek|grab|maxim|ojol|ojek|taksi|bluebird|kereta|krl|mrt|lrt|transjakarta|busway|bus|tiket|travel|servis|oli|bengkel)\b/i,
    categoryNames: /transport|perjalanan|bensin|kendaraan|mobilitas/i,
  },
  {
    type: "expense",
    keywords: /\b(listrik|pln|pdam|air|internet|wifi|indihome|biznet|pulsa|paket\s+data|kuota|telkomsel|indosat|xl|smartfren|tagihan|iuran|bpjs|netflix|spotify|youtube|icloud|langganan|sewa|kos|kontrakan)\b/i,
    categoryNames: /tagihan|langganan|utilitas|listrik|internet|cicilan|rumah/i,
  },
  {
    type: "expense",
    keywords: /\b(indomaret|alfamart|superindo|hypermart|grocery|groceries|belanja|sabun|shampo|galon|beras|telur|sayur|buah|tokopedia|shopee|lazada|blibli|baju|sepatu|skincare)\b/i,
    categoryNames: /belanja|kebutuhan|groceries|rumah\s*tangga|harian|lifestyle/i,
  },
  {
    type: "expense",
    keywords: /\b(obat|apotek|kimia\s+farma|dokter|klinik|rumah\s+sakit|rs|vitamin|kesehatan|gigi)\b/i,
    categoryNames: /kesehatan|health|medis|obat/i,
  },
  {
    type: "expense",
    keywords: /\b(bioskop|nonton|xxi|cgv|game|steam|playstation|hiburan|jalan|rekreasi|liburan)\b/i,
    categoryNames: /hiburan|entertainment|rekreasi|nongkrong/i,
  },
  {
    type: "income",
    keywords: /\b(gaji|gajian|upah|honor|thr)\b/i,
    categoryNames: /gaji|salary|upah|pendapatan\s+utama/i,
  },
  {
    type: "income",
    keywords: /\b(bonus|komisi|insentif|cashback|hadiah|refund)\b/i,
    categoryNames: /bonus|hadiah|reward|lainnya/i,
  },
  {
    type: "income",
    keywords: /\b(freelance|proyek|project|jasa|jual|penjualan|omset|dagang)\b/i,
    categoryNames: /freelance|sampingan|usaha|bisnis|penjualan/i,
  },
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function shiftDateDays(baseDate: string, deltaDays: number): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(baseDate)) return null;
  const [y, m, d] = baseDate.split("-").map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const day = String(dt.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseLocaleDecimalNumber(raw: string): number {
  const cleaned = raw.trim();
  if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    return Number(cleaned.replace(/\./g, ""));
  }
  if (/^\d{1,3}(,\d{3})+$/.test(cleaned)) {
    return Number(cleaned.replace(/,/g, ""));
  }
  return Number(cleaned.replace(",", "."));
}

function parseFormattedInteger(raw: string): number {
  const cleaned = raw.trim();
  const withoutCents = cleaned.replace(/[,.]00$/, "");
  const digits = withoutCents.replace(/\D/g, "");
  return digits ? Number(digits) : 0;
}

type AmountMatch = {
  amount: number;
  start: number;
  end: number;
};

function extractAmount(input: string): AmountMatch | null {
  const multiplierRegex =
    /(?:^|\s)(?:rp\.?\s*)?(\d+(?:[.,]\d+)?)\s*(jt|juta|m|rb|ribu|k)(?=\s|$|[.,!?;])/gi;
  for (const match of input.matchAll(multiplierRegex)) {
    const numStr = match[1];
    const unit = (match[2] ?? "").toLowerCase();
    const numeric = parseLocaleDecimalNumber(numStr);
    if (!Number.isFinite(numeric) || numeric <= 0) continue;

    const factor = unit === "jt" || unit === "juta" || unit === "m" ? 1_000_000 : 1_000;
    const computed = Math.round(numeric * factor);
    if (computed > 0) {
      const full = match[0];
      const leadingSpace = /^\s/.test(full) ? 1 : 0;
      return {
        amount: computed,
        start: (match.index ?? 0) + leadingSpace,
        end: (match.index ?? 0) + full.length,
      };
    }
  }

  const prefixedRegex = /(?:^|\s)(?:rp\.?|idr)\s*(\d[\d.,]*)/gi;
  for (const match of input.matchAll(prefixedRegex)) {
    const amount = parseFormattedInteger(match[1] ?? "");
    if (amount > 0) {
      const full = match[0];
      const leadingSpace = /^\s/.test(full) ? 1 : 0;
      return {
        amount,
        start: (match.index ?? 0) + leadingSpace,
        end: (match.index ?? 0) + full.length,
      };
    }
  }

  const plainRegex = /(?:^|\s)(\d{1,3}(?:[.,]\d{3})+(?:[,.]00)?|\d{4,})(?=\s|$|[.,!?;])/g;
  for (const match of input.matchAll(plainRegex)) {
    const amount = parseFormattedInteger(match[1] ?? "");
    if (amount > 0) {
      const full = match[0];
      const leadingSpace = /^\s/.test(full) ? 1 : 0;
      return {
        amount,
        start: (match.index ?? 0) + leadingSpace,
        end: (match.index ?? 0) + full.length,
      };
    }
  }

  return null;
}

type MatchedWallet = {
  wallet: ParserWalletOption;
  index: number;
  matchedTerm: string;
};

const CASH_ALIAS_REGEX = /\b(tunai|cash|uang\s+tunai)\b/i;
const BANK_ALIAS_REGEX = /\b(qris|kris|debit|m-?bank(?:ing)?|rekening|e-?wallet|ewallet|non-?tunai|cashless)\b/i;

function findWalletsInText(input: string, wallets: ParserWalletOption[]): MatchedWallet[] {
  const sortedWallets = [...wallets].sort((a, b) => b.name.length - a.name.length);
  const hitsById = new Map<string, MatchedWallet>();

  for (const w of sortedWallets) {
    const nameTrimmed = w.name.trim();
    if (!nameTrimmed) continue;
    const match = new RegExp(`\\b${escapeRegex(nameTrimmed)}\\b`, "i").exec(input);
    if (match) {
      hitsById.set(w.id, {
        wallet: w,
        index: match.index,
        matchedTerm: match[0],
      });
    }
  }

  const matchedWallets = Array.from(hitsById.values());
  const hasMatchedCash = matchedWallets.some((hit) => hit.wallet.type === "cash");
  const hasMatchedDigital = matchedWallets.some(
    (hit) => hit.wallet.type === "bank" || hit.wallet.type === "e-wallet",
  );

  if (!hasMatchedCash) {
    const primaryCash = wallets.find((w) => w.type === "cash");
    const cashMatch = primaryCash ? CASH_ALIAS_REGEX.exec(input) : null;
    if (primaryCash && cashMatch) {
      hitsById.set(primaryCash.id, {
        wallet: primaryCash,
        index: cashMatch.index,
        matchedTerm: cashMatch[0],
      });
    }
  }

  if (!hasMatchedDigital) {
    const primaryBank =
      wallets.find((w) => w.type === "bank") ??
      wallets.find((w) => w.type === "e-wallet");
    const bankMatch = primaryBank ? BANK_ALIAS_REGEX.exec(input) : null;
    if (primaryBank && bankMatch) {
      hitsById.set(primaryBank.id, {
        wallet: primaryBank,
        index: bankMatch.index,
        matchedTerm: bankMatch[0],
      });
    }
  }

  return Array.from(hitsById.values()).sort((a, b) => a.index - b.index);
}

function matchCategory(
  input: string,
  categories: ParserCategoryOption[],
  type: "expense" | "income",
): string | null {
  const pool = categories.filter((c) => c.type === type);
  if (pool.length === 0) return null;

  const byLongest = [...pool].sort((a, b) => b.name.length - a.name.length);
  for (const cat of byLongest) {
    const clean = cat.name.trim();
    if (!clean) continue;
    const regex = new RegExp(`\\b${escapeRegex(clean)}\\b`, "i");
    if (regex.test(input)) {
      return cat.id;
    }
  }

  for (const hint of CATEGORY_HINTS) {
    if (hint.type !== type) continue;
    if (!hint.keywords.test(input)) continue;

    const matched = pool.find((cat) => hint.categoryNames.test(cat.name));
    if (matched) return matched.id;
  }

  return null;
}

function capitalizeFirst(value: string): string {
  if (!value) return "";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** Parses casual Indonesian transaction text synchronously on-device with zero external calls. */
export function parseNaturalTransaction(
  rawInput: string,
  options: {
    wallets: ParserWalletOption[];
    categories: ParserCategoryOption[];
    todayDate: string;
  },
): ParsedNaturalTransaction {
  const normalized = rawInput.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return {
      type: "expense",
      amount: null,
      walletId: null,
      destinationWalletId: null,
      categoryId: null,
      transactionDate: null,
      note: "",
    };
  }

  const amountHit = extractAmount(normalized);
  const walletHits = findWalletsInText(normalized, options.wallets);

  const hasTransferPattern =
    TRANSFER_KEYWORDS.test(normalized) ||
    (walletHits.length >= 2 && /\b(ke|->)\b/i.test(normalized));

  let type: "expense" | "income" | "transfer" = "expense";
  if (hasTransferPattern) {
    type = "transfer";
  } else if (INCOME_KEYWORDS.test(normalized)) {
    type = "income";
  }

  let transactionDate: string | null = null;
  if (/\bkemarin\s+lusa\b/i.test(normalized)) {
    transactionDate = shiftDateDays(options.todayDate, -2);
  } else if (/\bkemarin\b/i.test(normalized)) {
    transactionDate = shiftDateDays(options.todayDate, -1);
  } else if (/\bhari\s+ini\b/i.test(normalized)) {
    transactionDate = options.todayDate;
  }

  let walletId: string | null = null;
  let destinationWalletId: string | null = null;

  if (type === "transfer") {
    walletId = walletHits[0]?.wallet.id ?? null;
    destinationWalletId =
      walletHits.find((hit) => hit.wallet.id !== walletId)?.wallet.id ?? null;
  } else {
    walletId = walletHits[0]?.wallet.id ?? null;
  }

  const categoryId =
    type === "transfer" ? null : matchCategory(normalized, options.categories, type);

  let noteText = normalized;
  if (amountHit) {
    noteText = `${noteText.slice(0, amountHit.start)} ${noteText.slice(amountHit.end)}`;
  }

  noteText = noteText
    .replace(/\b(kemarin\s+lusa|kemarin|hari\s+ini)\b/gi, " ")
    .replace(/\b(pakai|pake|via|lewat|masuk\s+ke|masuk|dari|ke)\b/gi, (keyword) =>
      walletHits.length > 0 ? " " : keyword,
    );

  for (const hit of walletHits) {
    const termRegex = new RegExp(`\\b${escapeRegex(hit.matchedTerm)}\\b`, "gi");
    noteText = noteText.replace(termRegex, " ");
  }

  if (walletHits.length > 0) {
    noteText = noteText.replace(/\b(qris|kris)\b/gi, " ");
  }

  if (type === "transfer") {
    noteText = noteText.replace(/\b(transfer|tf|pindahin|pindahkan|pindah|topup|top\s+up)\b/gi, " ");
  }

  noteText = noteText
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(beli|bayar|buat|untuk)\s+/i, "")
    .replace(/^[-:,\s]+|[-:,\s]+$/g, "")
    .slice(0, 140);

  if (!noteText && type === "transfer" && walletId && destinationWalletId) {
    const srcName = options.wallets.find((w) => w.id === walletId)?.name ?? "";
    const dstName = options.wallets.find((w) => w.id === destinationWalletId)?.name ?? "";
    if (srcName && dstName) {
      noteText = `Transfer ${srcName} ke ${dstName}`.slice(0, 140);
    }
  }

  return {
    type,
    amount: amountHit?.amount ?? null,
    walletId,
    destinationWalletId,
    categoryId,
    transactionDate,
    note: capitalizeFirst(noteText),
  };
}

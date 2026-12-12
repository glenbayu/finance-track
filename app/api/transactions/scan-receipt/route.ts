import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isDemoUserEmail } from "@/lib/auth/demo";
import { callGeminiJson } from "@/lib/ai/gemini";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getCurrentDate, isDateValue } from "@/lib/utils/date";

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BASE64_LENGTH = 4_500_000;

type ScanReceiptPayload = {
  imageBase64?: unknown;
  mimeType?: unknown;
};

type RawGeminiParsed = {
  type?: unknown;
  amount?: unknown;
  transactionDate?: unknown;
  note?: unknown;
  categoryId?: unknown;
  walletId?: unknown;
  destinationWalletId?: unknown;
  confidence?: unknown;
};

export type ScannedReceiptData = {
  type: "expense" | "income" | "transfer";
  amount: number | null;
  transactionDate: string | null;
  note: string;
  categoryId: string | null;
  walletId: string | null;
  destinationWalletId: string | null;
  confidence: "high" | "medium" | "low";
};

function stripDataUrlPrefix(value: string): string {
  const commaIdx = value.indexOf(",");
  if (value.startsWith("data:") && commaIdx !== -1) {
    return value.slice(commaIdx + 1).trim();
  }
  return value.trim();
}

function extractJsonObject(rawText: string): RawGeminiParsed | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  try {
    return JSON.parse(trimmed) as RawGeminiParsed;
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1)) as RawGeminiParsed;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Sesi berakhir. Silakan masuk kembali." }, { status: 401 });
  }

  if (isDemoUserEmail(user.email)) {
    return NextResponse.json(
      { error: "Fitur scan struk AI dinonaktifkan pada Mode Demo." },
      { status: 403 },
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Fitur scan struk membutuhkan GEMINI_API_KEY di .env.local (bisa dibuat gratis di Google AI Studio).",
        code: "MISSING_API_KEY",
      },
      { status: 503 },
    );
  }

  const rateLimit = checkRateLimit(`scan-receipt:${user.id}`, {
    limit: 10,
    windowMs: 60_000,
  });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak permintaan scan struk. Coba lagi dalam ${rateLimit.retryAfterSec} detik.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSec) },
      },
    );
  }

  let body: ScanReceiptPayload;
  try {
    body = (await request.json()) as ScanReceiptPayload;
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const mimeType = typeof body.mimeType === "string" ? body.mimeType.trim().toLowerCase() : "";
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return NextResponse.json(
      { error: "Format gambar harus JPG, PNG, atau WEBP." },
      { status: 400 },
    );
  }

  const rawBase64 = typeof body.imageBase64 === "string" ? stripDataUrlPrefix(body.imageBase64) : "";
  if (!rawBase64 || rawBase64.length > MAX_BASE64_LENGTH) {
    return NextResponse.json(
      { error: "Ukuran gambar tidak valid atau terlalu besar." },
      { status: 400 },
    );
  }

  const [walletsRes, categoriesRes] = await Promise.all([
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
  ]);

  if (walletsRes.error || categoriesRes.error) {
    return NextResponse.json(
      { error: "Gagal memuat daftar dompet dan kategori." },
      { status: 500 },
    );
  }

  const wallets = walletsRes.data ?? [];
  const categories = (categoriesRes.data ?? []).filter(
    (c): c is { id: string; name: string; type: "income" | "expense" } =>
      c.type === "income" || c.type === "expense",
  );
  const todayDate = getCurrentDate();

  const prompt = [
    "You are an Indonesian personal finance receipt & bank/QRIS screenshot extractor.",
    `Today's reference date in Asia/Jakarta is ${todayDate}.`,
    `Available user wallets JSON: ${JSON.stringify(wallets)}`,
    `Available user categories JSON: ${JSON.stringify(categories)}`,
    "",
    "Analyze the attached image (receipt, retail bill, QRIS confirmation, e-wallet payment, or m-banking transfer screenshot) and return ONLY a single JSON object with keys:",
    '- "type": "expense" | "income" | "transfer" (use "expense" for retail purchases/QRIS pay/food delivery; "income" if money was received; "transfer" only if clearly transferring between two accounts owned by the user)',
    '- "amount": integer IDR amount representing the FINAL GRAND TOTAL paid/received/transferred (ignore phone numbers, points, invoice IDs, or subtotal/change). Use null if unreadable.',
    '- "transactionDate": "YYYY-MM-DD" extracted from receipt/screenshot, or null if unclear/not visible.',
    '- "note": concise Indonesian description max 80 chars (e.g., merchant name and key item like "Kopi Kenangan" or "Indomaret"). Empty string if unreadable.',
    '- "categoryId": exact id from the available categories list matching the resolved "type" (MUST be null when type is "transfer", or null if unsure).',
    '- "walletId": exact id from available wallets if payment method/bank/e-wallet is clearly visible (e.g. Mandiri, BCA, GoPay, Cash/Tunai), else null.',
    '- "destinationWalletId": exact id from available wallets ONLY when type is "transfer" and destination wallet matches, else null.',
    '- "confidence": "high" | "medium" | "low".',
  ].join("\n");

  const model = process.env.GEMINI_VISION_MODEL?.trim() || "gemini-3.5-flash-lite";
  const geminiResult = await callGeminiJson({
    apiKey,
    model,
    contents: [
      {
        role: "user",
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType,
              data: rawBase64,
            },
          },
        ],
      },
    ],
    temperature: 0.1,
    timeoutMs: 20_000,
    contextLabel: "scan struk",
  });

  if (!geminiResult.ok) {
    return NextResponse.json({ error: geminiResult.error }, { status: geminiResult.status });
  }

  const parsed = extractJsonObject(geminiResult.rawText);
  if (!parsed) {
    return NextResponse.json(
      { error: "Struk kurang jelas untuk dibaca otomatis. Coba foto ulang atau isi manual." },
      { status: 422 },
    );
  }

  const type: ScannedReceiptData["type"] =
    parsed.type === "income" || parsed.type === "transfer" ? parsed.type : "expense";

  const rawAmount = typeof parsed.amount === "number" ? parsed.amount : Number(parsed.amount);
  const amount =
    Number.isFinite(rawAmount) && rawAmount > 0 ? Math.round(rawAmount) : null;

  const rawDate = typeof parsed.transactionDate === "string" ? parsed.transactionDate.trim() : "";
  const transactionDate = rawDate && isDateValue(rawDate) ? rawDate : null;

  const note =
    typeof parsed.note === "string"
      ? parsed.note.replace(/\s+/g, " ").trim().slice(0, 140)
      : "";

  const walletIds = new Set(wallets.map((w) => w.id));
  const walletId =
    typeof parsed.walletId === "string" && walletIds.has(parsed.walletId)
      ? parsed.walletId
      : null;

  const rawDestWalletId =
    type === "transfer" &&
    typeof parsed.destinationWalletId === "string" &&
    walletIds.has(parsed.destinationWalletId)
      ? parsed.destinationWalletId
      : null;
  const destinationWalletId =
    rawDestWalletId && rawDestWalletId !== walletId ? rawDestWalletId : null;

  const categoryPool =
    type === "transfer"
      ? new Set<string>()
      : new Set(categories.filter((c) => c.type === type).map((c) => c.id));
  const categoryId =
    typeof parsed.categoryId === "string" && categoryPool.has(parsed.categoryId)
      ? parsed.categoryId
      : null;

  const confidence: ScannedReceiptData["confidence"] =
    parsed.confidence === "high" || parsed.confidence === "low" ? parsed.confidence : "medium";

  const data: ScannedReceiptData = {
    type,
    amount,
    transactionDate,
    note,
    categoryId,
    walletId,
    destinationWalletId,
    confidence,
  };

  return NextResponse.json({ data });
}

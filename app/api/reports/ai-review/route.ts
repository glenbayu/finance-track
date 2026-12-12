import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isDemoUserEmail } from "@/lib/auth/demo";
import { callGeminiJson } from "@/lib/ai/gemini";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { buildDashboardBudgetSummary } from "@/lib/budgets/summary";
import {
  buildAiReviewFingerprint,
  computeWeekdayVsWeekend,
  parseAiReviewResponse,
} from "@/lib/reports/ai-review";
import { calculateWeightedForecast, getCompleteMonthWindow } from "@/lib/reports/forecast";
import { isRolloverTransaction } from "@/lib/transactions/rollover";
import {
  getCurrentMonth,
  getMonthRange,
  getPreviousMonth,
  isMonthValue,
} from "@/lib/utils/date";
import { formatMonthLabel } from "@/lib/utils/format";

type ReviewRequestBody = {
  month?: unknown;
};

type CategoryRelation = { name?: string } | { name?: string }[] | null;

type TxRow = {
  type: "income" | "expense" | "transfer" | "adjustment";
  amount: number;
  note: string | null;
  transaction_date: string;
  category_id: string | null;
  categories: CategoryRelation;
};

function getCategoryName(category: CategoryRelation): string {
  if (!category) return "Tanpa kategori";
  if (Array.isArray(category)) return category[0]?.name ?? "Tanpa kategori";
  return category.name ?? "Tanpa kategori";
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
      { error: "Fitur Review AI dinonaktifkan pada Mode Demo." },
      { status: 403 },
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "Fitur Review AI membutuhkan GEMINI_API_KEY di environment server." },
      { status: 503 },
    );
  }

  const rateLimit = checkRateLimit(`ai-review:${user.id}`, {
    limit: 6,
    windowMs: 60_000,
  });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak permintaan analisis AI. Coba lagi dalam ${rateLimit.retryAfterSec} detik.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSec) },
      },
    );
  }

  let body: ReviewRequestBody = {};
  try {
    body = (await request.json()) as ReviewRequestBody;
  } catch {
    body = {};
  }

  const currentMonthNow = getCurrentMonth();
  const selectedMonth =
    typeof body.month === "string" && isMonthValue(body.month.trim())
      ? body.month.trim()
      : currentMonthNow;
  const previousMonth = getPreviousMonth(selectedMonth);

  const { start, end } = getMonthRange(selectedMonth);
  const { start: previousStart, end: previousEnd } = getMonthRange(previousMonth);
  const forecastWindowCandidates = getCompleteMonthWindow(selectedMonth, 8);
  const forecastWindow = forecastWindowCandidates
    .filter((month) => month < currentMonthNow)
    .slice(-6);
  const historyStart = getMonthRange(forecastWindowCandidates[0] ?? selectedMonth).start;

  const [currentResult, previousResult, historyResult, budgetsResult] = await Promise.all([
    supabase
      .from("transactions")
      .select("type, amount, note, transaction_date, category_id, categories(name)")
      .eq("user_id", user.id)
      .gte("transaction_date", start)
      .lt("transaction_date", end),
    supabase
      .from("transactions")
      .select("type, amount, note, transaction_date, category_id, categories(name)")
      .eq("user_id", user.id)
      .gte("transaction_date", previousStart)
      .lt("transaction_date", previousEnd),
    supabase
      .from("transactions")
      .select("amount, note, transaction_date")
      .eq("user_id", user.id)
      .eq("type", "expense")
      .gte("transaction_date", historyStart)
      .lt("transaction_date", start),
    supabase
      .from("budgets")
      .select("id, category_id, amount, categories(name)")
      .eq("user_id", user.id)
      .eq("month", selectedMonth),
  ]);

  if (currentResult.error || previousResult.error || historyResult.error || budgetsResult.error) {
    return NextResponse.json(
      { error: "Gagal memuat ringkasan data laporan." },
      { status: 500 },
    );
  }

  const currentTransactions = (currentResult.data ?? []) as TxRow[];
  const previousTransactions = (previousResult.data ?? []) as TxRow[];

  const totalIncome = currentTransactions
    .filter((item) => item.type === "income")
    .reduce((sum, item) => sum + Number(item.amount), 0);

  const currentExpenses = currentTransactions.filter(
    (item) => item.type === "expense" && !isRolloverTransaction(item.note),
  );
  const pureExpenseTotal = currentExpenses.reduce((sum, item) => sum + Number(item.amount), 0);
  const totalExpense = currentTransactions
    .filter((item) => item.type === "expense")
    .reduce((sum, item) => sum + Number(item.amount), 0);
  const netCashflow = totalIncome - totalExpense;
  const transactionCount = currentTransactions.filter(
    (item) => !isRolloverTransaction(item.note),
  ).length;

  const previousIncome = previousTransactions
    .filter((item) => item.type === "income")
    .reduce((sum, item) => sum + Number(item.amount), 0);
  const previousExpenses = previousTransactions.filter(
    (item) => item.type === "expense" && !isRolloverTransaction(item.note),
  );
  const previousExpense = previousTransactions
    .filter((item) => item.type === "expense")
    .reduce((sum, item) => sum + Number(item.amount), 0);

  const spentByCategoryId = new Map<string, number>();
  const currentExpenseByCategory = new Map<string, number>();
  for (const item of currentExpenses) {
    const amount = Number(item.amount);
    const categoryName = getCategoryName(item.categories);
    currentExpenseByCategory.set(
      categoryName,
      (currentExpenseByCategory.get(categoryName) ?? 0) + amount,
    );
    if (item.category_id) {
      spentByCategoryId.set(
        item.category_id,
        (spentByCategoryId.get(item.category_id) ?? 0) + amount,
      );
    }
  }

  const budgetSummary = buildDashboardBudgetSummary(
    (budgetsResult.data ?? []).map((row) => ({
      id: row.id,
      category_id: row.category_id,
      amount: Number(row.amount),
      categoryName: getCategoryName(row.categories as CategoryRelation),
    })),
    spentByCategoryId,
  );

  const fingerprint = buildAiReviewFingerprint({
    month: selectedMonth,
    totalIncome,
    totalExpense,
    transactionCount,
    previousExpense,
    totalBudget: budgetSummary.totalBudget,
    totalBudgetSpent: budgetSummary.totalSpent,
    budgetCount: budgetSummary.items.length,
  });

  if (transactionCount === 0) {
    return NextResponse.json({ empty: true, fingerprint });
  }

  const previousExpenseByCategory = new Map<string, number>();
  for (const item of previousExpenses) {
    const categoryName = getCategoryName(item.categories);
    previousExpenseByCategory.set(
      categoryName,
      (previousExpenseByCategory.get(categoryName) ?? 0) + Number(item.amount),
    );
  }

  const topCategories = Array.from(currentExpenseByCategory.entries())
    .map(([name, amount]) => {
      const prevAmount = previousExpenseByCategory.get(name) ?? 0;
      const changePct =
        prevAmount > 0 ? Math.round(((amount - prevAmount) / prevAmount) * 100) : null;
      return {
        name,
        amount: Math.round(amount),
        sharePct: pureExpenseTotal > 0 ? Math.round((amount / pureExpenseTotal) * 100) : 0,
        previousAmount: Math.round(prevAmount),
        changePct,
      };
    })
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 6);

  const weekdayWeekend = computeWeekdayVsWeekend(currentExpenses);

  const dayTotals = new Map<string, { total: number; count: number }>();
  for (const item of currentExpenses) {
    const current = dayTotals.get(item.transaction_date) ?? { total: 0, count: 0 };
    current.total += Number(item.amount);
    current.count += 1;
    dayTotals.set(item.transaction_date, current);
  }
  const highestDay = Array.from(dayTotals.entries()).sort((a, b) => b[1].total - a[1].total)[0];
  const largestTx = [...currentExpenses].sort((a, b) => Number(b.amount) - Number(a.amount))[0];

  const forecastMonthlyMap = new Map<string, number>();
  for (const row of historyResult.data ?? []) {
    if (isRolloverTransaction(row.note)) continue;
    const monthKey = String(row.transaction_date ?? "").slice(0, 7);
    if (!forecastWindow.includes(monthKey)) continue;
    forecastMonthlyMap.set(
      monthKey,
      (forecastMonthlyMap.get(monthKey) ?? 0) + Number(row.amount),
    );
  }
  const spendingForecast = calculateWeightedForecast(
    forecastWindow.map((monthKey) => ({
      month: monthKey,
      amount: forecastMonthlyMap.get(monthKey) ?? 0,
    })),
  );

  const aggregatePayload = {
    bulan: formatMonthLabel(selectedMonth),
    bulanKode: selectedMonth,
    ringkasan: {
      pemasukanIDR: Math.round(totalIncome),
      pengeluaranIDR: Math.round(totalExpense),
      arusKasBersihIDR: Math.round(netCashflow),
      rasioHematPct: totalIncome > 0 ? Math.round((netCashflow / totalIncome) * 100) : null,
      jumlahTransaksi: transactionCount,
      pemasukanBulanLaluIDR: Math.round(previousIncome),
      pengeluaranBulanLaluIDR: Math.round(previousExpense),
    },
    topKategoriPengeluaran: topCategories,
    polaHari: {
      weekdayTotalIDR: Math.round(weekdayWeekend.weekdayTotal),
      weekdayCount: weekdayWeekend.weekdayCount,
      weekendTotalIDR: Math.round(weekdayWeekend.weekendTotal),
      weekendCount: weekdayWeekend.weekendCount,
      hariTerboros: highestDay
        ? { tanggal: highestDay[0], totalIDR: Math.round(highestDay[1].total) }
        : null,
      transaksiTerbesar: largestTx
        ? {
            catatan: largestTx.note || getCategoryName(largestTx.categories),
            amountIDR: Math.round(Number(largestTx.amount)),
          }
        : null,
    },
    anggaranBulanIni: {
      totalLimitIDR: Math.round(budgetSummary.totalBudget),
      totalTerpakaiIDR: Math.round(budgetSummary.totalSpent),
      terpakaiPct: Math.round(budgetSummary.overallPct),
      jumlahKategoriLewatLimit: budgetSummary.overBudgetCount,
      detailTeratas: budgetSummary.items.slice(0, 5).map((item) => ({
        kategori: item.categoryName,
        limitIDR: Math.round(item.budgetAmount),
        terpakaiIDR: Math.round(item.spentAmount),
        terpakaiPct: Math.round(item.usedPct),
      })),
    },
    estimasiPengeluaranBulanDepanIDR:
      spendingForecast.forecastAmount !== null
        ? Math.round(spendingForecast.forecastAmount)
        : null,
  };

  const prompt = [
    "Kamu adalah asisten analis keuangan pribadi Indonesia untuk aplikasi Finance Journal.",
    "Tugasmu menganalisis data agregat keuangan bulan ini dan mengembalikan TEPAT SATU JSON objek.",
    "Aturan ketat:",
    "- Gunakan Bahasa Indonesia yang natural, singkat, jelas, dan membumi (hindari jargon berlebihan).",
    "- Hanya sebutkan angka atau fakta yang benar-benar ada di data JSON; format nominal sebagai Rp dengan pemisah titik ribuan.",
    "- Kembalikan JSON dengan struktur persis:",
    '{',
    '  "status": "healthy" | "caution" | "warning",',
    '  "statusLabel": "Sehat" | "Perlu Rem" | "Waspada",',
    '  "headline": "1-2 kalimat kesimpulan utama kondisi keuangan bulan ini",',
    '  "findings": [',
    '    { "title": "judul singkat temuan", "detail": "1 kalimat penjelasan berbasis angka nyata", "tone": "positive" | "neutral" | "alert" }',
    '  ],',
    '  "tips": [',
    '    { "action": "1 kalimat langkah konkret yang realistis untuk bulan depan", "impact": "estimasi dampak singkat mis. Hemat ~Rp 150.000/bln" }',
    '  ]',
    '}',
    "- Buat tepat 3 findings (soroti kategori pengeluaran/lonjakan, status anggaran jika ada, dan pola weekday vs weekend atau perbandingan bulan lalu).",
    "- Buat 2 sampai 3 tips konkret berbasis angka dari kategori terbesar atau anggaran yang hampir/sudah melewati limit.",
    "",
    `Data keuangan agregat JSON:\n${JSON.stringify(aggregatePayload)}`,
  ].join("\n");

  const model =
    process.env.GEMINI_REVIEW_MODEL?.trim() ||
    process.env.GEMINI_VISION_MODEL?.trim() ||
    "gemini-3.5-flash-lite";
  const geminiResult = await callGeminiJson({
    apiKey,
    model,
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    temperature: 0.2,
    timeoutMs: 22_000,
    contextLabel: "analisis AI",
  });

  if (!geminiResult.ok) {
    return NextResponse.json({ error: geminiResult.error }, { status: geminiResult.status });
  }

  const review = parseAiReviewResponse(geminiResult.rawText, new Date().toISOString());
  if (!review) {
    return NextResponse.json(
      { error: "Hasil analisis AI belum lengkap. Coba analisis ulang." },
      { status: 502 },
    );
  }

  return NextResponse.json({ review, fingerprint });
}

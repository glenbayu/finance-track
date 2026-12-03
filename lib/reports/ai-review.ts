export type AiReviewStatus = "healthy" | "caution" | "warning";

export type AiReviewFindingTone = "positive" | "neutral" | "alert";

export type AiReviewFinding = {
  title: string;
  detail: string;
  tone: AiReviewFindingTone;
};

export type AiReviewTip = {
  action: string;
  impact: string;
};

export type AiFinancialReview = {
  status: AiReviewStatus;
  statusLabel: string;
  headline: string;
  findings: AiReviewFinding[];
  tips: AiReviewTip[];
  generatedAt: string;
};

export type AiReviewFingerprintInput = {
  month: string;
  totalIncome: number;
  totalExpense: number;
  transactionCount: number;
  previousExpense: number;
  totalBudget: number;
  totalBudgetSpent: number;
  budgetCount: number;
};

export type WeekdayWeekendStats = {
  weekdayTotal: number;
  weekdayCount: number;
  weekendTotal: number;
  weekendCount: number;
};

const DEFAULT_STATUS_LABELS: Record<AiReviewStatus, string> = {
  healthy: "Sehat",
  caution: "Perlu Rem",
  warning: "Waspada",
};

function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, maxLength);
}

function normalizeStatus(value: unknown): AiReviewStatus {
  if (value === "healthy" || value === "caution" || value === "warning") {
    return value;
  }
  return "caution";
}

function normalizeTone(value: unknown): AiReviewFindingTone {
  if (value === "positive" || value === "neutral" || value === "alert") {
    return value;
  }
  return "neutral";
}

function extractJsonObject(rawText: string): Record<string, unknown> | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  try {
    const parsed = JSON.parse(trimmed) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        const parsed = JSON.parse(trimmed.slice(start, end + 1)) as unknown;
        return parsed && typeof parsed === "object" && !Array.isArray(parsed)
          ? (parsed as Record<string, unknown>)
          : null;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export function computeWeekdayVsWeekend(
  expenses: Array<{ transaction_date: string; amount: number }>,
): WeekdayWeekendStats {
  const stats: WeekdayWeekendStats = {
    weekdayTotal: 0,
    weekdayCount: 0,
    weekendTotal: 0,
    weekendCount: 0,
  };

  for (const item of expenses) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(item.transaction_date ?? "").trim());
    if (!match) continue;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (
      dt.getUTCFullYear() !== year ||
      dt.getUTCMonth() !== month - 1 ||
      dt.getUTCDate() !== day
    ) {
      continue;
    }

    const amount = Number.isFinite(Number(item.amount)) ? Number(item.amount) : 0;
    const weekday = dt.getUTCDay();
    if (weekday === 0 || weekday === 6) {
      stats.weekendTotal += amount;
      stats.weekendCount += 1;
    } else {
      stats.weekdayTotal += amount;
      stats.weekdayCount += 1;
    }
  }

  return stats;
}

export function buildAiReviewFingerprint(input: AiReviewFingerprintInput): string {
  const parts = [
    input.month,
    Math.round(Number(input.totalIncome) || 0),
    Math.round(Number(input.totalExpense) || 0),
    Math.round(Number(input.transactionCount) || 0),
    Math.round(Number(input.previousExpense) || 0),
    Math.round(Number(input.totalBudget) || 0),
    Math.round(Number(input.totalBudgetSpent) || 0),
    Math.round(Number(input.budgetCount) || 0),
  ];
  return parts.join("|");
}

export function parseAiReviewResponse(
  rawText: string,
  generatedAt: string,
): AiFinancialReview | null {
  const parsed = extractJsonObject(rawText);
  if (!parsed) return null;

  const status = normalizeStatus(parsed.status);
  const statusLabel = cleanText(parsed.statusLabel, 24) || DEFAULT_STATUS_LABELS[status];
  const headline = cleanText(parsed.headline, 240);
  if (!headline) return null;

  const rawFindings = Array.isArray(parsed.findings) ? parsed.findings : [];
  const findings: AiReviewFinding[] = [];
  for (const item of rawFindings) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const entry = item as Record<string, unknown>;
    const title = cleanText(entry.title, 80);
    const detail = cleanText(entry.detail, 220);
    if (!title || !detail) continue;
    findings.push({
      title,
      detail,
      tone: normalizeTone(entry.tone),
    });
    if (findings.length >= 4) break;
  }

  if (findings.length === 0) return null;

  const rawTips = Array.isArray(parsed.tips) ? parsed.tips : [];
  const tips: AiReviewTip[] = [];
  for (const item of rawTips) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const entry = item as Record<string, unknown>;
    const action = cleanText(entry.action, 180);
    if (!action) continue;
    tips.push({
      action,
      impact: cleanText(entry.impact, 80),
    });
    if (tips.length >= 3) break;
  }

  return {
    status,
    statusLabel,
    headline,
    findings,
    tips,
    generatedAt,
  };
}

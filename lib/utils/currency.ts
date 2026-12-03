export type CurrencyCode =
  | "IDR"
  | "USD"
  | "JPY"
  | "EUR"
  | "SGD"
  | "AUD"
  | "MYR";

export const SUPPORTED_CURRENCIES: CurrencyCode[] = [
  "IDR",
  "USD",
  "JPY",
  "EUR",
  "SGD",
  "AUD",
  "MYR",
];

const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  IDR: "Rp",
  USD: "$",
  JPY: "¥",
  EUR: "€",
  SGD: "S$",
  AUD: "A$",
  MYR: "RM",
};

function isSupportedCurrency(value: string): value is CurrencyCode {
  return (SUPPORTED_CURRENCIES as string[]).includes(value);
}

export function normalizeCurrencyCode(value: unknown): CurrencyCode {
  if (typeof value !== "string") return "IDR";
  const upper = value.toUpperCase();
  return isSupportedCurrency(upper) ? upper : "IDR";
}

const COMPACT_TIERS = [
  { threshold: 1e3, suffix: "rb" },
  { threshold: 1e6, suffix: "jt" },
  { threshold: 1e9, suffix: "M" },
  { threshold: 1e12, suffix: "T" },
] as const;

function formatNumberID(absValue: number, maxFractionDigits: number): string {
  if (!Number.isFinite(absValue)) return "0";
  const [intPart, fracPart = ""] = absValue.toFixed(maxFractionDigits).split(".");
  const groupedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  if (maxFractionDigits <= 0) return groupedInt;
  const trimmedFrac = fracPart.replace(/0+$/, "");
  return trimmedFrac ? `${groupedInt},${trimmedFrac}` : groupedInt;
}

export function getCurrencySymbol(currency: CurrencyCode) {
  return CURRENCY_SYMBOLS[currency];
}

export function formatCurrency(amount: number, currency: CurrencyCode) {
  const safe = Number.isFinite(amount) ? amount : 0;
  const maxDecimals = currency === "IDR" || currency === "JPY" ? 0 : 2;
  const factor = 10 ** maxDecimals;
  const roundedAbs = Math.round(Math.abs(safe) * factor) / factor;
  const sign = safe < 0 && roundedAbs > 0 ? "-" : "";
  const formatted = formatNumberID(roundedAbs, maxDecimals);
  if (currency === "IDR") return `${sign}Rp ${formatted}`;
  return `${sign}${getCurrencySymbol(currency)}${formatted}`;
}

export function formatCompactNumberID(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 && abs >= 0.05 ? "-" : "";

  let tierIndex = -1;
  for (let i = COMPACT_TIERS.length - 1; i >= 0; i -= 1) {
    if (abs >= COMPACT_TIERS[i].threshold) {
      tierIndex = i;
      break;
    }
  }

  if (tierIndex === -1) {
    const rounded = Math.round(abs * 10) / 10;
    if (rounded >= 1000) {
      return `${sign}1rb`;
    }
    return `${sign}${formatNumberID(rounded, 1)}`;
  }

  let chosenIndex = tierIndex;
  let scaled = Math.round((abs / COMPACT_TIERS[chosenIndex].threshold) * 10) / 10;
  while (scaled >= 1000 && chosenIndex + 1 < COMPACT_TIERS.length) {
    chosenIndex += 1;
    scaled = Math.round((abs / COMPACT_TIERS[chosenIndex].threshold) * 10) / 10;
  }

  return `${sign}${formatNumberID(scaled, 1)}${COMPACT_TIERS[chosenIndex].suffix}`;
}

export function convertFromIDR(
  amountIDR: number,
  targetCurrency: CurrencyCode,
  rateFromIDRToTarget: number,
) {
  if (targetCurrency === "IDR") return amountIDR;
  return amountIDR * rateFromIDRToTarget;
}


const MONTHS_SHORT_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

const MONTHS_LONG_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

export function formatRupiah(amount: number) {
  const safe = Number.isFinite(amount) ? amount : 0;
  const roundedAbs = Math.round(Math.abs(safe));
  const sign = safe < 0 && roundedAbs > 0 ? "-" : "";
  const grouped = String(roundedAbs).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sign}Rp ${grouped}`;
}

function toJakartaYmdParts(date: string | Date): { year: number; month: number; day: number } | null {
  if (typeof date === "string") {
    const trimmed = date.trim();
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (match) {
      return {
        year: Number(match[1]),
        month: Number(match[2]),
        day: Number(match[3]),
      };
    }
  }

  const parsed = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsed.getTime())) return null;

  // Asia/Jakarta is fixed at UTC+7 year-round with no daylight saving transitions.
  const jakarta = new Date(parsed.getTime() + 7 * 60 * 60 * 1000);
  return {
    year: jakarta.getUTCFullYear(),
    month: jakarta.getUTCMonth() + 1,
    day: jakarta.getUTCDate(),
  };
}

export function formatDate(date: string | Date) {
  const parts = toJakartaYmdParts(date);
  if (!parts) return String(date);
  const monthLabel = MONTHS_SHORT_ID[parts.month - 1];
  if (!monthLabel) return String(date);
  return `${String(parts.day).padStart(2, "0")} ${monthLabel} ${parts.year}`;
}

export function formatLongDate(date: string | Date): string | null {
  const parts = toJakartaYmdParts(date);
  if (!parts) return null;
  const monthLabel = MONTHS_LONG_ID[parts.month - 1];
  if (!monthLabel) return null;
  return `${parts.day} ${monthLabel} ${parts.year}`;
}

export function formatMonthLabel(month: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return month;
  const [year, monthNum] = month.split("-").map(Number);
  return `${MONTHS_LONG_ID[monthNum - 1]} ${year}`;
}

export function formatShortMonthLabel(month: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return month;
  const [year, monthNum] = month.split("-").map(Number);
  return `${MONTHS_SHORT_ID[monthNum - 1]} ${year}`;
}

export function formatShortMonthYear2(month: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return month;
  const [year, monthNum] = month.split("-").map(Number);
  return `${MONTHS_SHORT_ID[monthNum - 1]} ${String(year).slice(-2)}`;
}

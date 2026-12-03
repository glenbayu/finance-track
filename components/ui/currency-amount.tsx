"use client";

import { convertFromIDR, formatCompactNumberID, getCurrencySymbol } from "@/lib/utils/currency";
import { useDisplayCurrency } from "@/hooks/use-display-currency";

type CurrencyAmountProps = {
  amountIDR: number;
  className?: string;
  sign?: "" | "+" | "-";
  absolute?: boolean;
  compact?: boolean;
};

export default function CurrencyAmount({
  amountIDR,
  className = "",
  sign = "",
  absolute = false,
  compact = false,
}: CurrencyAmountProps) {
  const { formatFromIDR, effectiveCurrency, rateFromIDR } = useDisplayCurrency();
  const safeAmount = Number.isFinite(amountIDR) ? amountIDR : 0;
  const displayAmount = absolute ? Math.abs(safeAmount) : safeAmount;
  const fullText = formatFromIDR(displayAmount);

  if (compact) {
    const converted = convertFromIDR(displayAmount, effectiveCurrency, rateFromIDR);
    const compactNumber = formatCompactNumberID(converted);
    const symbol = getCurrencySymbol(effectiveCurrency);

    return (
      <span className={`figure ${className}`.trim()} title={fullText}>
        {sign}
        {symbol}
        {compactNumber}
      </span>
    );
  }

  return (
    <span className={`figure ${className}`.trim()}>
      {sign}
      {fullText}
    </span>
  );
}

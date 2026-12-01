"use client";

import { useId, useState } from "react";

type BudgetAmountInputProps = {
  id?: string;
  name?: string;
  defaultValue?: number;
  valueDigits?: string;
  onDigitsChange?: (digits: string) => void;
  required?: boolean;
  placeholder?: string;
  className?: string;
  showPrefix?: boolean;
};

function formatRupiahInput(value: string) {
  const numeric = value.replace(/\D/g, "");
  if (!numeric) return "";
  return new Intl.NumberFormat("id-ID").format(Number(numeric));
}

export default function BudgetAmountInput({
  id,
  name = "amount",
  defaultValue = 0,
  valueDigits,
  onDigitsChange,
  required = true,
  placeholder = "Contoh: 1.000.000",
  className = "input-base",
  showPrefix = true,
}: BudgetAmountInputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  const isControlled = valueDigits !== undefined;
  const [internalDisplay, setInternalDisplay] = useState(() => {
    if (!Number.isFinite(defaultValue) || defaultValue <= 0) return "";
    return formatRupiahInput(String(Math.round(defaultValue)));
  });

  const display = isControlled ? formatRupiahInput(valueDigits) : internalDisplay;
  const cleanDigits = display.replace(/\D/g, "");

  return (
    <div className="relative w-full min-w-0">
      {showPrefix ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-medium"
          style={{ color: "var(--lk-text-muted)" }}
        >
          Rp
        </span>
      ) : null}
      <input
        id={inputId}
        type="text"
        inputMode="numeric"
        aria-label="Nominal anggaran dalam Rupiah"
        value={display}
        onChange={(event) => {
          const digits = event.currentTarget.value.replace(/\D/g, "");
          if (isControlled) {
            onDigitsChange?.(digits);
          } else {
            setInternalDisplay(formatRupiahInput(digits));
          }
        }}
        placeholder={placeholder}
        className={`${className} ${showPrefix ? "pl-10" : ""} figure`}
        required={required}
      />
      <input type="hidden" name={name} value={cleanDigits} />
    </div>
  );
}

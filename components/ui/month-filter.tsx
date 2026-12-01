"use client";

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, ChevronDown, LoaderCircle } from "lucide-react";
import { formatMonthLabel } from "@/lib/utils/format";
import { triggerRouteProgressStart } from "@/components/ui/route-progress";

type MonthFilterProps = {
  selectedMonth: string;
  className?: string;
  buttonClassName?: string;
  compact?: boolean;
  shortLabel?: boolean;
  showCalendarIcon?: boolean;
};

function isMonthValue(value: string) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

function subscribeToNoChanges() {
  return () => {};
}

function getMonthInputSupport() {
  if (typeof document === "undefined") return true;
  const input = document.createElement("input");
  input.setAttribute("type", "month");
  return input.type === "month";
}

function getServerMonthInputSupport() {
  return true;
}

function toMonthParts(value: string) {
  if (!isMonthValue(value)) {
    const today = new Date();
    return {
      year: today.getFullYear(),
      month: today.getMonth() + 1,
    };
  }

  const [year, month] = value.split("-").map(Number);
  return { year, month };
}

export default function MonthFilter({
  selectedMonth,
  className = "",
  buttonClassName = "",
  compact = false,
  shortLabel = false,
  showCalendarIcon = false,
}: MonthFilterProps) {
  const inputId = useId();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const compactInputRef = useRef<HTMLInputElement | null>(null);
  const [displayMonth, setDisplayMonth] = useState(selectedMonth);
  const [previousSelectedMonth, setPreviousSelectedMonth] = useState(selectedMonth);
  const supportsMonthInput = useSyncExternalStore(
    subscribeToNoChanges,
    getMonthInputSupport,
    getServerMonthInputSupport,
  );
  const [isCoarsePointer, setIsCoarsePointer] = useState(false);
  const [isCompactOpen, setIsCompactOpen] = useState(false);

  // Reset picker state during render if navigation changes the selected month.
  if (selectedMonth !== previousSelectedMonth) {
    setPreviousSelectedMonth(selectedMonth);
    setDisplayMonth(selectedMonth);
  }

  useEffect(() => {
    if (!isCompactOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target)) {
        setIsCompactOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsCompactOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isCompactOpen]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(pointer: coarse)");
    const update = () => setIsCoarsePointer(mediaQuery.matches);
    update();

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", update);
      return () => mediaQuery.removeEventListener("change", update);
    }

    mediaQuery.addListener(update);
    return () => mediaQuery.removeListener(update);
  }, []);

  function handleMonthChange(nextMonth: string) {
    if (nextMonth === selectedMonth) return;
    if (nextMonth && !isMonthValue(nextMonth)) return;

    triggerRouteProgressStart();

    const params = new URLSearchParams(searchParams.toString());

    if (nextMonth) {
      params.set("month", nextMonth);
    } else {
      params.delete("month");
    }

    params.delete("page");

    const query = params.toString();
    const nextUrl = query ? `${pathname}?${query}` : pathname;

    startTransition(() => {
      router.replace(nextUrl, { scroll: false });
    });
  }

  const { year: displayYear, month: displayMonthNum } = useMemo(
    () => toMonthParts(displayMonth),
    [displayMonth],
  );

  const yearOptions = useMemo(() => {
    const start = displayYear - 6;
    const end = displayYear + 6;
    return Array.from({ length: end - start + 1 }, (_, index) => start + index);
  }, [displayYear]);

  const monthOptions = [
    { value: 1, label: "Jan" },
    { value: 2, label: "Feb" },
    { value: 3, label: "Mar" },
    { value: 4, label: "Apr" },
    { value: 5, label: "Mei" },
    { value: 6, label: "Jun" },
    { value: 7, label: "Jul" },
    { value: 8, label: "Agu" },
    { value: 9, label: "Sep" },
    { value: 10, label: "Okt" },
    { value: 11, label: "Nov" },
    { value: 12, label: "Des" },
  ];

  function updateFromFallback(nextYear: number, nextMonthNum: number) {
    const safeMonth = Math.min(12, Math.max(1, nextMonthNum));
    const nextMonth = `${nextYear}-${String(safeMonth).padStart(2, "0")}`;
    setDisplayMonth(nextMonth);
    setIsCompactOpen(false);
    handleMonthChange(nextMonth);
  }

  const useDropdownPicker = isCoarsePointer || !supportsMonthInput;
  const shortMonthName = monthOptions[displayMonthNum - 1]?.label;
  const compactLabel =
    shortLabel && shortMonthName
      ? `${shortMonthName} ${displayYear}`
      : formatMonthLabel(displayMonth);
  const useCompactNativePicker = compact && supportsMonthInput;
  const resolvedCompactButtonClass =
    buttonClassName ||
    "btn-secondary h-9 w-full min-w-0 justify-between gap-1 rounded-lg px-3 text-xs font-medium transition-colors duration-150";

  function openCompactNativePicker() {
    const input = compactInputRef.current;
    if (!input) return;

    if (typeof input.showPicker === "function") {
      input.showPicker();
      return;
    }

    input.focus();
    input.click();
  }

  return (
    <div ref={rootRef} className={`relative min-w-0 ${className}`}>
      {useCompactNativePicker ? (
        <>
          <button
            type="button"
            onClick={openCompactNativePicker}
            disabled={isPending}
            className={`${resolvedCompactButtonClass} ${isPending ? "opacity-75 cursor-wait" : ""}`}
          >
            <span className="inline-flex items-center gap-1.5 min-w-0 truncate text-left">
              {showCalendarIcon ? <CalendarDays size={15} className="shrink-0 text-[var(--lk-primary)]" /> : null}
              <span className="truncate">{compactLabel}</span>
            </span>
            {isPending ? (
              <LoaderCircle size={14} className="shrink-0 animate-spin text-[var(--lk-primary)]" />
            ) : (
              <ChevronDown size={14} className="shrink-0 text-[var(--lk-text-muted)]" />
            )}
          </button>

          <label htmlFor={`${inputId}-compact-native`} className="sr-only">
            Pilih bulan
          </label>
          <input
            ref={compactInputRef}
            id={`${inputId}-compact-native`}
            type="month"
            value={displayMonth}
            aria-busy={isPending}
            inputMode="numeric"
            pattern="[0-9]{4}-[0-9]{2}"
            onChange={(event) => {
              const nextMonth = event.currentTarget.value;
              setDisplayMonth(nextMonth);
              handleMonthChange(nextMonth);
            }}
            tabIndex={-1}
            className="pointer-events-none absolute left-0 top-0 h-px w-px opacity-0"
          />
        </>
      ) : compact ? (
        <>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={isCompactOpen}
            onClick={() => setIsCompactOpen((current) => !current)}
            disabled={isPending}
            className={`${resolvedCompactButtonClass} ${isPending ? "opacity-75 cursor-wait" : ""}`}
          >
            <span className="inline-flex items-center gap-1.5 min-w-0 truncate text-left">
              {showCalendarIcon ? <CalendarDays size={15} className="shrink-0 text-[var(--lk-primary)]" /> : null}
              <span className="truncate">{compactLabel}</span>
            </span>
            {isPending ? (
              <LoaderCircle size={14} className="shrink-0 animate-spin text-[var(--lk-primary)]" />
            ) : (
              <ChevronDown
                size={14}
                className={`shrink-0 text-[var(--lk-text-muted)] transition-transform ${
                  isCompactOpen ? "rotate-180" : ""
                }`}
              />
            )}
          </button>

          {isCompactOpen ? (
            <div className="absolute right-0 top-full z-[90] mt-2 min-w-[220px] rounded-xl border border-[color:var(--lk-border-strong)] bg-[color:var(--lk-surface)] p-3 shadow-[0_8px_24px_rgba(0,0,0,0.08)]">
              <div className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] gap-2">
                <label htmlFor={`${inputId}-compact-month`} className="sr-only">
                  Pilih bulan
                </label>
                <select
                  id={`${inputId}-compact-month`}
                  value={displayMonthNum}
                  aria-label="Pilih bulan"
                  onChange={(event) => updateFromFallback(displayYear, Number(event.currentTarget.value))}
                  className="input-base select-base h-10 rounded-lg py-2 text-sm"
                >
                  {monthOptions.map((monthOption) => (
                    <option key={monthOption.value} value={monthOption.value}>
                      {monthOption.label}
                    </option>
                  ))}
                </select>

                <label htmlFor={`${inputId}-compact-year`} className="sr-only">
                  Pilih tahun
                </label>
                <select
                  id={`${inputId}-compact-year`}
                  value={displayYear}
                  aria-label="Pilih tahun"
                  onChange={(event) => updateFromFallback(Number(event.currentTarget.value), displayMonthNum)}
                  className="input-base select-base h-10 rounded-lg py-2 text-sm"
                >
                  {yearOptions.map((yearOption) => (
                    <option key={yearOption} value={yearOption}>
                      {yearOption}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : null}
        </>
      ) : useDropdownPicker ? (
        <div className="grid grid-cols-2 gap-2">
          <label htmlFor={`${inputId}-month`} className="sr-only">
            Pilih bulan
          </label>
          <select
            id={`${inputId}-month`}
            value={displayMonthNum}
            aria-label="Pilih bulan"
            onChange={(event) => updateFromFallback(displayYear, Number(event.currentTarget.value))}
            className="input-base select-base h-11 py-2 text-base sm:h-10 sm:text-sm"
          >
            {monthOptions.map((monthOption) => (
              <option key={monthOption.value} value={monthOption.value}>
                {monthOption.label}
              </option>
            ))}
          </select>

          <label htmlFor={`${inputId}-year`} className="sr-only">
            Pilih tahun
          </label>
          <select
            id={`${inputId}-year`}
            value={displayYear}
            aria-label="Pilih tahun"
            onChange={(event) => updateFromFallback(Number(event.currentTarget.value), displayMonthNum)}
            className="input-base select-base h-11 py-2 text-base sm:h-10 sm:text-sm"
          >
            {yearOptions.map((yearOption) => (
              <option key={yearOption} value={yearOption}>
                {yearOption}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <>
          <label htmlFor={inputId} className="sr-only">
            Pilih bulan
          </label>
          <CalendarDays
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--lk-text-muted)]"
          />
          <input
            id={inputId}
            type="month"
            value={displayMonth}
            aria-busy={isPending}
            inputMode="numeric"
            pattern="[0-9]{4}-[0-9]{2}"
            onChange={(event) => {
              const nextMonth = event.currentTarget.value;
              setDisplayMonth(nextMonth);
              handleMonthChange(nextMonth);
            }}
            className="input-base h-11 w-full min-w-0 py-2 pl-9 pr-10 text-base sm:h-10 sm:text-sm"
          />
        </>
      )}
      {isPending && !compact ? (
        <LoaderCircle
          size={15}
          className={
            useDropdownPicker
              ? "absolute right-3 top-3 animate-spin text-[var(--lk-primary)]"
              : "absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-[var(--lk-primary)]"
          }
        />
      ) : null}
    </div>
  );
}

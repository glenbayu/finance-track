"use client";

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, LoaderCircle } from "lucide-react";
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
  const [displayMonth, setDisplayMonth] = useState(selectedMonth);
  const [previousSelectedMonth, setPreviousSelectedMonth] = useState(selectedMonth);
  const supportsMonthInput = useSyncExternalStore(
    subscribeToNoChanges,
    getMonthInputSupport,
    getServerMonthInputSupport,
  );
  const [isCoarsePointer, setIsCoarsePointer] = useState(false);
  const [isCompactOpen, setIsCompactOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(() => toMonthParts(selectedMonth).year);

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

    const currentQuery = searchParams.toString();
    const currentUrl = currentQuery ? `${pathname}?${currentQuery}` : pathname;

    const params = new URLSearchParams(currentQuery);

    if (nextMonth) {
      params.set("month", nextMonth);
    } else {
      params.delete("month");
    }

    params.delete("page");

    const query = params.toString();
    const nextUrl = query ? `${pathname}?${query}` : pathname;

    if (nextUrl === currentUrl) return;

    triggerRouteProgressStart();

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
  const resolvedCompactButtonClass =
    buttonClassName ||
    "btn-secondary h-9 w-full min-w-0 justify-between gap-1 rounded-lg px-3 text-xs font-medium transition-colors duration-150";

  return (
    <div ref={rootRef} className={`relative min-w-0 ${className}`}>
      {compact ? (
        <>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={isCompactOpen}
            onClick={() => {
              const nextOpen = !isCompactOpen;
              if (nextOpen) {
                setPickerYear(displayYear);
              }
              setIsCompactOpen(nextOpen);
            }}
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
            <div
              role="dialog"
              aria-label="Pilih bulan dan tahun"
              className="absolute right-0 top-full z-[90] mt-2 w-[min(264px,calc(100vw-2rem))] rounded-2xl border border-[color:var(--lk-border-strong)] bg-[color:var(--lk-surface)] p-3 shadow-[0_12px_30px_-8px_rgba(17,66,50,0.18),0_4px_12px_rgba(0,0,0,0.08)] dark:shadow-[0_14px_34px_-6px_rgba(0,0,0,0.6)]"
            >
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <button
                  type="button"
                  aria-label="Tahun sebelumnya"
                  onClick={() => setPickerYear((year) => year - 1)}
                  className="inline-flex h-11 w-11 md:h-8 md:w-8 items-center justify-center rounded-xl border border-[var(--lk-border)] bg-[var(--lk-bg)] text-[var(--lk-text-muted)] transition-colors hover:bg-[var(--lk-surface-hover)] hover:text-[var(--lk-text)]"
                >
                  <ChevronLeft size={16} />
                </button>
                <span className="tabular-nums text-sm font-semibold text-[var(--lk-text)]">
                  {pickerYear}
                </span>
                <button
                  type="button"
                  aria-label="Tahun berikutnya"
                  onClick={() => setPickerYear((year) => year + 1)}
                  className="inline-flex h-11 w-11 md:h-8 md:w-8 items-center justify-center rounded-xl border border-[var(--lk-border)] bg-[var(--lk-bg)] text-[var(--lk-text-muted)] transition-colors hover:bg-[var(--lk-surface-hover)] hover:text-[var(--lk-text)]"
                >
                  <ChevronRight size={16} />
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {monthOptions.map((monthOption) => {
                  const isActiveMonth =
                    pickerYear === displayYear && monthOption.value === displayMonthNum;
                  return (
                    <button
                      key={monthOption.value}
                      type="button"
                      aria-pressed={isActiveMonth}
                      onClick={() => updateFromFallback(pickerYear, monthOption.value)}
                      className={`min-h-11 md:min-h-9 rounded-xl text-xs transition-colors ${
                        isActiveMonth
                          ? "bg-[var(--lk-primary)] font-semibold text-[var(--lk-primary-ink)] shadow-xs"
                          : "bg-[var(--lk-bg)] font-medium text-[var(--lk-text)] hover:bg-[var(--lk-surface-hover)]"
                      }`}
                    >
                      {monthOption.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[var(--lk-border)] pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    updateFromFallback(now.getFullYear(), now.getMonth() + 1);
                  }}
                  className="min-h-11 md:min-h-8 rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--lk-primary)] transition-colors hover:bg-[var(--lk-surface-hover)]"
                >
                  Bulan ini
                </button>
                <button
                  type="button"
                  onClick={() => setIsCompactOpen(false)}
                  className="min-h-11 md:min-h-8 rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--lk-text-muted)] transition-colors hover:bg-[var(--lk-surface-hover)] hover:text-[var(--lk-text)]"
                >
                  Tutup
                </button>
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

"use client";

import { Eye, EyeOff } from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from "react";
import { AMOUNT_PRIVACY_STORAGE_KEY, MASKED_AMOUNTS_EVENT } from "@/lib/utils/preferences";

type MaskedAmountContextValue = {
  isHidden: boolean;
  toggle: () => void;
};

const MaskedAmountContext = createContext<MaskedAmountContextValue | null>(null);

export function useMaskedAmounts() {
  return useContext(MaskedAmountContext);
}

type MaskedAmountProviderProps = {
  children: React.ReactNode;
  storageKey?: string;
};

export function MaskedAmountProvider({
  children,
  storageKey = AMOUNT_PRIVACY_STORAGE_KEY,
}: MaskedAmountProviderProps) {
  const subscribe = useCallback((callback: () => void) => {
    if (typeof window === "undefined") return () => {};

    const handler = () => callback();
    window.addEventListener("storage", handler);
    window.addEventListener(MASKED_AMOUNTS_EVENT, handler);

    return () => {
      window.removeEventListener("storage", handler);
      window.removeEventListener(MASKED_AMOUNTS_EVENT, handler);
    };
  }, []);

  const getSnapshot = useCallback(() => {
    try {
      const value = window.localStorage.getItem(storageKey);
      return value === "1" || value === "true";
    } catch {
      return false;
    }
  }, [storageKey]);

  const isHidden = useSyncExternalStore(subscribe, getSnapshot, () => true);
  const toggle = useCallback(() => {
    const nextHidden = !getSnapshot();
    try {
      window.localStorage.setItem(storageKey, nextHidden ? "true" : "false");
    } catch {}
    window.dispatchEvent(new Event(MASKED_AMOUNTS_EVENT));
  }, [getSnapshot, storageKey]);

  const value = useMemo<MaskedAmountContextValue>(
    () => ({
      isHidden,
      toggle,
    }),
    [isHidden, toggle],
  );

  return (
    <MaskedAmountContext.Provider value={value}>
      {children}
    </MaskedAmountContext.Provider>
  );
}

type MaskedAmountProps = {
  value: string;
  maskedText?: string;
  valueClassName?: string;
  buttonClassName?: string;
  showToggle?: boolean;
  showLabel?: string;
  hideLabel?: string;
  showTitle?: string;
  hideTitle?: string;
};

export function MaskedAmountToggleButton({
  className = "",
  showLabel = "Tampilkan saldo",
  hideLabel = "Sembunyikan saldo",
  iconSize = 17,
}: {
  className?: string;
  showLabel?: string;
  hideLabel?: string;
  iconSize?: number;
}) {
  const context = useMaskedAmounts();
  const isHidden = context?.isHidden ?? false;
  const toggleHidden = context?.toggle;

  return (
    <button
      type="button"
      onClick={toggleHidden}
      className={className}
      aria-label={isHidden ? showLabel : hideLabel}
      title={isHidden ? showLabel : hideLabel}
      disabled={!toggleHidden}
    >
      {isHidden ? <Eye size={iconSize} /> : <EyeOff size={iconSize} />}
    </button>
  );
}

export default function MaskedAmount({
  value,
  maskedText = "******",
  valueClassName = "",
  buttonClassName = "btn-secondary h-9 w-9 px-0",
  showToggle = true,
  showLabel = "Tampilkan nominal",
  hideLabel = "Sembunyikan nominal",
  showTitle = "Tampilkan",
  hideTitle = "Sembunyikan",
}: MaskedAmountProps) {
  const context = useMaskedAmounts();
  const isHidden = context?.isHidden ?? false;
  const toggleHidden = context?.toggle;

  if (!showToggle) {
    return (
      <span className={`figure ${valueClassName}`.trim() || undefined}>
        {isHidden ? maskedText : value}
      </span>
    );
  }

  return (
    <div className="flex items-center justify-between gap-3">
      <span className={`figure ${valueClassName}`.trim()}>
        {isHidden ? maskedText : value}
      </span>
      <button
        type="button"
        onClick={toggleHidden}
        className={`rounded-full transition-transform active:scale-95 ${buttonClassName}`}
        aria-label={isHidden ? showLabel : hideLabel}
        title={isHidden ? showTitle : hideTitle}
        disabled={!toggleHidden}
      >
        {isHidden ? <Eye size={16} /> : <EyeOff size={16} />}
      </button>
    </div>
  );
}

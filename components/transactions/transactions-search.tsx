"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LoaderCircle, Search } from "lucide-react";

type TransactionsSearchProps = {
  defaultValue?: string;
  className?: string;
  placeholder?: string;
  smallScreenPlaceholder?: string;
  useSmallScreenPlaceholder?: boolean;
  enableShortcut?: boolean;
};

export default function TransactionsSearch({
  defaultValue = "",
  className = "",
  placeholder = "Cari catatan, kategori, atau tipe...",
  smallScreenPlaceholder = "Cari transaksi...",
  useSmallScreenPlaceholder = false,
  enableShortcut = false,
}: TransactionsSearchProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [value, setValue] = useState(defaultValue);
  const [previousDefaultValue, setPreviousDefaultValue] = useState(defaultValue);
  const [isSmallScreen, setIsSmallScreen] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Reset local input state during render when navigation changes the prop.
  if (defaultValue !== previousDefaultValue) {
    setPreviousDefaultValue(defaultValue);
    setValue(defaultValue);
  }

  useEffect(() => {
    if (!enableShortcut) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const active = document.activeElement as HTMLElement | null;
      if (
        active &&
        (active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA" ||
          active.tagName === "SELECT" ||
          active.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector("dialog[open]")) return;
      const input = inputRef.current;
      if (!input || input.offsetParent === null) return;
      event.preventDefault();
      input.focus();
      input.select();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enableShortcut]);

  useEffect(() => {
    if (!useSmallScreenPlaceholder) return;
    const media = window.matchMedia("(max-width: 390px)");
    const update = () => setIsSmallScreen(media.matches);
    update();

    if (typeof media.addEventListener === "function") {
      media.addEventListener("change", update);
      return () => media.removeEventListener("change", update);
    }

    media.addListener(update);
    return () => media.removeListener(update);
  }, [useSmallScreenPlaceholder]);

  const normalized = useMemo(() => value.trim(), [value]);
  const currentSearchInUrl = (searchParams.get("search") ?? "").trim();

  const applySearchToUrl = useCallback(
    (nextValue: string) => {
      const params = new URLSearchParams(searchParams.toString());

      if (nextValue) {
        params.set("search", nextValue);
      } else {
        params.delete("search");
      }

      params.delete("page");

      const query = params.toString();
      const nextUrl = query ? `${pathname}?${query}` : pathname;

      startTransition(() => {
        router.replace(nextUrl, { scroll: false });
      });
    },
    [pathname, router, searchParams, startTransition],
  );

  useEffect(() => {
    const handle = window.setTimeout(() => {
      if (normalized === currentSearchInUrl) return;
      applySearchToUrl(normalized);
    }, 420);

    return () => window.clearTimeout(handle);
  }, [applySearchToUrl, currentSearchInUrl, normalized]);

  return (
    <div className={`relative min-w-0 ${className}`}>
      <Search
        size={16}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400"
      />
      <input
        ref={inputRef}
        type="text"
        aria-label="Cari transaksi"
        value={value}
        onChange={(event) => setValue(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          applySearchToUrl(value.trim());
        }}
        onBlur={() => {
          applySearchToUrl(value.trim());
        }}
        placeholder={useSmallScreenPlaceholder && isSmallScreen ? smallScreenPlaceholder : placeholder}
        className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 pl-9 pr-9 text-sm ring-offset-white file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-800 dark:bg-[#0a0a0a] dark:ring-offset-[#0a0a0a] dark:placeholder:text-slate-400 dark:focus-visible:ring-emerald-400 transition-colors"
      />
      {isPending ? (
        <LoaderCircle
          size={15}
          className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-slate-400"
        />
      ) : enableShortcut && !value ? (
        <kbd
          className="pointer-events-none hidden lg:inline-flex absolute right-2.5 top-1/2 -translate-y-1/2 h-5 min-w-5 items-center justify-center rounded border px-1 text-[10px] font-semibold"
          style={{
            borderColor: "var(--lk-border-strong)",
            backgroundColor: "var(--lk-surface-raised)",
            color: "var(--lk-text-muted)",
          }}
          aria-hidden="true"
        >
          /
        </kbd>
      ) : null}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeftRight,
  BarChart3,
  CornerDownLeft,
  Home,
  MinusCircle,
  Moon,
  PlusCircle,
  ReceiptText,
  Repeat,
  Search,
  Settings,
  Sun,
  Tags,
  Target,
  Wallet,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { toggleTheme } from "@/lib/theme";

type CommandAction = {
  id: string;
  group: "Aksi cepat" | "Navigasi" | "Pencarian";
  label: string;
  hint?: string;
  keywords: string;
  icon: LucideIcon;
  run: () => void;
};

export const OPEN_COMMAND_PALETTE_EVENT = "fj:open-command-palette";

function isEditableElement(el: Element | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return (
    el.tagName === "INPUT" ||
    el.tagName === "TEXTAREA" ||
    el.tagName === "SELECT" ||
    el.isContentEditable
  );
}

export default function CommandPalette() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const month = searchParams.get("month")?.trim();

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [isDarkTheme, setIsDarkTheme] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const openPalette = useCallback(() => {
    setIsDarkTheme(document.documentElement.classList.contains("dark"));
    setQuery("");
    setActiveIndex(0);
    setOpen(true);
  }, []);

  const closePalette = useCallback(() => {
    setOpen(false);
  }, []);

  useEffect(() => {
    const onOpenEvent = () => openPalette();
    window.addEventListener(OPEN_COMMAND_PALETTE_EVENT, onOpenEvent);

    const onKeyDown = (event: KeyboardEvent) => {
      const isCmdOrCtrlK = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
      const isSlashShortcut =
        event.key === "/" &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        pathname !== "/transactions";

      if (isCmdOrCtrlK) {
        event.preventDefault();
        if (open) {
          closePalette();
        } else {
          openPalette();
        }
        return;
      }

      if (isSlashShortcut && !open) {
        if (isEditableElement(document.activeElement)) return;
        if (document.querySelector("dialog[open], [role='dialog']")) return;
        event.preventDefault();
        openPalette();
        return;
      }

      if (event.key === "Escape" && open) {
        event.preventDefault();
        closePalette();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener(OPEN_COMMAND_PALETTE_EVENT, onOpenEvent);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [closePalette, open, openPalette, pathname]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const raf = requestAnimationFrame(() => inputRef.current?.focus());
    return () => {
      cancelAnimationFrame(raf);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const withActiveMonth = useCallback(
    (path: string) => {
      if (!month) return path;
      const sep = path.includes("?") ? "&" : "?";
      return `${path}${sep}month=${encodeURIComponent(month)}`;
    },
    [month],
  );

  const navigateTo = useCallback(
    (href: string) => {
      closePalette();
      router.push(href);
    },
    [closePalette, router],
  );

  const staticCommands = useMemo<CommandAction[]>(() => {
    return [
      {
        id: "new-expense",
        group: "Aksi cepat",
        label: "Catat Pengeluaran Baru",
        hint: "Form transaksi",
        keywords: "tambah pengeluaran expense belanja keluar catat",
        icon: MinusCircle,
        run: () => navigateTo("/transactions/new?type=expense"),
      },
      {
        id: "new-income",
        group: "Aksi cepat",
        label: "Catat Pemasukan Baru",
        hint: "Form transaksi",
        keywords: "tambah pemasukan income gaji masuk bonus catat",
        icon: PlusCircle,
        run: () => navigateTo("/transactions/new?type=income"),
      },
      {
        id: "new-transfer",
        group: "Aksi cepat",
        label: "Transfer Antar Dompet",
        hint: "Pindah saldo",
        keywords: "transfer pindah saldo dompet bank ewallet",
        icon: ArrowLeftRight,
        run: () => navigateTo("/transactions/new?type=transfer"),
      },
      {
        id: "toggle-theme",
        group: "Aksi cepat",
        label: isDarkTheme ? "Ganti ke Mode Terang" : "Ganti ke Mode Gelap",
        hint: "Tampilan",
        keywords: "tema theme dark light mode gelap terang",
        icon: isDarkTheme ? Sun : Moon,
        run: () => {
          toggleTheme();
          closePalette();
        },
      },
      {
        id: "nav-dashboard",
        group: "Navigasi",
        label: "Ringkasan",
        hint: "/",
        keywords: "home dashboard beranda ringkasan saldo",
        icon: Home,
        run: () => navigateTo(withActiveMonth("/")),
      },
      {
        id: "nav-transactions",
        group: "Navigasi",
        label: "Daftar Transaksi",
        hint: "/transactions",
        keywords: "transaksi riwayat mutasi ledger cari",
        icon: ReceiptText,
        run: () => navigateTo(withActiveMonth("/transactions")),
      },
      {
        id: "nav-reports",
        group: "Navigasi",
        label: "Laporan & Analisis",
        hint: "/reports",
        keywords: "laporan analisis grafik export csv forecast",
        icon: BarChart3,
        run: () => navigateTo(withActiveMonth("/reports")),
      },
      {
        id: "nav-budgets",
        group: "Navigasi",
        label: "Anggaran Bulanan",
        hint: "/budgets",
        keywords: "anggaran budget batas pacing",
        icon: Target,
        run: () => navigateTo(withActiveMonth("/budgets")),
      },
      {
        id: "nav-wallets",
        group: "Navigasi",
        label: "Dompet & Piutang",
        hint: "/wallets",
        keywords: "dompet rekening bank tunai piutang",
        icon: Wallet,
        run: () => navigateTo(withActiveMonth("/wallets")),
      },
      {
        id: "nav-recurring",
        group: "Navigasi",
        label: "Tagihan & Transaksi Rutin",
        hint: "/recurring",
        keywords: "rutin langganan tagihan jadwal",
        icon: Repeat,
        run: () => navigateTo("/recurring"),
      },
      {
        id: "nav-categories",
        group: "Navigasi",
        label: "Kategori Transaksi",
        hint: "/categories",
        keywords: "kategori label pos",
        icon: Tags,
        run: () => navigateTo("/categories"),
      },
      {
        id: "nav-templates",
        group: "Navigasi",
        label: "Template Tambah Cepat",
        hint: "/settings/templates",
        keywords: "template cepat shortcut preset",
        icon: Zap,
        run: () => navigateTo("/settings/templates"),
      },
      {
        id: "nav-settings",
        group: "Navigasi",
        label: "Profil & Pengaturan",
        hint: "/settings",
        keywords: "pengaturan akun profil keamanan logout",
        icon: Settings,
        run: () => navigateTo("/settings"),
      },
    ];
  }, [closePalette, isDarkTheme, navigateTo, withActiveMonth]);

  const filteredItems = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    const matched = trimmed
      ? staticCommands.filter(
          (item) =>
            item.label.toLowerCase().includes(trimmed) ||
            item.keywords.toLowerCase().includes(trimmed) ||
            (item.hint?.toLowerCase().includes(trimmed) ?? false),
        )
      : staticCommands;

    if (!trimmed) return matched;

    const searchItem: CommandAction = {
      id: "search-transactions",
      group: "Pencarian",
      label: `Cari transaksi "${query.trim()}"`,
      hint: "Buka di Transaksi",
      keywords: trimmed,
      icon: Search,
      run: () => navigateTo(`/transactions?q=${encodeURIComponent(query.trim())}`),
    };

    return [searchItem, ...matched];
  }, [navigateTo, query, staticCommands]);

  const safeIndex = filteredItems.length > 0 ? Math.min(activeIndex, filteredItems.length - 1) : 0;

  if (!open) return null;

  const groupedOrder: Array<CommandAction["group"]> = ["Pencarian", "Aksi cepat", "Navigasi"];

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
      style={{ backgroundColor: "rgba(11, 24, 18, 0.48)", backdropFilter: "blur(4px)" }}
      onClick={closePalette}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: "var(--lk-surface)",
          borderColor: "var(--lk-border-strong)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-3 border-b px-4 py-3"
          style={{ borderColor: "var(--lk-border)" }}
        >
          <Search size={17} className="shrink-0 text-[var(--lk-text-faint)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((prev) =>
                  filteredItems.length > 0 ? (prev + 1) % filteredItems.length : 0,
                );
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((prev) =>
                  filteredItems.length > 0
                    ? (prev - 1 + filteredItems.length) % filteredItems.length
                    : 0,
                );
              } else if (e.key === "Enter") {
                e.preventDefault();
                filteredItems[safeIndex]?.run();
              }
            }}
            placeholder="Ketik perintah, halaman, atau cari transaksi…"
            aria-label="Cari perintah atau transaksi"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[var(--lk-text-faint)]"
            style={{ color: "var(--lk-text)" }}
          />
          <button
            type="button"
            onClick={closePalette}
            aria-label="Tutup Command Palette"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-[var(--lk-text-faint)] hover:bg-[var(--lk-surface-hover)] hover:text-[var(--lk-text)]"
            style={{ borderColor: "var(--lk-border)" }}
          >
            <X size={14} />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-2">
          {groupedOrder.map((group) => {
            const items = filteredItems.filter((item) => item.group === group);
            if (items.length === 0) return null;

            return (
              <div key={group}>
                <p
                  className="px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider"
                  style={{ color: "var(--lk-text-faint)" }}
                >
                  {group}
                </p>
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const globalIdx = filteredItems.findIndex((entry) => entry.id === item.id);
                    const isSelected = globalIdx === safeIndex;
                    const Icon = item.icon;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(globalIdx)}
                        onClick={() => item.run()}
                        className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors"
                        style={{
                          backgroundColor: isSelected ? "var(--lk-primary-dim)" : "transparent",
                          color: isSelected ? "var(--lk-primary)" : "var(--lk-text)",
                        }}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon size={16} className="shrink-0" />
                          <span className="truncate text-sm font-medium">{item.label}</span>
                        </span>
                        {item.hint && (
                          <span
                            className="shrink-0 text-[11px] font-medium"
                            style={{ color: isSelected ? "var(--lk-primary)" : "var(--lk-text-faint)" }}
                          >
                            {item.hint}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div
          className="flex items-center justify-between border-t px-4 py-2 text-[11px]"
          style={{
            borderColor: "var(--lk-border)",
            backgroundColor: "var(--lk-surface-raised)",
            color: "var(--lk-text-faint)",
          }}
        >
          <span className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-[var(--lk-border)] bg-[var(--lk-surface)] px-1.5 py-0.5 font-mono text-[10px]">
                ↑↓
              </kbd>
              pilih
            </span>
            <span className="inline-flex items-center gap-1">
              <CornerDownLeft size={11} />
              buka
            </span>
          </span>
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded border border-[var(--lk-border)] bg-[var(--lk-surface)] px-1.5 py-0.5 font-mono text-[10px]">
              Esc
            </kbd>
            tutup
          </span>
        </div>
      </div>
    </div>
  );
}

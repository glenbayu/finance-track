"use client";

import { Search } from "lucide-react";
import { OPEN_COMMAND_PALETTE_EVENT } from "@/components/layout/command-palette";

export default function CommandPaletteTrigger() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new CustomEvent(OPEN_COMMAND_PALETTE_EVENT))}
      className="hidden xl:inline-flex h-9 items-center gap-2 rounded-full border border-[var(--lk-border)] bg-[var(--lk-bg)] px-3.5 text-xs font-medium text-[var(--lk-text-muted)] transition-colors hover:bg-[var(--lk-surface-hover)] hover:text-[var(--lk-text)]"
      title="Buka Command Palette (Ctrl+K atau /)"
    >
      <Search size={14} />
      <span>Cari atau lompat…</span>
      <kbd
        className="rounded px-1.5 py-0.5 text-[10px] font-mono"
        style={{ backgroundColor: "var(--lk-surface)", border: "1px solid var(--lk-border-strong)" }}
      >
        Ctrl K
      </kbd>
    </button>
  );
}

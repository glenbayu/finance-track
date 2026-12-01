import AppShell from "@/components/layout/app-shell";
import { ReceiptText } from "lucide-react";

export default function TransactionsLoading() {
  return (
    <AppShell
      className="transactions-page journal-transactions"
      activeNav="transactions"
      maxWidth="7xl"
      eyebrow="Aktivitas keuangan"
      heroIcon={<ReceiptText size={19} />}
      title="Daftar transaksi"
      description="Semua pemasukan, pengeluaran, dan transfer pada bulan terpilih"
      headerActionsClassName="hidden md:flex md:items-center md:gap-2.5"
      headerActions={
        <div className="flex items-center gap-2.5">
          <div className="h-10 w-[165px] rounded-lg animate-shimmer" />
          <div className="h-10 w-24 rounded-lg animate-shimmer" />
          <div className="h-10 w-28 rounded-lg animate-shimmer" />
        </div>
      }
      mobileActions={
        <div className="space-y-3 md:hidden">
          <div className="flex items-center gap-2">
            <div className="h-10 flex-1 rounded-lg animate-shimmer" />
            <div className="h-10 w-20 rounded-lg animate-shimmer" />
            <div className="h-10 w-10 rounded-lg animate-shimmer" />
          </div>
          <div
            className="rounded-xl border p-3.5 space-y-3"
            style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)" }}
          >
            <div className="h-10 w-full rounded-lg animate-shimmer" />
            <div className="space-y-2 border-t pt-3" style={{ borderColor: "var(--lk-border)" }}>
              <div className="h-4 w-full rounded animate-shimmer" />
              <div className="h-4 w-full rounded animate-shimmer" />
              <div className="h-4 w-full rounded animate-shimmer" />
            </div>
          </div>
        </div>
      }
    >
      {/* Top 3 KPI cards skeleton (Desktop & Tablet) */}
      <div className="hidden md:grid md:grid-cols-3 gap-3 sm:gap-4 mb-4">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="p-4 rounded-xl border space-y-2.5"
            style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)" }}
          >
            <div className="h-3 w-28 rounded animate-shimmer" />
            <div className="h-6 w-36 rounded animate-shimmer" />
          </div>
        ))}
      </div>

      {/* Unified Filter Toolbar Skeleton (Desktop & Tablet) */}
      <div
        className="hidden md:flex md:flex-col lg:flex-row lg:items-center gap-3 p-4 rounded-xl border mb-4"
        style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)" }}
      >
        <div className="h-10 w-full lg:w-[260px] rounded-lg animate-shimmer shrink-0" />
        <div className="grid flex-1 grid-cols-2 xl:grid-cols-4 gap-2">
          <div className="h-10 rounded-lg animate-shimmer" />
          <div className="h-10 rounded-lg animate-shimmer" />
          <div className="h-10 rounded-lg animate-shimmer" />
          <div className="h-10 rounded-lg animate-shimmer" />
        </div>
      </div>

      {/* List/Table Skeleton */}
      <section
        className="w-full rounded-xl border overflow-hidden"
        style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)" }}
      >
        <div className="px-4 py-2.5 border-b flex items-center justify-between" style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface-raised)" }}>
          <div className="h-3.5 w-32 rounded animate-shimmer" />
          <div className="h-3.5 w-24 rounded animate-shimmer" />
        </div>
        <div className="divide-y" style={{ borderColor: "var(--lk-border)" }}>
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="px-4 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="h-9 w-9 rounded-xl animate-shimmer shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-4 w-32 rounded animate-shimmer" />
                  <div className="h-3 w-48 rounded animate-shimmer" />
                </div>
              </div>
              <div className="h-4 w-24 rounded animate-shimmer shrink-0" />
            </div>
          ))}
        </div>
      </section>
    </AppShell>
  );
}

import AppShell from "@/components/layout/app-shell";
import { Target } from "lucide-react";

export default function BudgetsLoading() {
  return (
    <AppShell
      className="journal-dashboard"
      activeNav="budgets"
      maxWidth="7xl"
      eyebrow="Rencana pengeluaran"
      heroIcon={<Target size={19} />}
      title="Anggaran"
      description="Atur limit pengeluaran per kategori agar arus kas tetap sehat"
      headerActions={<div className="h-10 w-[170px] animate-shimmer rounded-lg" />}
      mobileActions={<div className="h-10 w-full animate-shimmer rounded-lg" />}
    >
      <div className="space-y-5">
        <div
          className="overflow-hidden rounded-xl border"
          style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }}
        >
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x" style={{ borderColor: "var(--lk-border)" }}>
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="p-4 sm:p-5 space-y-2">
                <div className="h-3 w-24 rounded animate-shimmer" />
                <div className="h-7 w-32 rounded animate-shimmer" />
              </div>
            ))}
          </div>
          <div className="border-t px-4 py-3.5 sm:px-5 space-y-2" style={{ borderColor: "var(--lk-border)" }}>
            <div className="h-3 w-48 rounded animate-shimmer" />
            <div className="h-2 w-full rounded-full animate-shimmer" />
          </div>
        </div>

        <div
          className="overflow-hidden rounded-xl border divide-y"
          style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }}
        >
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="h-9 w-9 rounded-xl animate-shimmer shrink-0" />
                <div className="space-y-2 flex-1 max-w-md">
                  <div className="h-4 w-32 rounded animate-shimmer" />
                  <div className="h-2 w-full rounded-full animate-shimmer" />
                </div>
              </div>
              <div className="h-5 w-14 rounded animate-shimmer shrink-0" />
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

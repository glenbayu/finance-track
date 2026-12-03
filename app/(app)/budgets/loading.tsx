import AppShell from "@/components/layout/app-shell";
import PageHeaderIcon from "@/components/ui/page-header-icon";

export default function BudgetsLoading() {
  return (
    <AppShell
      className="journal-dashboard"
      activeNav="budgets"
      maxWidth="6xl"
      eyebrow="Rencana pengeluaran"
      heroIcon={<PageHeaderIcon variant="budgets" />}
      title="Anggaran"
      description="Atur limit pengeluaran per kategori agar arus kas tetap sehat"
      headerActions={<div className="h-9 w-[170px] animate-shimmer rounded-xl" />}
      mobileActions={<div className="h-10 w-full animate-shimmer rounded-xl" />}
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="h-44 rounded-2xl animate-shimmer lg:col-span-7" />
          <div className="h-44 rounded-2xl animate-shimmer lg:col-span-5" />
        </div>

        <div
          className="overflow-hidden rounded-2xl border divide-y"
          style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }}
        >
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="h-9 w-9 rounded-xl animate-shimmer shrink-0" />
                <div className="space-y-2 flex-1 max-w-md">
                  <div className="h-4 w-32 rounded-lg animate-shimmer" />
                  <div className="h-2 w-full rounded-full animate-shimmer" />
                </div>
              </div>
              <div className="h-5 w-14 rounded-lg animate-shimmer shrink-0" />
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

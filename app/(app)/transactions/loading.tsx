import AppShell from "@/components/layout/app-shell";
import PageHeaderIcon from "@/components/ui/page-header-icon";

export default function TransactionsLoading() {
  return (
    <AppShell
      className="transactions-page journal-transactions"
      activeNav="transactions"
      maxWidth="6xl"
      eyebrow="Aktivitas keuangan"
      heroIcon={<PageHeaderIcon variant="transactions" />}
      title="Daftar transaksi"
      description="Pemasukan, pengeluaran, dan transfer pada bulan terpilih"
      headerActionsClassName="hidden md:flex md:items-center md:gap-2.5"
      headerActions={
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-[165px] rounded-xl animate-shimmer" />
          <div className="h-9 w-24 rounded-xl animate-shimmer" />
          <div className="h-9 w-28 rounded-xl animate-shimmer" />
        </div>
      }
      mobileActions={
        <div className="space-y-3 md:hidden">
          <div className="flex items-center gap-2">
            <div className="h-10 flex-1 rounded-xl animate-shimmer" />
            <div className="h-10 w-20 rounded-xl animate-shimmer" />
            <div className="h-10 w-10 rounded-xl animate-shimmer" />
          </div>
          <div className="h-32 w-full rounded-2xl animate-shimmer" />
        </div>
      }
    >
      <div className="hidden md:grid md:grid-cols-3 gap-4 mb-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-2xl animate-shimmer" />
        ))}
      </div>

      <div className="hidden md:block h-16 rounded-2xl animate-shimmer mb-4" />

      <section
        className="w-full rounded-2xl border overflow-hidden"
        style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)" }}
      >
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface-raised)" }}>
          <div className="h-3.5 w-32 rounded-lg animate-shimmer" />
          <div className="h-3.5 w-24 rounded-lg animate-shimmer" />
        </div>
        <div className="divide-y" style={{ borderColor: "var(--lk-border)" }}>
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="px-4 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="h-9 w-9 rounded-xl animate-shimmer shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-4 w-32 rounded-lg animate-shimmer" />
                  <div className="h-3 w-48 rounded-lg animate-shimmer" />
                </div>
              </div>
              <div className="h-4 w-24 rounded-lg animate-shimmer shrink-0" />
            </div>
          ))}
        </div>
      </section>
    </AppShell>
  );
}

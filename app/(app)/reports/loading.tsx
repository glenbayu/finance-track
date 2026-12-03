import AppShell from "@/components/layout/app-shell";
import PageHeaderIcon from "@/components/ui/page-header-icon";

export default function ReportsLoading() {
  return (
    <AppShell
      className="journal-dashboard"
      activeNav="reports"
      maxWidth="6xl"
      eyebrow="Insight keuangan"
      heroIcon={<PageHeaderIcon variant="reports" />}
      title="Laporan dan analisis"
      description="Lihat rekap bulanan, tren pengeluaran, dan estimasi bulan berikutnya berdasarkan data transaksi kamu."
      headerActionsClassName="lg:flex-nowrap"
      headerActions={<div className="h-9 w-[170px] rounded-xl animate-shimmer" />}
      mobileActions={<div className="h-10 w-full rounded-xl animate-shimmer" />}
    >
      <section className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 rounded-2xl animate-shimmer" />
        ))}
      </section>

      <section className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="h-72 rounded-2xl animate-shimmer lg:col-span-7" />
        <div className="h-72 rounded-2xl animate-shimmer lg:col-span-5" />
      </section>

      <section className="mt-6 h-56 rounded-2xl animate-shimmer" />
    </AppShell>
  );
}

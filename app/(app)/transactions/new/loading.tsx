import AppShell from "@/components/layout/app-shell";
import PageHeaderIcon from "@/components/ui/page-header-icon";

export default function Loading() {
  return (
    <AppShell
      className="journal-entry"
      activeNav="add"
      maxWidth="6xl"
      eyebrow="Catat transaksi"
      heroIcon={<PageHeaderIcon variant="add" />}
      title="Tambah transaksi"
      description="Catat pemasukan, pengeluaran, atau transfer antar dompet dengan cepat."
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="h-12 rounded-2xl animate-shimmer" />
          <div className="h-44 rounded-2xl animate-shimmer" />
          <div className="h-64 rounded-2xl animate-shimmer" />
          <div className="h-12 rounded-xl animate-shimmer" />
        </div>
        <div className="hidden lg:col-span-5 lg:flex lg:flex-col lg:gap-4">
          <div className="h-64 rounded-2xl animate-shimmer" />
          <div className="h-48 rounded-2xl animate-shimmer" />
        </div>
      </div>
    </AppShell>
  );
}

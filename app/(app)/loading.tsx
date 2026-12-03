import AppShell from "@/components/layout/app-shell";

export default function AppLoading() {
  return (
    <AppShell
      title="Memuat ringkasan…"
      description="Menyiapkan data keuangan terbaru."
      activeNav={null}
      maxWidth="6xl"
    >
      <div role="status" aria-live="polite" aria-busy="true" className="space-y-5">
        <span className="sr-only">Memuat halaman, mohon tunggu.</span>
        <div aria-hidden="true" className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="h-52 rounded-2xl animate-shimmer lg:col-span-5" />
          <div className="h-52 rounded-2xl animate-shimmer lg:col-span-4" />
          <div className="h-52 rounded-2xl animate-shimmer lg:col-span-3" />
        </div>
        <div aria-hidden="true" className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="h-64 rounded-2xl animate-shimmer lg:col-span-7" />
          <div className="h-64 rounded-2xl animate-shimmer lg:col-span-5" />
        </div>
      </div>
    </AppShell>
  );
}

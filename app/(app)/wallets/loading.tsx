export default function WalletsLoading() {
  return (
    <div className="max-w-[1600px] mx-auto w-full p-3 sm:p-5 space-y-5 animate-pulse">
      <div className="h-20 rounded-2xl border" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }} />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4 space-y-4">
          <div className="h-56 rounded-2xl border" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }} />
          <div className="h-16 rounded-2xl border" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }} />
        </div>
        <div className="lg:col-span-8 space-y-4">
          <div className="h-24 rounded-2xl border" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }} />
          <div className="h-24 rounded-2xl border" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }} />
          <div className="h-24 rounded-2xl border" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }} />
        </div>
      </div>
    </div>
  );
}

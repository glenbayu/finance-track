export default function SettingsLoading() {
  return (
    <div className="max-w-5xl mx-auto w-full p-3 sm:p-5 space-y-5 animate-pulse">
      <div className="h-20 rounded-2xl border" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }} />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 space-y-4">
          <div className="h-36 rounded-2xl border" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }} />
          <div className="h-44 rounded-2xl border" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }} />
        </div>
        <div className="lg:col-span-7 space-y-4">
          <div className="h-24 rounded-2xl border" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }} />
          <div className="h-44 rounded-2xl border" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }} />
          <div className="h-28 rounded-2xl border" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }} />
        </div>
      </div>
    </div>
  );
}

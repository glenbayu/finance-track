export default function RecurringLoading() {
  return (
    <div className="max-w-[1600px] mx-auto w-full p-3 sm:p-5 space-y-5 animate-pulse">
      <div className="h-20 rounded-2xl border" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }} />
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div className="h-28 rounded-2xl border" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }} />
        <div className="h-28 rounded-2xl border" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }} />
        <div className="h-28 rounded-2xl border" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }} />
      </div>
      <div className="h-72 rounded-2xl border" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }} />
    </div>
  );
}

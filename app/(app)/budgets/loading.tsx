export default function BudgetsLoading() {
  return (
    <div className="max-w-[1600px] mx-auto w-full p-3 sm:p-5 space-y-5 animate-pulse">
      <div className="h-20 rounded-2xl border" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="h-24 rounded-2xl border" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }} />
        <div className="h-24 rounded-2xl border" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }} />
        <div className="h-24 rounded-2xl border" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }} />
        <div className="h-24 rounded-2xl border" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }} />
      </div>
      <div className="h-80 rounded-2xl border" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }} />
    </div>
  );
}

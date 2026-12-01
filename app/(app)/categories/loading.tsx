export default function CategoriesLoading() {
  return (
    <div className="max-w-[1600px] mx-auto w-full p-3 sm:p-5 space-y-5 animate-shimmer">
      <div className="h-20 rounded-xl border" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }} />
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {Array.from({ length: 9 }).map((_, idx) => (
          <div
            key={idx}
            className="h-18 rounded-xl border"
            style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }}
          />
        ))}
      </div>
    </div>
  );
}

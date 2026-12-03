export default function CategoriesLoading() {
  return (
    <div className="max-w-[1440px] mx-auto w-full p-4 md:p-6 space-y-5">
      <div className="h-16 rounded-2xl animate-shimmer" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="h-28 rounded-2xl animate-shimmer" />
        <div className="h-28 rounded-2xl animate-shimmer" />
        <div className="h-28 rounded-2xl animate-shimmer" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {Array.from({ length: 9 }).map((_, idx) => (
          <div key={idx} className="h-20 rounded-2xl animate-shimmer" />
        ))}
      </div>
    </div>
  );
}

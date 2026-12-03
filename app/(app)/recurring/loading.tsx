export default function RecurringLoading() {
  return (
    <div className="max-w-[1440px] mx-auto w-full p-4 md:p-6 space-y-5">
      <div className="h-16 rounded-2xl animate-shimmer" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="h-32 rounded-2xl animate-shimmer lg:col-span-5" />
        <div className="h-32 rounded-2xl animate-shimmer lg:col-span-4" />
        <div className="h-32 rounded-2xl animate-shimmer lg:col-span-3" />
      </div>
      <div className="h-72 rounded-2xl animate-shimmer" />
    </div>
  );
}

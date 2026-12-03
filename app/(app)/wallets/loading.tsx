export default function WalletsLoading() {
  return (
    <div className="max-w-[1440px] mx-auto w-full p-4 md:p-6 space-y-5">
      <div className="h-16 rounded-2xl animate-shimmer" />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4 space-y-4">
          <div className="h-56 rounded-2xl animate-shimmer" />
          <div className="h-16 rounded-2xl animate-shimmer" />
        </div>
        <div className="lg:col-span-8 space-y-4">
          <div className="h-24 rounded-2xl animate-shimmer" />
          <div className="h-24 rounded-2xl animate-shimmer" />
          <div className="h-24 rounded-2xl animate-shimmer" />
        </div>
      </div>
    </div>
  );
}

export default function SettingsLoading() {
  return (
    <div className="max-w-[1440px] mx-auto w-full p-4 md:p-6 space-y-5">
      <div className="h-16 rounded-2xl animate-shimmer" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 space-y-4">
          <div className="h-36 rounded-2xl animate-shimmer" />
          <div className="h-44 rounded-2xl animate-shimmer" />
        </div>
        <div className="lg:col-span-7 space-y-4">
          <div className="h-28 rounded-2xl animate-shimmer" />
          <div className="h-44 rounded-2xl animate-shimmer" />
          <div className="h-28 rounded-2xl animate-shimmer" />
        </div>
      </div>
    </div>
  );
}

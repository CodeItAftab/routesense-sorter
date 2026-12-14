export function DashboardSkeleton() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="h-36 rounded-2xl bg-white border border-slate-200 p-5">
        <div className="h-4 w-48 bg-slate-200 rounded mb-4" />
        <div className="h-16 w-full bg-slate-100 rounded-xl" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
            <div className="h-3 w-20 bg-slate-200 rounded" />
            <div className="h-7 w-16 bg-slate-200 rounded" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 h-72 rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <div className="h-4 w-36 bg-slate-200 rounded" />
          <div className="h-48 w-full bg-slate-100 rounded-xl" />
        </div>
        <div className="lg:col-span-7 h-72 rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <div className="h-4 w-32 bg-slate-200 rounded" />
          {[0, 1, 2, 3].map((r) => (
            <div key={r} className="h-10 w-full bg-slate-100 rounded-lg" />
          ))}
        </div>
      </div>
    </div>
  );
}

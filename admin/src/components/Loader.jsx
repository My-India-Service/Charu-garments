export function Spinner({ className = "h-5 w-5 border-gray-200 border-t-slate-900" }) {
  return (
    <span
      className={`inline-block shrink-0 rounded-full border-2 animate-spin ${className}`}
      aria-hidden
    />
  );
}

export function PageLoader({ label = "Loading" }) {
  return (
    <div
      className="flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-2xl border border-gray-100 bg-white py-16 shadow-sm"
      role="status"
    >
      <Spinner className="h-7 w-7 border-gray-200 border-t-slate-900" />
      <p className="text-sm text-gray-400">{label}</p>
    </div>
  );
}

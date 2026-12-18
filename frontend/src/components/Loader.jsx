export function Spinner({ className = "h-5 w-5 border-[#E6DFD6] border-t-[#1C1917]" }) {
  return (
    <span
      className={`inline-block shrink-0 rounded-full border-2 animate-spin ${className}`}
      aria-hidden
    />
  );
}

export function PageLoader({ label = "Loading" }) {
  return (
    <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 py-16" role="status">
      <Spinner className="h-7 w-7 border-[#E6DFD6] border-t-[#7A3030]" />
      <p className="text-sm text-[#8A8178]">{label}</p>
    </div>
  );
}

export function ProductSkeletons({ count = 8 }) {
  return (
    <div className="grid grid-cols-2 gap-3 gap-y-6 sm:gap-4 sm:gap-y-8 md:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="animate-pulse">
          <div className="aspect-[3/4] rounded-2xl bg-[#EBE6DF]" />
          <div className="mt-3 h-3 w-3/4 rounded bg-[#EBE6DF]" />
          <div className="mt-2 h-3 w-1/2 rounded bg-[#EBE6DF]" />
        </div>
      ))}
    </div>
  );
}

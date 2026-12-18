export default function Loading() {
  return (
    <div className="grid gap-4 rounded-xl border bg-background p-6">
      <div className="h-6 w-40 animate-pulse rounded bg-muted" />
      <div className="h-4 w-24 animate-pulse rounded bg-muted" />
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="h-9 animate-pulse rounded bg-muted" />
      ))}
    </div>
  );
}

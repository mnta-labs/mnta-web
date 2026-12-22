export default function AdminDashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-3 w-24 rounded-[2px] bg-[var(--border)]" />
        <div className="h-7 w-64 rounded-[2px] bg-[var(--border)]" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-24 rounded-[2px] border border-[var(--border)] bg-[var(--surface)]"
          />
        ))}
      </div>
      <div className="h-64 rounded-[2px] border border-[var(--border)] bg-[var(--surface)]" />
    </div>
  );
}

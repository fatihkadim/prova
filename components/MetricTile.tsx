export function MetricTile({ value, label, tone = "petrol", big = false, testId }: {
  value: string; label: string; tone?: "petrol" | "coral" | "muted"; big?: boolean; testId?: string;
}) {
  const color = tone === "coral" ? "text-coral" : tone === "muted" ? "text-muted" : "text-petrol";
  return (
    <div className="card p-5" data-testid={testId}>
      <p className={`${big ? "text-5xl" : "text-3xl"} font-extrabold tracking-tight ${color}`}>{value}</p>
      <p className="mt-2 text-sm text-muted">{label}</p>
    </div>
  );
}

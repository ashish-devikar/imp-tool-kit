export function ProgressBar({
  value,
  label,
  sublabel,
}: {
  value: number;
  label?: string;
  sublabel?: string;
}) {
  const pct = Math.min(100, Math.max(0, Math.round(value)));
  return (
    <div className="w-full space-y-1.5">
      {(label || sublabel) && (
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium truncate" style={{ color: 'var(--text)' }}>
            {label}
          </span>
          <span className="font-mono shrink-0 ml-2" style={{ color: 'var(--text-muted)' }}>
            {sublabel ?? `${pct}%`}
          </span>
        </div>
      )}
      <div className="h-2 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--surface-3)' }}>
        <div
          className="h-full rounded-full transition-all duration-200"
          style={{
            width: `${pct}%`,
            background: 'linear-gradient(90deg, #6366f1, #8b5cf6, #06b6d4)',
          }}
        />
      </div>
    </div>
  );
}

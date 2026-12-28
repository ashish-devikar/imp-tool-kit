import { useEffect, useState } from 'react';
import { Copy } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { formatRelativeTime } from '@/lib/dev/units';
import { copyToClipboard } from '@/lib/format';

export function TimestampWorkspace() {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [epochInput, setEpochInput] = useState(() => String(Math.floor(Date.now() / 1000)));
  const [dateInput, setDateInput] = useState(() => new Date().toISOString().slice(0, 16));
  const toast = useToast();

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const parsedMs = (() => {
    const num = Number(epochInput.trim());
    if (!Number.isFinite(num) || epochInput.trim() === '') return null;
    // Detect seconds vs ms
    return Math.abs(num) >= 1e12 ? num : num * 1000;
  })();

  const d = parsedMs !== null ? new Date(parsedMs) : null;
  const valid = Boolean(d && !Number.isNaN(d.getTime()));

  const applyDatePicker = (val: string) => {
    setDateInput(val);
    const parsed = new Date(val);
    if (!Number.isNaN(parsed.getTime())) {
      setEpochInput(String(Math.floor(parsed.getTime() / 1000)));
    }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="panel-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Current Unix Timestamp</p>
          <p className="text-2xl font-bold font-mono text-indigo-400">{Math.floor(nowMs / 1000)}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setEpochInput(String(Math.floor(nowMs / 1000)))} className="btn-secondary text-xs">Use Now (sec)</button>
          <button onClick={() => setEpochInput(String(nowMs))} className="btn-secondary text-xs">Use Now (ms)</button>
          <button onClick={async () => { if (await copyToClipboard(String(Math.floor(nowMs / 1000)))) toast.success('Copied current timestamp.'); }} className="btn-primary text-xs"><Copy className="h-3.5 w-3.5" /> Copy</button>
        </div>
      </div>

      <div className="panel-card p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <label className="space-y-1">
          <span className="font-semibold" style={{ color: 'var(--text-soft)' }}>Unix Epoch (seconds or ms)</span>
          <input value={epochInput} onChange={(e) => setEpochInput(e.target.value)} className="input-field font-mono text-sm" />
        </label>
        <label className="space-y-1">
          <span className="font-semibold" style={{ color: 'var(--text-soft)' }}>Calendar Date (Local)</span>
          <input type="datetime-local" value={dateInput} onChange={(e) => applyDatePicker(e.target.value)} className="input-field font-mono text-sm" />
        </label>
      </div>

      {valid && d && (
        <div className="panel-card p-5 space-y-2 text-xs">
          {[
            ['ISO 8601 (UTC)', d.toISOString()],
            ['UTC String', d.toUTCString()],
            ['Local Time', d.toString()],
            ['Relative', formatRelativeTime(d.getTime(), nowMs)],
            ['Seconds', String(Math.floor(d.getTime() / 1000))],
            ['Milliseconds', String(d.getTime())],
          ].map(([k, v]) => (
            <button
              key={k}
              onClick={async () => { if (await copyToClipboard(v)) toast.success(`Copied ${k}.`); }}
              className="w-full flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 hover:border-indigo-500/40 cursor-pointer"
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
            >
              <span className="font-semibold" style={{ color: 'var(--text-soft)' }}>{k}</span>
              <span className="font-mono break-all flex items-center gap-1.5">{v} <Copy className="h-3 w-3 opacity-50" /></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

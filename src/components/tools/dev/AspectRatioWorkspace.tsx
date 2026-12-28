import { useState } from 'react';
import { simplifyAspectRatio } from '@/lib/dev/units';

const PRESETS = [
  { label: '16:9 HD', w: 1920, h: 1080 },
  { label: '9:16 Reels', w: 1080, h: 1920 },
  { label: '4:3 Classic', w: 1600, h: 1200 },
  { label: '1:1 Square', w: 1080, h: 1080 },
  { label: '21:9 Cinema', w: 2560, h: 1080 },
  { label: '3:2 Photo', w: 1500, h: 1000 },
];

export function AspectRatioWorkspace() {
  const [w, setW] = useState(1920);
  const [h, setH] = useState(1080);
  const [lock, setLock] = useState(true);
  const ratio = simplifyAspectRatio(w, h);
  const baseRatio = w > 0 && h > 0 ? w / h : 16 / 9;

  const setWidth = (nw: number) => {
    setW(nw);
    if (lock && nw > 0 && baseRatio > 0) setH(Math.max(1, Math.round(nw / baseRatio)));
  };

  const setHeight = (nh: number) => {
    setH(nh);
    if (lock && nh > 0 && baseRatio > 0) setW(Math.max(1, Math.round(nh * baseRatio)));
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            onClick={() => { setW(p.w); setH(p.h); }}
            className="btn-secondary !py-1.5 text-xs"
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="panel-card p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end text-xs">
          <label className="space-y-1">
            <span>Width (px)</span>
            <input type="number" min={1} value={w} onChange={(e) => setWidth(Number(e.target.value))} className="input-field font-mono text-base" />
          </label>
          <label className="space-y-1">
            <span>Height (px)</span>
            <input type="number" min={1} value={h} onChange={(e) => setHeight(Number(e.target.value))} className="input-field font-mono text-base" />
          </label>
          <label className="flex items-center gap-2 pb-2.5 cursor-pointer">
            <input type="checkbox" checked={lock} onChange={(e) => setLock(e.target.checked)} />
            Lock ratio while typing
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-center">
          <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
            <p className="text-[10px] uppercase font-semibold" style={{ color: 'var(--text-soft)' }}>Simplified Ratio</p>
            <p className="text-xl font-bold font-mono text-indigo-400 mt-1">{ratio.rw}:{ratio.rh}</p>
          </div>
          <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
            <p className="text-[10px] uppercase font-semibold" style={{ color: 'var(--text-soft)' }}>Decimal</p>
            <p className="text-xl font-bold font-mono mt-1">{ratio.decimal}</p>
          </div>
          <div className="rounded-xl border p-3 col-span-2 sm:col-span-1" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>
            <p className="text-[10px] uppercase font-semibold" style={{ color: 'var(--text-soft)' }}>Total Pixels</p>
            <p className="text-xl font-bold font-mono mt-1">{((w * h) / 1e6).toFixed(2)} MP</p>
          </div>
        </div>
      </div>

      <div className="panel-card p-8 flex items-center justify-center min-h-[240px]">
        <div
          className="rounded-xl border-2 border-indigo-500 bg-indigo-500/15 flex items-center justify-center font-mono text-xs text-indigo-400 font-semibold"
          style={{
            width: baseRatio >= 1 ? '260px' : `${Math.max(40, Math.round(180 * baseRatio))}px`,
            height: baseRatio >= 1 ? `${Math.max(40, Math.round(260 / baseRatio))}px` : '180px',
          }}
        >
          {ratio.rw}:{ratio.rh}
        </div>
      </div>
    </div>
  );
}

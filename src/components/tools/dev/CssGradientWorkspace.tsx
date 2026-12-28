import { useState } from 'react';
import { Copy, Download, Plus, Trash2 } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { copyToClipboard, triggerDownload } from '@/lib/format';

interface Stop { id: string; color: string; pos: number }

const PRESETS = [
  { name: 'Indigo Dusk', stops: [{ color: '#6366f1', pos: 0 }, { color: '#8b5cf6', pos: 50 }, { color: '#06b6d4', pos: 100 }] },
  { name: 'Sunset Flame', stops: [{ color: '#f97316', pos: 0 }, { color: '#ec4899', pos: 100 }] },
  { name: 'Aurora Mint', stops: [{ color: '#10b981', pos: 0 }, { color: '#0ea5e9', pos: 100 }] },
  { name: 'Midnight', stops: [{ color: '#0f172a', pos: 0 }, { color: '#312e81', pos: 100 }] },
];

export function CssGradientWorkspace() {
  const [type, setType] = useState<'linear' | 'radial' | 'conic'>('linear');
  const [angle, setAngle] = useState(135);
  const [stops, setStops] = useState<Stop[]>([
    { id: '1', color: '#6366f1', pos: 0 },
    { id: '2', color: '#8b5cf6', pos: 50 },
    { id: '3', color: '#06b6d4', pos: 100 },
  ]);
  const toast = useToast();

  const stopStr = [...stops].sort((a, b) => a.pos - b.pos).map((s) => `${s.color} ${s.pos}%`).join(', ');
  const cssValue =
    type === 'linear' ? `linear-gradient(${angle}deg, ${stopStr})` :
    type === 'radial' ? `radial-gradient(circle, ${stopStr})` :
    `conic-gradient(from ${angle}deg, ${stopStr})`;
  const cssRule = `background: ${cssValue};`;

  const exportPng = () => {
    const c = document.createElement('canvas');
    c.width = 1920;
    c.height = 1080;
    const ctx = c.getContext('2d')!;
    const rad = ((angle - 90) * Math.PI) / 180;
    const x1 = 960 - Math.cos(rad) * 1000;
    const y1 = 540 - Math.sin(rad) * 1000;
    const x2 = 960 + Math.cos(rad) * 1000;
    const y2 = 540 + Math.sin(rad) * 1000;
    const grad =
      type === 'radial'
        ? ctx.createRadialGradient(960, 540, 20, 960, 540, 1000)
        : ctx.createLinearGradient(x1, y1, x2, y2);
    for (const s of [...stops].sort((a, b) => a.pos - b.pos)) {
      grad.addColorStop(Math.min(1, Math.max(0, s.pos / 100)), s.color);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1920, 1080);
    c.toBlob((b) => b && triggerDownload(b, 'gradient-1920x1080.png'), 'image/png');
    toast.success('Exported 1920×1080 gradient PNG.');
  };

  return (
    <div className="space-y-5">
      <div className="h-56 rounded-2xl border shadow-inner" style={{ background: cssValue, borderColor: 'var(--border)' }} />

      <div className="panel-card p-5 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5">
            {(['linear', 'radial', 'conic'] as const).map((t) => (
              <button key={t} onClick={() => setType(t)} className={`rounded-lg px-3 py-1.5 capitalize border cursor-pointer ${type === t ? 'bg-indigo-600 text-white border-indigo-600' : ''}`} style={type === t ? undefined : { borderColor: 'var(--border)' }}>{t}</button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button key={p.name} onClick={() => setStops(p.stops.map((s, i) => ({ ...s, id: `${Date.now()}_${i}` })))} className="rounded-full border px-2.5 py-1 hover:border-indigo-500/40 cursor-pointer" style={{ borderColor: 'var(--border)' }}>{p.name}</button>
            ))}
          </div>
        </div>

        {type !== 'radial' && (
          <label className="block max-w-sm space-y-1">
            <span>Angle: <strong className="font-mono">{angle}°</strong></span>
            <input type="range" min={0} max={360} value={angle} onChange={(e) => setAngle(Number(e.target.value))} className="w-full range-slider" />
          </label>
        )}

        <div className="space-y-2">
          {stops.map((s) => (
            <div key={s.id} className="flex items-center gap-3">
              <input type="color" value={s.color} onChange={(e) => setStops((p) => p.map((x) => (x.id === s.id ? { ...x, color: e.target.value } : x)))} className="h-8 w-10 rounded border cursor-pointer" />
              <input value={s.color} onChange={(e) => setStops((p) => p.map((x) => (x.id === s.id ? { ...x, color: e.target.value } : x)))} className="input-field !w-28 font-mono" />
              <input type="range" min={0} max={100} value={s.pos} onChange={(e) => setStops((p) => p.map((x) => (x.id === s.id ? { ...x, pos: Number(e.target.value) } : x)))} className="flex-1 range-slider" />
              <span className="font-mono w-10 text-right">{s.pos}%</span>
              {stops.length > 2 && (
                <button onClick={() => setStops((p) => p.filter((x) => x.id !== s.id))} className="text-red-500 p-1 cursor-pointer"><Trash2 className="h-3.5 w-3.5" /></button>
              )}
            </div>
          ))}
          <button onClick={() => setStops((p) => [...p, { id: String(Date.now()), color: '#ec4899', pos: 50 }])} className="btn-secondary !py-1.5 text-xs"><Plus className="h-3.5 w-3.5" /> Add Color Stop</button>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
          <code className="flex-1 rounded-lg border px-3 py-2 font-mono text-[11px] break-all" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>{cssRule}</code>
          <button onClick={async () => { if (await copyToClipboard(cssRule)) toast.success('Copied CSS.'); }} className="btn-primary !py-2 text-xs"><Copy className="h-3.5 w-3.5" /> Copy CSS</button>
          <button onClick={exportPng} className="btn-secondary !py-2 text-xs"><Download className="h-3.5 w-3.5" /> Export PNG</button>
        </div>
      </div>
    </div>
  );
}

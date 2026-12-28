import { useState } from 'react';
import { Copy, Plus, Trash2 } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { hexToRgb } from '@/lib/image/colorExtract';
import { copyToClipboard } from '@/lib/format';

interface ShadowLayer {
  id: string;
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: string;
  opacity: number;
  inset: boolean;
}

export function CssShadowWorkspace() {
  const [layers, setLayers] = useState<ShadowLayer[]>([
    { id: '1', x: 0, y: 18, blur: 40, spread: -10, color: '#4f46e5', opacity: 0.35, inset: false },
  ]);
  const toast = useToast();

  const shadowValue = layers
    .map((l) => {
      const rgb = hexToRgb(l.color) ?? { r: 0, g: 0, b: 0 };
      return `${l.inset ? 'inset ' : ''}${l.x}px ${l.y}px ${l.blur}px ${l.spread}px rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${l.opacity.toFixed(2)})`;
    })
    .join(', ');
  const cssRule = `box-shadow: ${shadowValue};`;

  const update = (id: string, patch: Partial<ShadowLayer>) => {
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className="panel-card p-10 flex items-center justify-center min-h-[300px]" style={{ backgroundColor: 'var(--surface-2)' }}>
        <div
          className="h-40 w-56 rounded-2xl border flex items-center justify-center font-semibold text-sm"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', boxShadow: shadowValue }}
        >
          Preview Card
        </div>
      </div>

      <div className="panel-card p-5 space-y-4 text-xs">
        <div className="space-y-4 max-h-96 overflow-y-auto pr-1">
          {layers.map((l, idx) => (
            <div key={l.id} className="rounded-xl border p-3.5 space-y-2.5" style={{ borderColor: 'var(--border)' }}>
              <div className="flex items-center justify-between">
                <span className="font-semibold">Layer {idx + 1}</span>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1 cursor-pointer"><input type="checkbox" checked={l.inset} onChange={(e) => update(l.id, { inset: e.target.checked })} />Inset</label>
                  <input type="color" value={l.color} onChange={(e) => update(l.id, { color: e.target.value })} className="h-6 w-8 rounded border cursor-pointer" />
                  {layers.length > 1 && <button onClick={() => setLayers((p) => p.filter((x) => x.id !== l.id))} className="text-red-500 cursor-pointer"><Trash2 className="h-3.5 w-3.5" /></button>}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label>X: {l.x}px<input type="range" min={-80} max={80} value={l.x} onChange={(e) => update(l.id, { x: Number(e.target.value) })} className="w-full range-slider" /></label>
                <label>Y: {l.y}px<input type="range" min={-80} max={80} value={l.y} onChange={(e) => update(l.id, { y: Number(e.target.value) })} className="w-full range-slider" /></label>
                <label>Blur: {l.blur}px<input type="range" min={0} max={120} value={l.blur} onChange={(e) => update(l.id, { blur: Number(e.target.value) })} className="w-full range-slider" /></label>
                <label>Spread: {l.spread}px<input type="range" min={-50} max={60} value={l.spread} onChange={(e) => update(l.id, { spread: Number(e.target.value) })} className="w-full range-slider" /></label>
                <label className="col-span-2">Opacity: {Math.round(l.opacity * 100)}%<input type="range" min={0} max={100} value={Math.round(l.opacity * 100)} onChange={(e) => update(l.id, { opacity: Number(e.target.value) / 100 })} className="w-full range-slider" /></label>
              </div>
            </div>
          ))}
        </div>

        <button onClick={() => setLayers((p) => [...p, { id: String(Date.now()), x: 0, y: 6, blur: 16, spread: 0, color: '#000000', opacity: 0.18, inset: false }])} className="btn-secondary !py-1.5 text-xs"><Plus className="h-3.5 w-3.5" /> Add Shadow Layer</button>

        <div className="flex items-center gap-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
          <code className="flex-1 rounded-lg border px-3 py-2 font-mono text-[11px] break-all" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>{cssRule}</code>
          <button onClick={async () => { if (await copyToClipboard(cssRule)) toast.success('Copied CSS.'); }} className="btn-primary !py-2 text-xs"><Copy className="h-3.5 w-3.5" /> Copy</button>
        </div>
      </div>
    </div>
  );
}

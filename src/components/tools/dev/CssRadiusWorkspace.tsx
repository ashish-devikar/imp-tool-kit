import { useState } from 'react';
import { Copy } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { copyToClipboard } from '@/lib/format';

export function CssRadiusWorkspace() {
  const [mode, setMode] = useState<'corners' | 'blob'>('corners');
  const [tl, setTl] = useState(24);
  const [tr, setTr] = useState(24);
  const [br, setBr] = useState(24);
  const [bl, setBl] = useState(24);
  const [blob, setBlob] = useState([30, 70, 70, 30, 30, 30, 70, 70]);
  const toast = useToast();

  const radiusVal =
    mode === 'corners'
      ? `${tl}px ${tr}px ${br}px ${bl}px`
      : `${blob[0]}% ${blob[1]}% ${blob[2]}% ${blob[3]}% / ${blob[4]}% ${blob[5]}% ${blob[6]}% ${blob[7]}%`;
  const cssRule = `border-radius: ${radiusVal};`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className="panel-card p-10 flex items-center justify-center min-h-[300px]" style={{ backgroundColor: 'var(--surface-2)' }}>
        <div
          className="h-48 w-48 bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-400 shadow-xl transition-all duration-150"
          style={{ borderRadius: radiusVal }}
        />
      </div>

      <div className="panel-card p-5 space-y-4 text-xs">
        <div className="flex gap-2">
          <button onClick={() => setMode('corners')} className={mode === 'corners' ? 'btn-primary !py-1.5 text-xs' : 'btn-secondary !py-1.5 text-xs'}>4-Corner (px)</button>
          <button onClick={() => setMode('blob')} className={mode === 'blob' ? 'btn-primary !py-1.5 text-xs' : 'btn-secondary !py-1.5 text-xs'}>Blob 8-Value (%)</button>
        </div>

        {mode === 'corners' ? (
          <div className="grid grid-cols-2 gap-3">
            <label>Top Left: {tl}px<input type="range" min={0} max={140} value={tl} onChange={(e) => setTl(Number(e.target.value))} className="w-full range-slider" /></label>
            <label>Top Right: {tr}px<input type="range" min={0} max={140} value={tr} onChange={(e) => setTr(Number(e.target.value))} className="w-full range-slider" /></label>
            <label>Bottom Right: {br}px<input type="range" min={0} max={140} value={br} onChange={(e) => setBr(Number(e.target.value))} className="w-full range-slider" /></label>
            <label>Bottom Left: {bl}px<input type="range" min={0} max={140} value={bl} onChange={(e) => setBl(Number(e.target.value))} className="w-full range-slider" /></label>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {blob.map((v, i) => (
              <label key={i}>Axis {i + 1}: {v}%<input type="range" min={5} max={95} value={v} onChange={(e) => setBlob((p) => p.map((x, idx) => (idx === i ? Number(e.target.value) : x)))} className="w-full range-slider" /></label>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
          <code className="flex-1 rounded-lg border px-3 py-2 font-mono text-[11px] break-all" style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}>{cssRule}</code>
          <button onClick={async () => { if (await copyToClipboard(cssRule)) toast.success('Copied CSS.'); }} className="btn-primary !py-2 text-xs"><Copy className="h-3.5 w-3.5" /> Copy</button>
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { Copy, Download, Sparkles } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { useToast } from '@/components/ui/Toast';
import { DEFAULT_SVG_OPTIONS, optimizeSvgString, type SvgOptimizeOptions } from '@/lib/image/svgOptimizer';
import { copyToClipboard, downloadText, formatBytes, formatPercentSaved } from '@/lib/format';

const SAMPLE_SVG = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Exported from vector editor -->
<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="0 0 120 120" width="120" height="120">
  <metadata>Sample artwork metadata</metadata>
  <title>Sparkle Badge</title>
  <g inkscape:label="empty-layer"></g>
  <circle cx="60.0000" cy="60.0000" r="48.12345" style="fill : #6366f1 ; stroke : #06b6d4 ; stroke-width : 4.0000 ;" />
  <path d="M 60.0000 28.0000 L 68.5000 51.5000 L 92.0000 60.0000 L 68.5000 68.5000 L 60.0000 92.0000 L 51.5000 68.5000 L 28.0000 60.0000 L 51.5000 51.5000 Z" fill="#ffffff" />
</svg>`;

export function SvgOptimizerWorkspace() {
  const [input, setInput] = useState(SAMPLE_SVG);
  const [filename, setFilename] = useState('optimized.svg');
  const [opts, setOpts] = useState<SvgOptimizeOptions>(DEFAULT_SVG_OPTIONS);
  const [output, setOutput] = useState('');
  const [stats, setStats] = useState<{ orig: number; opt: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  const runOptimize = (source = input, options = opts) => {
    setError(null);
    try {
      const res = optimizeSvgString(source, options);
      setOutput(res.output);
      setStats({ orig: res.originalBytes, opt: res.optimizedBytes });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    const text = await f.text();
    setFilename(f.name.replace(/\.svg$/i, '') + '.min.svg');
    setInput(text);
    runOptimize(text, opts);
  };

  const toggle = (key: keyof SvgOptimizeOptions) => {
    const next = { ...opts, [key]: !opts[key] };
    setOpts(next);
    if (output) runOptimize(input, next);
  };

  const savings = stats ? formatPercentSaved(stats.orig, stats.opt) : null;

  return (
    <div className="space-y-5">
      <Dropzone compact accept=".svg,image/svg+xml" onFiles={handleFile} title="Drop an SVG file or paste markup below" />

      <div className="panel-card p-4 space-y-3">
        <div className="flex flex-wrap gap-3 text-xs">
          {(
            [
              ['removeComments', 'Remove comments'],
              ['removeMetadata', 'Strip metadata'],
              ['removeEditorAttrs', 'Strip editor attrs'],
              ['removeEmptyGroups', 'Remove empty groups'],
              ['removeHiddenElements', 'Remove hidden elements'],
              ['minifyStyles', 'Minify styles'],
              ['roundDecimals', 'Round decimals'],
              ['pretty', 'Pretty output'],
            ] as Array<[keyof SvgOptimizeOptions, string]>
          ).map(([k, label]) => (
            <label key={k} className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={Boolean(opts[k])} onChange={() => toggle(k)} />
              <span>{label}</span>
            </label>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
          <label className="flex items-center gap-2 text-xs">
            <span>Coordinate Precision: {opts.precision}</span>
            <input
              type="range"
              min={0}
              max={4}
              value={opts.precision}
              onChange={(e) => {
                const next = { ...opts, precision: Number(e.target.value) };
                setOpts(next);
                if (output) runOptimize(input, next);
              }}
              className="range-slider"
            />
          </label>
          <button onClick={() => runOptimize()} className="btn-primary">
            <Sparkles className="h-4 w-4" /> Optimize SVG
          </button>
        </div>
      </div>

      {error && <p className="text-xs text-red-500 font-medium">{error}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="panel-card p-4 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Input SVG</p>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={11}
            className="input-field font-mono text-xs"
            spellCheck={false}
          />
        </div>
        <div className="panel-card p-4 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>
              Optimized SVG{' '}
              {stats && savings && (
                <span className="ml-2 text-emerald-500 font-mono normal-case">
                  {formatBytes(stats.orig)} → {formatBytes(stats.opt)} ({savings.label})
                </span>
              )}
            </p>
            <div className="flex gap-1.5">
              <button
                onClick={async () => {
                  if (output && (await copyToClipboard(output))) toast.success('Copied SVG markup.');
                }}
                disabled={!output}
                className="btn-secondary !py-1 !px-2 text-xs"
              >
                <Copy className="h-3 w-3" /> Copy
              </button>
              <button
                onClick={() => output && downloadText(output, filename, 'image/svg+xml')}
                disabled={!output}
                className="btn-primary !py-1 !px-2 text-xs"
              >
                <Download className="h-3 w-3" /> Save
              </button>
            </div>
          </div>
          <textarea
            value={output}
            readOnly
            placeholder="Click Optimize SVG to view result..."
            rows={11}
            className="input-field font-mono text-xs"
            spellCheck={false}
          />
        </div>
      </div>

      {output && (
        <div className="grid grid-cols-2 gap-4">
          <div className="panel-card p-4 flex flex-col items-center gap-2">
            <span className="text-[11px] font-semibold uppercase" style={{ color: 'var(--text-soft)' }}>Original Preview</span>
            <div className="checkerboard rounded-xl p-4 w-full flex items-center justify-center max-h-56 overflow-hidden">
              <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(input)}`} alt="Original SVG" className="max-h-40 max-w-full" />
            </div>
          </div>
          <div className="panel-card p-4 flex flex-col items-center gap-2">
            <span className="text-[11px] font-semibold uppercase text-emerald-500">Optimized Preview</span>
            <div className="checkerboard rounded-xl p-4 w-full flex items-center justify-center max-h-56 overflow-hidden">
              <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(output)}`} alt="Optimized SVG" className="max-h-40 max-w-full" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';
import { Copy } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { contrastRatio, hexToRgb, rgbToCmyk, rgbToHex, rgbToHsl, rgbToHsv } from '@/lib/image/colorExtract';
import { copyToClipboard } from '@/lib/format';

export function ColorToolWorkspace() {
  const [rgb, setRgb] = useState({ r: 99, g: 102, b: 241, a: 1 });
  const [hexInput, setHexInput] = useState('#6366F1');
  const toast = useToast();

  const updateFromHex = (val: string) => {
    setHexInput(val);
    const parsed = hexToRgb(val);
    if (parsed) setRgb(parsed);
  };

  const updateChannel = (k: 'r' | 'g' | 'b' | 'a', val: number) => {
    const next = { ...rgb, [k]: val };
    setRgb(next);
    setHexInput(rgbToHex(next.r, next.g, next.b, next.a < 1 ? next.a : undefined));
  };

  const hex = rgbToHex(rgb.r, rgb.g, rgb.b, rgb.a < 1 ? rgb.a : undefined);
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const hsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
  const cmyk = rgbToCmyk(rgb.r, rgb.g, rgb.b);
  const vsWhite = contrastRatio([rgb.r, rgb.g, rgb.b], [255, 255, 255]);
  const vsBlack = contrastRatio([rgb.r, rgb.g, rgb.b], [0, 0, 0]);

  const rows = [
    ['HEX', hex],
    ['RGB', rgb.a < 1 ? `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${rgb.a.toFixed(2)})` : `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`],
    ['HSL', `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`],
    ['HSV', `hsv(${hsv.h}, ${hsv.s}%, ${hsv.v}%)`],
    ['CMYK', `cmyk(${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%)`],
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className="panel-card p-5 space-y-4 text-xs">
        <div className="flex items-center gap-3">
          <input
            type="color"
            value={rgbToHex(rgb.r, rgb.g, rgb.b)}
            onChange={(e) => updateFromHex(e.target.value)}
            className="h-14 w-16 rounded-xl border cursor-pointer"
          />
          <label className="flex-1 space-y-1">
            <span className="font-semibold" style={{ color: 'var(--text-soft)' }}>HEX Input</span>
            <input value={hexInput} onChange={(e) => updateFromHex(e.target.value)} className="input-field font-mono text-base" />
          </label>
        </div>

        {(
          [
            ['r', 'Red (R)', 0, 255, 1],
            ['g', 'Green (G)', 0, 255, 1],
            ['b', 'Blue (B)', 0, 255, 1],
            ['a', 'Alpha (A)', 0, 1, 0.01],
          ] as const
        ).map(([k, label, min, max, step]) => (
          <label key={k} className="block space-y-1">
            <div className="flex justify-between">
              <span>{label}</span>
              <span className="font-mono font-semibold">{k === 'a' ? rgb[k].toFixed(2) : rgb[k]}</span>
            </div>
            <input type="range" min={min} max={max} step={step} value={rgb[k]} onChange={(e) => updateChannel(k, Number(e.target.value))} className="w-full range-slider" />
          </label>
        ))}
      </div>

      <div className="space-y-4">
        <div className="panel-card p-5 space-y-2">
          <div className="h-24 rounded-xl checkerboard overflow-hidden border" style={{ borderColor: 'var(--border)' }}>
            <div className="w-full h-full" style={{ backgroundColor: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${rgb.a})` }} />
          </div>
          {rows.map(([k, val]) => (
            <button
              key={k}
              onClick={async () => { if (await copyToClipboard(val)) toast.success(`Copied ${val}`); }}
              className="w-full flex items-center justify-between rounded-lg border px-3 py-2 text-xs hover:border-indigo-500/50 cursor-pointer"
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
            >
              <span className="font-semibold" style={{ color: 'var(--text-soft)' }}>{k}</span>
              <span className="font-mono flex items-center gap-1.5">{val} <Copy className="h-3 w-3 opacity-60" /></span>
            </button>
          ))}
        </div>

        <div className="panel-card p-4 grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl p-3 text-center" style={{ backgroundColor: '#ffffff', color: hex }}>
            <p className="font-bold text-base">Aa</p>
            <p className="font-mono mt-1">{vsWhite.toFixed(2)}:1 vs White</p>
            <p className="text-[10px] font-semibold mt-0.5">{vsWhite >= 7 ? 'WCAG AAA' : vsWhite >= 4.5 ? 'WCAG AA' : 'Low Contrast'}</p>
          </div>
          <div className="rounded-xl p-3 text-center" style={{ backgroundColor: '#000000', color: hex }}>
            <p className="font-bold text-base">Aa</p>
            <p className="font-mono mt-1">{vsBlack.toFixed(2)}:1 vs Black</p>
            <p className="text-[10px] font-semibold mt-0.5">{vsBlack >= 7 ? 'WCAG AAA' : vsBlack >= 4.5 ? 'WCAG AA' : 'Low Contrast'}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

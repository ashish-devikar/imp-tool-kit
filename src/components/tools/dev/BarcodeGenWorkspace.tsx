import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { generateBarcodeSvg } from '@/lib/dev/codes';
import { downloadText, triggerDownload } from '@/lib/format';

const FORMATS = ['CODE128', 'EAN13', 'EAN8', 'UPC', 'CODE39', 'ITF14', 'MSI', 'codabar'];

export function BarcodeGenWorkspace() {
  const [format, setFormat] = useState('CODE128');
  const [value, setValue] = useState('IMPTOOLKIT-2026');
  const [lineColor, setLineColor] = useState('#0f172a');
  const [background, setBackground] = useState('#ffffff');
  const [height, setHeight] = useState(90);
  const [width, setWidth] = useState(2);
  const [displayValue, setDisplayValue] = useState(true);

  const { svg, error } = useMemo(() => {
    try {
      const s = generateBarcodeSvg(value || ' ', format, { lineColor, background, height, width, displayValue });
      return { svg: s, error: null };
    } catch (err) {
      return { svg: '', error: err instanceof Error ? err.message : 'Invalid value for selected barcode format.' };
    }
  }, [value, format, lineColor, background, height, width, displayValue]);

  const downloadPng = () => {
    if (!svg) return;
    const img = new Image();
    const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth * 2;
      c.height = img.naturalHeight * 2;
      const ctx = c.getContext('2d')!;
      ctx.scale(2, 2);
      ctx.drawImage(img, 0, 0);
      c.toBlob((b) => b && triggerDownload(b, `barcode-${format}.png`), 'image/png');
    };
    img.src = url;
  };

  return (
    <div className="space-y-5">
      <div className="panel-card p-5 space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="space-y-1">
            <span>Symbology</span>
            <select
              value={format}
              onChange={(e) => {
                const f = e.target.value;
                setFormat(f);
                if (f === 'EAN13') setValue('5901234123457');
                else if (f === 'EAN8') setValue('96385074');
                else if (f === 'UPC') setValue('123456789999');
                else if (f === 'ITF14') setValue('10012345000017');
                else if (f === 'MSI') setValue('123456');
                else if (f === 'codabar') setValue('A123456A');
                else setValue('IMPTOOLKIT-2026');
              }}
              className="input-field"
            >
              {FORMATS.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span>Barcode Data</span>
            <input value={value} onChange={(e) => setValue(e.target.value)} className="input-field font-mono" />
          </label>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 items-end">
          <label className="space-y-1">Height: <strong>{height}px</strong><input type="range" min={30} max={180} value={height} onChange={(e) => setHeight(Number(e.target.value))} className="w-full range-slider" /></label>
          <label className="space-y-1">Bar Width: <strong>{width}</strong><input type="range" min={1} max={5} step={0.5} value={width} onChange={(e) => setWidth(Number(e.target.value))} className="w-full range-slider" /></label>
          <label className="space-y-1">Bar Color<input type="color" value={lineColor} onChange={(e) => setLineColor(e.target.value)} className="block h-8 w-full rounded border cursor-pointer" /></label>
          <label className="space-y-1">Background<input type="color" value={background} onChange={(e) => setBackground(e.target.value)} className="block h-8 w-full rounded border cursor-pointer" /></label>
          <label className="flex items-center gap-2 pb-2 cursor-pointer"><input type="checkbox" checked={displayValue} onChange={(e) => setDisplayValue(e.target.checked)} />Show text</label>
        </div>
      </div>

      {error && <p className="text-xs text-red-500 font-medium">{error}</p>}

      {svg && (
        <div className="panel-card p-6 flex flex-col items-center gap-4">
          <div className="rounded-xl overflow-hidden border bg-white p-3" style={{ borderColor: 'var(--border)' }}>
            <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`} alt="Generated Barcode" className="max-w-full" />
          </div>
          <div className="flex gap-2">
            <button onClick={downloadPng} className="btn-primary text-xs"><Download className="h-3.5 w-3.5" /> PNG</button>
            <button onClick={() => downloadText(svg, `barcode-${format}.svg`, 'image/svg+xml')} className="btn-secondary text-xs"><Download className="h-3.5 w-3.5" /> SVG</button>
          </div>
        </div>
      )}
    </div>
  );
}

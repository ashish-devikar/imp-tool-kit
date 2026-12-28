import React, { useRef, useState } from 'react';
import { Copy, Download } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { useToast } from '@/components/ui/Toast';
import { imageFileToCanvas } from '@/lib/image/engine';
import { extractDominantPalette, rgbToCmyk, rgbToHex, rgbToHsl } from '@/lib/image/colorExtract';
import { copyToClipboard, downloadText } from '@/lib/format';

export function ImageColorPickerWorkspace() {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [picked, setPicked] = useState<{ r: number; g: number; b: number }>({ r: 99, g: 102, b: 241 });
  const [palette, setPalette] = useState<string[]>([]);
  const imgRef = useRef<HTMLImageElement>(null);
  const toast = useToast();

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    if (imgUrl) URL.revokeObjectURL(imgUrl);
    const { canvas: c } = await imageFileToCanvas(f, 1600);
    setCanvas(c);
    setImgUrl(URL.createObjectURL(f));
    setPalette(extractDominantPalette(c, 8));
  };

  const sampleEvent = (e: React.MouseEvent<HTMLImageElement>, notify = false) => {
    if (!canvas || !imgRef.current) return;
    const rect = imgRef.current.getBoundingClientRect();
    const x = Math.min(canvas.width - 1, Math.max(0, Math.round(((e.clientX - rect.left) / rect.width) * canvas.width)));
    const y = Math.min(canvas.height - 1, Math.max(0, Math.round(((e.clientY - rect.top) / rect.height) * canvas.height)));
    const d = canvas.getContext('2d')!.getImageData(x, y, 1, 1).data;
    setPicked({ r: d[0], g: d[1], b: d[2] });
    if (notify) {
      const hex = rgbToHex(d[0], d[1], d[2]);
      copyToClipboard(hex);
      toast.success(`Copied ${hex}`);
    }
  };

  const hex = rgbToHex(picked.r, picked.g, picked.b);
  const hsl = rgbToHsl(picked.r, picked.g, picked.b);
  const cmyk = rgbToCmyk(picked.r, picked.g, picked.b);
  const formats = [
    ['HEX', hex],
    ['RGB', `rgb(${picked.r}, ${picked.g}, ${picked.b})`],
    ['HSL', `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`],
    ['CMYK', `cmyk(${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%)`],
  ];

  return (
    <div className="space-y-5">
      <Dropzone accept="image/*" onFiles={handleFile} title="Drop an image to pick colors & extract palette" compact={Boolean(imgUrl)} />

      {imgUrl && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="panel-card p-4 lg:col-span-2 flex justify-center checkerboard">
            <img
              ref={imgRef}
              src={imgUrl}
              alt="Color picker source"
              onMouseMove={(e) => sampleEvent(e, false)}
              onClick={(e) => sampleEvent(e, true)}
              className="max-h-[460px] max-w-full cursor-crosshair"
            />
          </div>

          <div className="space-y-4">
            <div className="panel-card p-4 space-y-3">
              <div className="h-20 w-full rounded-xl border" style={{ backgroundColor: hex, borderColor: 'var(--border)' }} />
              <div className="space-y-2">
                {formats.map(([k, val]) => (
                  <button
                    key={k}
                    onClick={async () => {
                      if (await copyToClipboard(val)) toast.success(`Copied ${val}`);
                    }}
                    className="w-full flex items-center justify-between rounded-lg border px-3 py-2 text-xs hover:border-indigo-500/50 cursor-pointer"
                    style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                  >
                    <span className="font-semibold" style={{ color: 'var(--text-soft)' }}>{k}</span>
                    <span className="font-mono flex items-center gap-1.5">{val} <Copy className="h-3 w-3 opacity-60" /></span>
                  </button>
                ))}
              </div>
            </div>

            {palette.length > 0 && (
              <div className="panel-card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Extracted Palette</p>
                  <button
                    onClick={() => downloadText(palette.map((c, i) => `--color-${i + 1}: ${c};`).join('\n'), 'palette.css', 'text/css')}
                    className="btn-secondary !py-1 !px-2 text-[11px]"
                  >
                    <Download className="h-3 w-3" /> CSS
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {palette.map((hexC) => (
                    <button
                      key={hexC}
                      onClick={async () => {
                        if (await copyToClipboard(hexC)) toast.success(`Copied ${hexC}`);
                      }}
                      className="space-y-1 text-center cursor-pointer group"
                    >
                      <div className="h-10 rounded-lg border group-hover:scale-105 transition-transform" style={{ backgroundColor: hexC, borderColor: 'var(--border)' }} />
                      <span className="block font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>{hexC}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

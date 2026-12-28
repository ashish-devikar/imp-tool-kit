import { useEffect, useState } from 'react';
import { RotateCcw, RotateCw, FlipHorizontal, FlipVertical, Download } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { useToast } from '@/components/ui/Toast';
import { transformImage, type ImageOutputFormat } from '@/lib/image/engine';
import { triggerDownload } from '@/lib/format';

export function ImageTransformWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [origUrl, setOrigUrl] = useState<string | null>(null);
  const [deg, setDeg] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [bg, setBg] = useState('transparent');
  const [format, setFormat] = useState<ImageOutputFormat>('image/png');
  const toast = useToast();

  useEffect(() => () => { if (origUrl) URL.revokeObjectURL(origUrl); }, [origUrl]);

  const onFiles = (files: File[]) => {
    const f = files[0];
    if (!f) return;
    if (origUrl) URL.revokeObjectURL(origUrl);
    setFile(f);
    setOrigUrl(URL.createObjectURL(f));
    setDeg(0);
    setFlipH(false);
    setFlipV(false);
  };

  const handleDownload = async () => {
    if (!file) return;
    try {
      const out = await transformImage(file, {
        rotateDeg: deg,
        flipH,
        flipV,
        backgroundColor: format === 'image/jpeg' && bg === 'transparent' ? '#ffffff' : bg,
        outputFormat: format,
        quality: 0.94,
      });
      triggerDownload(out.blob, out.filename);
      toast.success(`Saved transformed image (${out.width}×${out.height}).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="space-y-5">
      <Dropzone accept="image/*" onFiles={onFiles} title="Drop an image to rotate or flip" compact={Boolean(file)} />

      {file && origUrl && (
        <>
          <div className="panel-card p-4 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <button onClick={() => setDeg((d) => (d - 90 + 360) % 360)} className="btn-secondary text-xs">
                <RotateCcw className="h-4 w-4" /> -90°
              </button>
              <button onClick={() => setDeg((d) => (d + 90) % 360)} className="btn-secondary text-xs">
                <RotateCw className="h-4 w-4" /> +90°
              </button>
              <button onClick={() => setDeg((d) => (d + 180) % 360)} className="btn-secondary text-xs">180°</button>
              <button onClick={() => setFlipH((v) => !v)} className={`btn-secondary text-xs ${flipH ? '!border-indigo-500 text-indigo-400' : ''}`}>
                <FlipHorizontal className="h-4 w-4" /> Flip H
              </button>
              <button onClick={() => setFlipV((v) => !v)} className={`btn-secondary text-xs ${flipV ? '!border-indigo-500 text-indigo-400' : ''}`}>
                <FlipVertical className="h-4 w-4" /> Flip V
              </button>
              <button onClick={() => { setDeg(0); setFlipH(false); setFlipV(false); }} className="btn-secondary text-xs ml-auto">
                Reset
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center text-xs">
              <label className="space-y-1">
                <span>Custom Angle: <strong className="font-mono">{deg}°</strong></span>
                <input type="range" min={-180} max={180} value={deg} onChange={(e) => setDeg(Number(e.target.value))} className="w-full range-slider" />
              </label>
              <label className="flex items-center gap-2">
                <span>Background:</span>
                <select value={bg} onChange={(e) => setBg(e.target.value)} className="input-field !w-auto">
                  <option value="transparent">Transparent</option>
                  <option value="#ffffff">White</option>
                  <option value="#000000">Black</option>
                </select>
              </label>
              <div className="flex items-center gap-2 justify-end">
                <select value={format} onChange={(e) => setFormat(e.target.value as ImageOutputFormat)} className="input-field !w-auto">
                  <option value="image/png">PNG</option>
                  <option value="image/jpeg">JPG</option>
                  <option value="image/webp">WebP</option>
                </select>
                <button onClick={handleDownload} className="btn-primary">
                  <Download className="h-4 w-4" /> Save
                </button>
              </div>
            </div>
          </div>

          <div className="panel-card p-6 flex items-center justify-center checkerboard overflow-hidden min-h-[300px]">
            <img
              src={origUrl}
              alt="Transform preview"
              className="max-h-[360px] max-w-full transition-transform duration-150"
              style={{ transform: `rotate(${deg}deg) scale(${flipH ? -1 : 1}, ${flipV ? -1 : 1})` }}
            />
          </div>
        </>
      )}
    </div>
  );
}

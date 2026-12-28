import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { useToast } from '@/components/ui/Toast';
import { canvasToBlob, imageFileToCanvas, loadImageElement, type ImageOutputFormat } from '@/lib/image/engine';
import { applyWatermarkToCanvas, type WatermarkOptions } from '@/lib/image/filters';
import { replaceExtension, triggerDownload } from '@/lib/format';

export function ImageWatermarkWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [srcCanvas, setSrcCanvas] = useState<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<'text' | 'image'>('text');
  const [text, setText] = useState('© ImpToolKit');
  const [color, setColor] = useState('#ffffff');
  const [opacity, setOpacity] = useState(0.5);
  const [rotation, setRotation] = useState(-25);
  const [fontSize, setFontSize] = useState(42);
  const [logoScale, setLogoScale] = useState(22);
  const [position, setPosition] = useState<WatermarkOptions['position']>('bottom-right');
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);
  const [format, setFormat] = useState<ImageOutputFormat>('image/png');
  const [outUrl, setOutUrl] = useState<string | null>(null);
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const toast = useToast();

  useEffect(() => () => { if (outUrl) URL.revokeObjectURL(outUrl); }, [outUrl]);

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    const { canvas } = await imageFileToCanvas(f, 2400);
    setFile(f);
    setSrcCanvas(canvas);
  };

  const handleLogo = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    const { img } = await loadImageElement(f);
    setLogoImg(img);
    setMode('image');
  };

  useEffect(() => {
    if (!srcCanvas) return;
    const res = applyWatermarkToCanvas(srcCanvas, {
      mode,
      text,
      fontSize,
      color,
      opacity,
      rotation,
      position,
      margin: 28,
      logoImg,
      logoScale,
    });
    let active = true;
    canvasToBlob(res, format, 0.92, 0).then(({ blob }) => {
      if (!active) return;
      setOutBlob(blob);
      setOutUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(blob);
      });
    });
    return () => { active = false; };
  }, [srcCanvas, mode, text, fontSize, color, opacity, rotation, position, logoImg, logoScale, format]);

  return (
    <div className="space-y-5">
      <Dropzone accept="image/*" onFiles={handleFile} title="Drop an image to add a watermark" compact={Boolean(file)} />

      {file && (
        <>
          <div className="panel-card p-4 space-y-4 text-xs">
            <div className="flex flex-wrap gap-2">
              <button onClick={() => setMode('text')} className={mode === 'text' ? 'btn-primary !py-1.5 text-xs' : 'btn-secondary !py-1.5 text-xs'}>Text Watermark</button>
              <button onClick={() => setMode('image')} className={mode === 'image' ? 'btn-primary !py-1.5 text-xs' : 'btn-secondary !py-1.5 text-xs'}>Logo Watermark</button>
            </div>

            {mode === 'text' ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Watermark text..." className="input-field sm:col-span-2" />
                <div className="flex items-center gap-2">
                  <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9 w-12 rounded border cursor-pointer" />
                  <label className="flex-1">Size {fontSize}px<input type="range" min={12} max={180} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="w-full range-slider" /></label>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <Dropzone compact accept="image/*" onFiles={handleLogo} title={logoImg ? 'Logo loaded — click to replace' : 'Drop logo PNG/SVG'} />
                <label className="space-y-1">Logo Width: <strong>{logoScale}%</strong><input type="range" min={5} max={60} value={logoScale} onChange={(e) => setLogoScale(Number(e.target.value))} className="w-full range-slider" /></label>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
              <label className="space-y-1">Opacity: <strong>{Math.round(opacity * 100)}%</strong><input type="range" min={5} max={100} value={Math.round(opacity * 100)} onChange={(e) => setOpacity(Number(e.target.value) / 100)} className="w-full range-slider" /></label>
              <label className="space-y-1">Rotation: <strong>{rotation}°</strong><input type="range" min={-180} max={180} value={rotation} onChange={(e) => setRotation(Number(e.target.value))} className="w-full range-slider" /></label>
              <select value={position} onChange={(e) => setPosition(e.target.value as WatermarkOptions['position'])} className="input-field">
                <option value="bottom-right">Bottom Right</option>
                <option value="bottom-left">Bottom Left</option>
                <option value="top-right">Top Right</option>
                <option value="top-left">Top Left</option>
                <option value="center">Center</option>
                <option value="tile">Tile Across Image</option>
              </select>
            </div>

            <div className="flex justify-end gap-2">
              <select value={format} onChange={(e) => setFormat(e.target.value as ImageOutputFormat)} className="input-field !w-auto">
                <option value="image/png">PNG</option>
                <option value="image/jpeg">JPG</option>
                <option value="image/webp">WebP</option>
              </select>
              <button
                onClick={() => {
                  if (outBlob) {
                    triggerDownload(outBlob, replaceExtension(file.name, format.split('/')[1], '-watermarked'));
                    toast.success('Watermarked image downloaded.');
                  }
                }}
                disabled={!outBlob}
                className="btn-primary"
              >
                <Download className="h-4 w-4" /> Download
              </button>
            </div>
          </div>

          {outUrl && (
            <div className="panel-card p-4 flex justify-center checkerboard">
              <img src={outUrl} alt="Watermark preview" className="max-h-[480px] max-w-full" />
            </div>
          )}
        </>
      )}
    </div>
  );
}

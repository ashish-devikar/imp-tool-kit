import { useState } from 'react';
import { Copy, Download } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { useToast } from '@/components/ui/Toast';
import { copyToClipboard, dataURLToBlob, downloadText, formatBytes, readFileAsDataURL, triggerDownload } from '@/lib/format';
import { loadImageElement } from '@/lib/image/engine';

export function ImageBase64Workspace({ preset }: { preset?: Record<string, string | number | boolean> }) {
  const initialMode = (preset?.mode as 'encode' | 'decode') || 'encode';
  const [mode, setMode] = useState<'encode' | 'decode'>(initialMode);
  const [dataUri, setDataUri] = useState('');
  const [filename, setFilename] = useState('image');
  const [fileSize, setFileSize] = useState(0);
  const [snippetType, setSnippetType] = useState<'uri' | 'raw' | 'html' | 'css' | 'jsx'>('uri');
  const [decodeInput, setDecodeInput] = useState('');
  const [decodedUrl, setDecodedUrl] = useState<string | null>(null);
  const [decodedMime, setDecodedMime] = useState('image/png');
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  const handleEncode = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFilename(f.name);
    setFileSize(f.size);
    const uri = await readFileAsDataURL(f);
    setDataUri(uri);
  };

  const formattedOutput = (() => {
    if (!dataUri) return '';
    if (snippetType === 'raw') return dataUri.split(',')[1] || '';
    if (snippetType === 'html') return `<img src="${dataUri}" alt="${filename}" />`;
    if (snippetType === 'css') return `background-image: url("${dataUri}");`;
    if (snippetType === 'jsx') return `<img src="${dataUri}" alt="${filename}" />`;
    return dataUri;
  })();

  const handleDecode = () => {
    setError(null);
    let raw = decodeInput.trim();
    if (!raw) return;
    if (!raw.startsWith('data:')) {
      const mime = raw.startsWith('/9j/') ? 'image/jpeg' : raw.startsWith('R0lGOD') ? 'image/gif' : raw.startsWith('UklGR') ? 'image/webp' : 'image/png';
      raw = `data:${mime};base64,${raw.replace(/\s+/g, '')}`;
    }
    try {
      const blob = dataURLToBlob(raw);
      setDecodedMime(blob.type);
      if (decodedUrl) URL.revokeObjectURL(decodedUrl);
      setDecodedUrl(URL.createObjectURL(blob));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid Base64 image data.');
    }
  };

  const downloadDecoded = async (targetMime: string) => {
    if (!decodedUrl) return;
    const { img, cleanup } = await loadImageElement(decodedUrl);
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext('2d')!;
    if (targetMime === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
    }
    ctx.drawImage(img, 0, 0);
    cleanup();
    c.toBlob((b) => b && triggerDownload(b, `decoded.${targetMime.split('/')[1]}`), targetMime, 0.92);
  };

  return (
    <div className="space-y-5">
      <div className="flex gap-2">
        <button onClick={() => setMode('encode')} className={mode === 'encode' ? 'btn-primary text-xs' : 'btn-secondary text-xs'}>Image → Base64</button>
        <button onClick={() => setMode('decode')} className={mode === 'decode' ? 'btn-primary text-xs' : 'btn-secondary text-xs'}>Base64 → Image</button>
      </div>

      {mode === 'encode' ? (
        <div className="space-y-4">
          <Dropzone accept="image/*" onFiles={handleEncode} title="Drop an image to encode as Base64 / Data URI" compact={Boolean(dataUri)} />
          {dataUri && (
            <div className="panel-card p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {(['uri', 'raw', 'html', 'css', 'jsx'] as const).map((t) => (
                    <button key={t} onClick={() => setSnippetType(t)} className={`rounded-lg px-2.5 py-1 text-xs font-medium uppercase border cursor-pointer ${snippetType === t ? 'bg-indigo-600 text-white border-indigo-600' : ''}`} style={snippetType === t ? undefined : { borderColor: 'var(--border)' }}>
                      {t}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono" style={{ color: 'var(--text-muted)' }}>
                    File {formatBytes(fileSize)} → String {formatBytes(formattedOutput.length)}
                  </span>
                  <button onClick={async () => { if (await copyToClipboard(formattedOutput)) toast.success('Copied to clipboard.'); }} className="btn-secondary !py-1.5 text-xs"><Copy className="h-3.5 w-3.5" /> Copy</button>
                  <button onClick={() => downloadText(formattedOutput, `${filename}.base64.txt`)} className="btn-primary !py-1.5 text-xs"><Download className="h-3.5 w-3.5" /> .txt</button>
                </div>
              </div>
              <textarea value={formattedOutput} readOnly rows={8} className="input-field font-mono text-xs break-all" />
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="panel-card p-4 space-y-3">
            <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>Paste Base64 or Data URI</label>
            <textarea
              value={decodeInput}
              onChange={(e) => setDecodeInput(e.target.value)}
              rows={6}
              placeholder="data:image/png;base64,iVBORw0KGgo..."
              className="input-field font-mono text-xs"
            />
            <button onClick={handleDecode} className="btn-primary">Decode Image</button>
            {error && <p className="text-xs text-red-500">{error}</p>}
          </div>
          {decodedUrl && (
            <div className="panel-card p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>Detected: {decodedMime}</span>
                <div className="flex gap-2">
                  <button onClick={() => downloadDecoded('image/png')} className="btn-primary !py-1.5 text-xs"><Download className="h-3.5 w-3.5" /> PNG</button>
                  <button onClick={() => downloadDecoded('image/jpeg')} className="btn-secondary !py-1.5 text-xs"><Download className="h-3.5 w-3.5" /> JPG</button>
                  <button onClick={() => downloadDecoded('image/webp')} className="btn-secondary !py-1.5 text-xs"><Download className="h-3.5 w-3.5" /> WebP</button>
                </div>
              </div>
              <div className="checkerboard rounded-xl p-4 flex justify-center">
                <img src={decodedUrl} alt="Decoded" className="max-h-96 max-w-full" />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

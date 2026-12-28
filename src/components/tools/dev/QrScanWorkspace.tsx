import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Copy, ExternalLink } from 'lucide-react';
import jsQR from 'jsqr';
import { Dropzone } from '@/components/ui/Dropzone';
import { useToast } from '@/components/ui/Toast';
import { scanQrFromFile } from '@/lib/dev/codes';
import { copyToClipboard } from '@/lib/format';

export function QrScanWorkspace() {
  const [result, setResult] = useState<string | null>(null);
  const [scanningCam, setScanningCam] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const toast = useToast();

  const stopCamera = () => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setScanningCam(false);
  };

  useEffect(() => () => stopCamera(), []);

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setError(null);
    const decoded = await scanQrFromFile(f);
    if (decoded) {
      setResult(decoded);
      toast.success('QR code decoded!');
    } else {
      setResult(null);
      setError('No readable QR code found in this image.');
    }
  };

  const startCamera = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setScanningCam(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d')!;
          const tick = () => {
            if (!videoRef.current || !streamRef.current) return;
            if (videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA) {
              canvas.width = videoRef.current.videoWidth;
              canvas.height = videoRef.current.videoHeight;
              ctx.drawImage(videoRef.current, 0, 0);
              const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const code = jsQR(img.data, img.width, img.height);
              if (code?.data) {
                setResult(code.data);
                toast.success('QR code detected!');
                stopCamera();
                return;
              }
            }
            rafRef.current = requestAnimationFrame(tick);
          };
          rafRef.current = requestAnimationFrame(tick);
        }
      }, 100);
    } catch (err) {
      setError(`Camera access unavailable: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const isUrl = result ? /^https?:\/\//i.test(result.trim()) : false;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {!scanningCam ? (
          <button onClick={startCamera} className="btn-primary text-xs"><Camera className="h-4 w-4" /> Scan With Camera</button>
        ) : (
          <button onClick={stopCamera} className="btn-secondary text-xs text-red-500"><CameraOff className="h-4 w-4" /> Stop Camera</button>
        )}
      </div>

      {scanningCam && (
        <div className="panel-card p-3 flex justify-center bg-black">
          <video ref={videoRef} playsInline muted className="max-h-80 rounded-xl" />
        </div>
      )}

      <Dropzone accept="image/*" onFiles={handleFile} title="Or drop an image containing a QR code" compact />

      {error && <p className="text-xs text-red-500 font-medium">{error}</p>}

      {result && (
        <div className="panel-card p-5 space-y-3 border-emerald-500/30 bg-emerald-500/[0.05]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase text-emerald-500">Decoded Result</span>
            <div className="flex gap-2">
              <button onClick={async () => { if (await copyToClipboard(result)) toast.success('Copied!'); }} className="btn-secondary !py-1.5 text-xs"><Copy className="h-3.5 w-3.5" /> Copy</button>
              {isUrl && (
                <a href={result} target="_blank" rel="noopener noreferrer" className="btn-primary !py-1.5 text-xs"><ExternalLink className="h-3.5 w-3.5" /> Open URL</a>
              )}
            </div>
          </div>
          <pre className="rounded-xl border p-3 font-mono text-xs break-all whitespace-pre-wrap" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>{result}</pre>
        </div>
      )}
    </div>
  );
}

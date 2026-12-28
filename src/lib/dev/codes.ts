import QRCode from 'qrcode';
import jsQR from 'jsqr';
import JsBarcode from 'jsbarcode';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { loadImageElement } from '../image/engine';

export interface QrOptions {
  text: string;
  size: number;
  margin: number;
  darkColor: string;
  lightColor: string;
  errorCorrectionLevel: 'L' | 'M' | 'Q' | 'H';
}

export async function generateQrPngDataUrl(opts: QrOptions): Promise<string> {
  return QRCode.toDataURL(opts.text || ' ', {
    width: opts.size,
    margin: opts.margin,
    color: { dark: opts.darkColor, light: opts.lightColor },
    errorCorrectionLevel: opts.errorCorrectionLevel,
  });
}

export async function generateQrSvg(opts: QrOptions): Promise<string> {
  return QRCode.toString(opts.text || ' ', {
    type: 'svg',
    width: opts.size,
    margin: opts.margin,
    color: { dark: opts.darkColor, light: opts.lightColor },
    errorCorrectionLevel: opts.errorCorrectionLevel,
  });
}

export async function scanQrFromFile(file: File): Promise<string | null> {
  const { img, cleanup } = await loadImageElement(file);
  try {
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, c.width, c.height);
    const decoded = jsQR(data.data, data.width, data.height, { inversionAttempts: 'attemptBoth' });
    return decoded?.data ?? null;
  } finally {
    cleanup();
  }
}

export function generateBarcodeSvg(
  value: string,
  format: string,
  opts: { lineColor: string; background: string; height: number; width: number; displayValue: boolean }
): string {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  JsBarcode(svg, value, {
    format,
    lineColor: opts.lineColor,
    background: opts.background,
    height: opts.height,
    width: opts.width,
    displayValue: opts.displayValue,
    margin: 12,
  });
  return new XMLSerializer().serializeToString(svg);
}

export async function readBarcodeFromFile(file: File): Promise<Array<{ text: string; format: string }>> {
  const results: Array<{ text: string; format: string }> = [];

  // Prefer native BarcodeDetector when available
  if (typeof window !== 'undefined' && window.BarcodeDetector) {
    try {
      const detector = new window.BarcodeDetector();
      const bitmap = await createImageBitmap(file);
      const found = await detector.detect(bitmap);
      bitmap.close();
      if (found.length > 0) {
        return found.map((f) => ({ text: f.rawValue, format: f.format }));
      }
    } catch {
      // fall through to ZXing
    }
  }

  // Universal pure-JS fallback via @zxing/browser
  const url = URL.createObjectURL(file);
  try {
    const reader = new BrowserMultiFormatReader();
    const res = await reader.decodeFromImageUrl(url);
    results.push({ text: res.getText(), format: res.getBarcodeFormat().toString() });
  } catch {
    // Also try jsQR fallback if QR code
    const qr = await scanQrFromFile(file);
    if (qr) results.push({ text: qr, format: 'QR_CODE' });
  } finally {
    URL.revokeObjectURL(url);
  }
  return results;
}

import { describe, expect, it } from 'vitest';
import { formatBytes, formatDuration, formatPercentSaved, parsePageRange, replaceExtension, splitFilename } from '@/lib/format';
import { optimizeSvgString } from '@/lib/image/svgOptimizer';
import { detectSignatureFromBytes } from '@/lib/fileInspect';
import { contrastRatio, hexToRgb, rgbToCmyk, rgbToHex, rgbToHsl } from '@/lib/image/colorExtract';

describe('format utilities', () => {
  it('formats bytes cleanly', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1024)).toBe('1 KB');
    expect(formatBytes(1536)).toBe('1.5 KB');
  });

  it('computes percentage saved', () => {
    expect(formatPercentSaved(1000, 400).label).toBe('-60.0%');
    expect(formatPercentSaved(1000, 400).isSmaller).toBe(true);
    expect(formatPercentSaved(1000, 1200).isSmaller).toBe(false);
  });

  it('formats duration', () => {
    expect(formatDuration(65)).toBe('1:05');
    expect(formatDuration(3661)).toBe('1:01:01');
  });

  it('handles filenames and extensions', () => {
    expect(splitFilename('photo.final.JPG')).toEqual({ base: 'photo.final', ext: 'jpg' });
    expect(replaceExtension('photo.png', 'webp', '-min')).toBe('photo-min.webp');
  });

  it('parses PDF page ranges safely', () => {
    expect(parsePageRange('1, 3-5, 10-99', 6)).toEqual([1, 3, 4, 5]);
    expect(parsePageRange('4-2', 5)).toEqual([2, 3, 4]);
  });
});

describe('SVG optimizer', () => {
  it('removes comments, metadata, editor attrs, and shrinks size', () => {
    const raw = `<?xml version="1.0"?><!-- comment --><svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="0 0 10 10"><metadata>meta</metadata><g inkscape:label="empty"></g><circle cx="5.12345" cy="5.0000" r="3.4567" style="fill : red ; stroke : none ;"/></svg>`;
    const res = optimizeSvgString(raw, { precision: 2 });
    expect(res.optimizedBytes).toBeLessThan(res.originalBytes);
    expect(res.output).not.toContain('comment');
    expect(res.output).not.toContain('<metadata');
    expect(res.output).toContain('cx="5.12"');
  });
});

describe('magic-byte signature detector', () => {
  it('detects PNG, JPEG, PDF, GIF, and WebP signatures', () => {
    expect(detectSignatureFromBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), 'test.png').mime).toBe('image/png');
    expect(detectSignatureFromBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), 'test.jpg').mime).toBe('image/jpeg');
    expect(detectSignatureFromBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]), 'doc.pdf').mime).toBe('application/pdf');
    expect(detectSignatureFromBytes(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]), 'anim.gif').mime).toBe('image/gif');
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    expect(detectSignatureFromBytes(webp, 'a.webp').mime).toBe('image/webp');
  });
});

describe('color math', () => {
  it('converts HEX/RGB/HSL/CMYK accurately', () => {
    expect(hexToRgb('#6366f1')).toEqual({ r: 99, g: 102, b: 241, a: 1 });
    expect(rgbToHex(99, 102, 241)).toBe('#6366F1');
    expect(rgbToHsl(255, 0, 0)).toEqual({ h: 0, s: 100, l: 50 });
    expect(rgbToCmyk(0, 0, 0)).toEqual({ c: 0, m: 0, y: 0, k: 100 });
    expect(contrastRatio([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 1);
  });
});

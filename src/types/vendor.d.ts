declare module 'upng-js' {
  const UPNG: {
    encode(imgs: ArrayBuffer[], w: number, h: number, cnum: number, dels?: number[]): ArrayBuffer;
    decode(buff: ArrayBuffer): { width: number; height: number; data: Uint8Array; frames: unknown[] };
    toRGBA8(out: unknown): ArrayBuffer[];
  };
  export default UPNG;
}

declare module 'gifuct-js' {
  export interface ParsedGifFrame {
    dims: { width: number; height: number; top: number; left: number };
    delay: number;
    disposalType: number;
    patch: Uint8ClampedArray;
    transparentIndex?: number;
    colorTable: number[][];
  }
  export interface ParsedGif {
    lsd: { width: number; height: number };
    frames: ParsedGifFrame[];
  }
  export function parseGIF(arrayBuffer: ArrayBuffer): ParsedGif;
  export function decompressFrames(gif: ParsedGif, buildPatch: boolean): ParsedGifFrame[];
}

declare module 'gifenc' {
  export interface GifEncoder {
    writeFrame(index: Uint8Array, width: number, height: number, opts?: Record<string, unknown>): void;
    finish(): void;
    bytes(): Uint8Array;
  }
  export function GIFEncoder(): GifEncoder;
  export function quantize(rgba: Uint8ClampedArray | Uint8Array, maxColors: number, opts?: Record<string, unknown>): number[][];
  export function applyPalette(rgba: Uint8ClampedArray | Uint8Array, palette: number[][], format?: string): Uint8Array;
}

declare module 'jsbarcode' {
  const JsBarcode: (
    element: SVGElement | HTMLCanvasElement | string,
    data: string,
    options?: Record<string, unknown>
  ) => void;
  export default JsBarcode;
}

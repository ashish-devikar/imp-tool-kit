import SparkMD5 from 'spark-md5';

export function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Time-ordered UUIDv7 per RFC 9562 */
export function generateUuidV7(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const ts = BigInt(Date.now());
  bytes[0] = Number((ts >> 40n) & 0xffn);
  bytes[1] = Number((ts >> 32n) & 0xffn);
  bytes[2] = Number((ts >> 24n) & 0xffn);
  bytes[3] = Number((ts >> 16n) & 0xffn);
  bytes[4] = Number((ts >> 8n) & 0xffn);
  bytes[5] = Number(ts & 0xffn);
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export interface PasswordOptions {
  length: number;
  upper: boolean;
  lower: boolean;
  digits: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
}

export function generatePassword(opts: PasswordOptions): { password: string; entropyBits: number; strength: string } {
  let upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let lower = 'abcdefghijklmnopqrstuvwxyz';
  let digits = '0123456789';
  const symbols = '!@#$%^&*()_+-=[]{}|;:,.<>?';
  if (opts.excludeAmbiguous) {
    upper = upper.replace(/[IO]/g, '');
    lower = lower.replace(/[lo]/g, '');
    digits = digits.replace(/[01]/g, '');
  }
  let pool = '';
  if (opts.upper) pool += upper;
  if (opts.lower) pool += lower;
  if (opts.digits) pool += digits;
  if (opts.symbols) pool += symbols;
  if (!pool) pool = lower + digits;

  const len = Math.max(4, Math.min(128, opts.length));
  const arr = new Uint32Array(len);
  crypto.getRandomValues(arr);
  const chars = Array.from(arr, (n) => pool[n % pool.length]);
  const entropyBits = Math.round(len * Math.log2(pool.length));
  const strength =
    entropyBits >= 96 ? 'Very Strong' : entropyBits >= 64 ? 'Strong' : entropyBits >= 44 ? 'Moderate' : 'Weak';
  return { password: chars.join(''), entropyBits, strength };
}

function bufferToHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashBufferAll(buffer: ArrayBuffer): Promise<{
  md5: string;
  sha1: string;
  sha256: string;
  sha384: string;
  sha512: string;
}> {
  const md5 = SparkMD5.ArrayBuffer.hash(buffer);
  const [sha1, sha256, sha384, sha512] = await Promise.all([
    crypto.subtle.digest('SHA-1', buffer).then(bufferToHex),
    crypto.subtle.digest('SHA-256', buffer).then(bufferToHex),
    crypto.subtle.digest('SHA-384', buffer).then(bufferToHex),
    crypto.subtle.digest('SHA-512', buffer).then(bufferToHex),
  ]);
  return { md5, sha1, sha256, sha384, sha512 };
}

export async function hashTextSha256(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return bufferToHex(digest);
}

export function hashTextMd5(text: string): string {
  return SparkMD5.hash(text);
}

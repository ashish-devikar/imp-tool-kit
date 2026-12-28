import { minify as terserMinify } from 'terser';

export interface ValidationResult {
  valid: boolean;
  message: string;
  line?: number;
  column?: number;
  stats?: Record<string, string | number>;
}

function sortObjectKeys(val: unknown): unknown {
  if (Array.isArray(val)) return val.map(sortObjectKeys);
  if (val && typeof val === 'object') {
    const sorted: Record<string, unknown> = {};
    for (const k of Object.keys(val as Record<string, unknown>).sort()) {
      sorted[k] = sortObjectKeys((val as Record<string, unknown>)[k]);
    }
    return sorted;
  }
  return val;
}

function jsonDepth(val: unknown): number {
  if (!val || typeof val !== 'object') return 0;
  const children = Array.isArray(val) ? val : Object.values(val as Record<string, unknown>);
  if (children.length === 0) return 1;
  return 1 + Math.max(...children.map(jsonDepth));
}

function jsonKeyCount(val: unknown): number {
  if (!val || typeof val !== 'object') return 0;
  if (Array.isArray(val)) return val.reduce((s, x) => s + jsonKeyCount(x), 0);
  const obj = val as Record<string, unknown>;
  return Object.keys(obj).length + Object.values(obj).reduce((s: number, x) => s + jsonKeyCount(x), 0);
}

export function formatJson(input: string, indent: number | '\t' = 2, sortKeys = false): string {
  const parsed = JSON.parse(input);
  const normalized = sortKeys ? sortObjectKeys(parsed) : parsed;
  return JSON.stringify(normalized, null, indent);
}

export function minifyJson(input: string): string {
  return JSON.stringify(JSON.parse(input));
}

export function validateJson(input: string): ValidationResult {
  if (!input.trim()) return { valid: false, message: 'Input is empty.' };
  try {
    const parsed = JSON.parse(input);
    const type = Array.isArray(parsed) ? 'Array' : parsed === null ? 'Null' : typeof parsed;
    return {
      valid: true,
      message: 'Valid JSON syntax.',
      stats: {
        'Root Type': type,
        'Max Depth': jsonDepth(parsed),
        'Total Keys': jsonKeyCount(parsed),
        'Bytes': new TextEncoder().encode(input).length,
      },
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const posMatch = msg.match(/position\s+(\d+)/i);
    let line: number | undefined;
    let column: number | undefined;
    if (posMatch) {
      const pos = parseInt(posMatch[1], 10);
      const slice = input.slice(0, pos);
      const lines = slice.split('\n');
      line = lines.length;
      column = lines[lines.length - 1].length + 1;
    }
    return { valid: false, message: msg, line, column };
  }
}

export function validateXml(input: string): ValidationResult {
  if (!input.trim()) return { valid: false, message: 'Input is empty.' };
  if (typeof DOMParser === 'undefined') {
    return { valid: false, message: 'DOMParser unavailable in this environment.' };
  }
  const doc = new DOMParser().parseFromString(input, 'application/xml');
  const err = doc.querySelector('parsererror');
  if (err) {
    return { valid: false, message: err.textContent?.trim() || 'Malformed XML.' };
  }
  const elements = doc.getElementsByTagName('*').length;
  return {
    valid: true,
    message: 'Well-formed XML document.',
    stats: {
      'Root Element': doc.documentElement.tagName,
      'Total Elements': elements,
      'Bytes': new TextEncoder().encode(input).length,
    },
  };
}

export function formatXml(input: string, indentSize = 2): string {
  const check = validateXml(input);
  if (!check.valid) throw new Error(check.message);
  const pad = ' '.repeat(indentSize);
  const tokens = input.trim().replace(/>\s+</g, '><').split(/(?=<)|(?<=>)/).filter(Boolean);
  let level = 0;
  const out: string[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.startsWith('</')) {
      level = Math.max(0, level - 1);
      out.push(pad.repeat(level) + tok);
    } else if (
      tok.startsWith('<') &&
      !tok.startsWith('<?') &&
      !tok.startsWith('<!') &&
      !tok.endsWith('/>')
    ) {
      // Keep simple <tag>text</tag> on one line
      if (tokens[i + 1] && !tokens[i + 1].startsWith('<') && tokens[i + 2]?.startsWith('</')) {
        out.push(pad.repeat(level) + tok + tokens[i + 1].trim() + tokens[i + 2]);
        i += 2;
      } else {
        out.push(pad.repeat(level) + tok);
        level++;
      }
    } else if (tok.startsWith('<')) {
      out.push(pad.repeat(level) + tok);
    } else if (tok.trim()) {
      out.push(pad.repeat(level) + tok.trim());
    }
  }
  return out.join('\n');
}

const VOID_HTML_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

export function formatHtml(input: string, indentSize = 2): string {
  const pad = ' '.repeat(indentSize);
  const tokens = input.replace(/>\s+</g, '><').trim().split(/(?=<)|(?<=>)/).filter(Boolean);
  let level = 0;
  const lines: string[] = [];

  for (const raw of tokens) {
    const tok = raw.trim();
    if (!tok) continue;
    if (tok.startsWith('</')) {
      level = Math.max(0, level - 1);
      lines.push(pad.repeat(level) + tok);
    } else if (tok.startsWith('<!') || tok.startsWith('<?')) {
      lines.push(pad.repeat(level) + tok);
    } else if (tok.startsWith('<')) {
      const m = tok.match(/^<([a-zA-Z0-9-]+)/);
      const tag = m ? m[1].toLowerCase() : '';
      lines.push(pad.repeat(level) + tok);
      if (!tok.endsWith('/>') && !VOID_HTML_TAGS.has(tag)) {
        level++;
      }
    } else {
      lines.push(pad.repeat(level) + tok);
    }
  }
  return lines.join('\n');
}

export function minifyHtml(input: string): string {
  // Preserve <pre>, <script>, <style> contents roughly
  const saved: string[] = [];
  let work = input.replace(/<(pre|script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, (m) => {
    const key = `__IMP_BLOCK_${saved.length}__`;
    saved.push(m);
    return key;
  });
  work = work
    .replace(/<!--(?!\[if)[\s\S]*?-->/g, '')
    .replace(/\s+/g, ' ')
    .replace(/>\s+</g, '><')
    .replace(/\s*=\s*"([^"\s>]+)"/g, '="$1"')
    .trim();
  return work.replace(/__IMP_BLOCK_(\d+)__/g, (_, i) => saved[Number(i)]);
}

export function formatCss(input: string, indentSize = 2): string {
  const pad = ' '.repeat(indentSize);
  let s = input.replace(/\r\n/g, '\n').replace(/\s+/g, ' ').trim();
  let level = 0;
  let out = '';
  let inQuote: string | null = null;

  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQuote) {
      out += ch;
      if (ch === inQuote && s[i - 1] !== '\\') inQuote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inQuote = ch;
      out += ch;
    } else if (ch === '{') {
      out = out.trimEnd() + ' {\n';
      level++;
      out += pad.repeat(level);
    } else if (ch === '}') {
      level = Math.max(0, level - 1);
      out = out.trimEnd() + '\n' + pad.repeat(level) + '}\n';
      if (level === 0) out += '\n';
      else out += pad.repeat(level);
    } else if (ch === ';') {
      out += ';\n' + pad.repeat(level);
    } else {
      out += ch;
    }
  }
  return out.replace(/\n{3,}/g, '\n\n').replace(/[ \t]+\n/g, '\n').trim();
}

export function minifyCss(input: string): string {
  return input
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{}:;,>~])\s*/g, '$1')
    .replace(/;}/g, '}')
    .replace(/([:\s])0(px|em|rem|%|vh|vw)\b/g, '$10')
    .trim();
}

export function formatJsSimple(input: string, indentSize = 2): string {
  const pad = ' '.repeat(indentSize);
  let out = '';
  let level = 0;
  let inStr: string | null = null;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];

    if (inLineComment) {
      out += ch;
      if (ch === '\n') { inLineComment = false; out += pad.repeat(level); }
      continue;
    }
    if (inBlockComment) {
      out += ch;
      if (ch === '*' && next === '/') { out += '/'; i++; inBlockComment = false; }
      continue;
    }
    if (inStr) {
      out += ch;
      if (ch === '\\' && next) { out += next; i++; continue; }
      if (ch === inStr) inStr = null;
      continue;
    }

    if (ch === '/' && next === '/') { inLineComment = true; out += '//'; i++; continue; }
    if (ch === '/' && next === '*') { inBlockComment = true; out += '/*'; i++; continue; }
    if (ch === '"' || ch === "'" || ch === '`') { inStr = ch; out += ch; continue; }

    if (ch === '{') {
      level++;
      out = out.trimEnd() + ' {\n' + pad.repeat(level);
    } else if (ch === '}') {
      level = Math.max(0, level - 1);
      out = out.trimEnd() + '\n' + pad.repeat(level) + '}';
      if (next && next !== ';' && next !== ',' && next !== ')' && next !== '\n') {
        out += '\n' + pad.repeat(level);
      }
    } else if (ch === ';') {
      out += ';\n' + pad.repeat(level);
    } else if (ch === '\n' || ch === '\r') {
      continue;
    } else {
      if (ch === ' ' && (out.endsWith(' ') || out.endsWith('\n') || out.endsWith(pad))) continue;
      out += ch;
    }
  }
  return out.replace(/\n{3,}/g, '\n\n').replace(/[ \t]+\n/g, '\n').trim();
}

export async function minifyJavaScript(input: string, mangle = true): Promise<string> {
  const result = await terserMinify(input, {
    compress: true,
    mangle,
    format: { comments: false },
  });
  if (!result.code) throw new Error('Terser returned empty output.');
  return result.code;
}

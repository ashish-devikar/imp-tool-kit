export type CaseMode =
  | 'upper'
  | 'lower'
  | 'title'
  | 'sentence'
  | 'camel'
  | 'pascal'
  | 'snake'
  | 'kebab'
  | 'constant'
  | 'dot'
  | 'alternating'
  | 'inverse';

function splitWords(text: string): string[] {
  return text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/[_\-./]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function convertTextCase(text: string, mode: CaseMode): string {
  switch (mode) {
    case 'upper':
      return text.toUpperCase();
    case 'lower':
      return text.toLowerCase();
    case 'title':
      return text.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
    case 'sentence':
      return text
        .toLowerCase()
        .replace(/(^\s*[a-z])|([.!?]\s+[a-z])/g, (m) => m.toUpperCase());
    case 'camel': {
      const words = splitWords(text).map((w) => w.toLowerCase());
      return words.map((w, i) => (i === 0 ? w : w[0].toUpperCase() + w.slice(1))).join('');
    }
    case 'pascal':
      return splitWords(text)
        .map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase())
        .join('');
    case 'snake':
      return splitWords(text).map((w) => w.toLowerCase()).join('_');
    case 'kebab':
      return splitWords(text).map((w) => w.toLowerCase()).join('-');
    case 'constant':
      return splitWords(text).map((w) => w.toUpperCase()).join('_');
    case 'dot':
      return splitWords(text).map((w) => w.toLowerCase()).join('.');
    case 'alternating':
      return text
        .split('')
        .map((c, i) => (i % 2 === 0 ? c.toLowerCase() : c.toUpperCase()))
        .join('');
    case 'inverse':
      return text
        .split('')
        .map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()))
        .join('');
  }
}

export interface TextStats {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  bytesUtf8: number;
  letters: number;
  digits: number;
  spaces: number;
  punctuation: number;
  readingTimeMin: number;
  speakingTimeMin: number;
  topKeywords: Array<{ word: string; count: number; pct: number }>;
}

const STOPWORDS = new Set(['the', 'and', 'for', 'that', 'this', 'with', 'you', 'your', 'are', 'was', 'were', 'from', 'have', 'has', 'had', 'not', 'but', 'can', 'will', 'all', 'its', 'our', 'their', 'they', 'them', 'been', 'into', 'about', 'more', 'also', 'when', 'which', 'would', 'there', 'what']);

export function analyzeText(text: string): TextStats {
  const trimmed = text.trim();
  const wordList = trimmed ? trimmed.split(/\s+/).filter(Boolean) : [];
  const words = wordList.length;
  const characters = Array.from(text).length;
  const charactersNoSpaces = Array.from(text.replace(/\s+/g, '')).length;
  const sentences = trimmed ? trimmed.split(/[.!?]+/).filter((s) => s.trim().length > 0).length : 0;
  const paragraphs = trimmed ? trimmed.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length : 0;
  const lines = text ? text.split(/\r?\n/).length : 0;
  const bytesUtf8 = new TextEncoder().encode(text).length;

  let letters = 0, digits = 0, spaces = 0, punctuation = 0;
  for (const ch of text) {
    if (/\p{L}/u.test(ch)) letters++;
    else if (/\d/.test(ch)) digits++;
    else if (/\s/.test(ch)) spaces++;
    else punctuation++;
  }

  const freq = new Map<string, number>();
  for (const w of wordList) {
    const clean = w.toLowerCase().replace(/[^a-z0-9'-]/g, '');
    if (clean.length >= 3 && !STOPWORDS.has(clean)) {
      freq.set(clean, (freq.get(clean) ?? 0) + 1);
    }
  }
  const topKeywords = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([word, count]) => ({
      word,
      count,
      pct: words > 0 ? Math.round((count / words) * 1000) / 10 : 0,
    }));

  return {
    words,
    characters,
    charactersNoSpaces,
    sentences,
    paragraphs,
    lines,
    bytesUtf8,
    letters,
    digits,
    spaces,
    punctuation,
    readingTimeMin: Math.max(words ? 1 : 0, Math.ceil(words / 225)),
    speakingTimeMin: Math.max(words ? 1 : 0, Math.ceil(words / 135)),
    topKeywords,
  };
}

const LOREM_WORDS = [
  'lorem', 'ipsum', 'dolor', 'sit', 'amet', 'consectetur', 'adipiscing', 'elit', 'sed', 'do',
  'eiusmod', 'tempor', 'incididunt', 'ut', 'labore', 'et', 'dolore', 'magna', 'aliqua', 'enim',
  'ad', 'minim', 'veniam', 'quis', 'nostrud', 'exercitation', 'ullamco', 'laboris', 'nisi',
  'aliquip', 'ex', 'ea', 'commodo', 'consequat', 'duis', 'aute', 'irure', 'in', 'reprehenderit',
  'voluptate', 'velit', 'esse', 'cillum', 'fugiat', 'nulla', 'pariatur', 'excepteur', 'sint',
  'occaecat', 'cupidatat', 'non', 'proident', 'sunt', 'culpa', 'qui', 'officia', 'deserunt',
  'mollit', 'anim', 'id', 'est', 'laborum', 'vitae', 'turpis', 'massa', 'elementum', 'sagittis',
  'nunc', 'faucibus', 'ornare', 'suspendisse', 'potenti', 'facilisi', 'mauris', 'cursus', 'mattis',
];

export function generateLoremIpsum(count: number, unit: 'paragraphs' | 'sentences' | 'words', htmlWrap = false): string {
  const n = Math.max(1, Math.min(200, Math.round(count)));
  const pickWord = (i: number) => LOREM_WORDS[i % LOREM_WORDS.length];
  const makeSentence = (startIdx: number, len = 12) => {
    const ws = Array.from({ length: len }, (_, j) => pickWord(startIdx + j));
    ws[0] = ws[0][0].toUpperCase() + ws[0].slice(1);
    return ws.join(' ') + '.';
  };

  if (unit === 'words') {
    const text = Array.from({ length: n }, (_, i) => pickWord(i)).join(' ');
    return htmlWrap ? `<p>${text}</p>` : text;
  }
  if (unit === 'sentences') {
    const text = Array.from({ length: n }, (_, i) => makeSentence(i * 11, 9 + (i % 7))).join(' ');
    return htmlWrap ? `<p>${text}</p>` : text;
  }
  const paragraphs = Array.from({ length: n }, (_, p) =>
    Array.from({ length: 4 + (p % 3) }, (_, s) => makeSentence(p * 37 + s * 13, 8 + ((p + s) % 8))).join(' ')
  );
  return htmlWrap ? paragraphs.map((p) => `<p>${p}</p>`).join('\n\n') : paragraphs.join('\n\n');
}

export function encodeBase64Utf8(str: string, urlSafe = false): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  let out = btoa(bin);
  if (urlSafe) out = out.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return out;
}

export function decodeBase64Utf8(b64: string): string {
  let normalized = b64.trim().replace(/-/g, '+').replace(/_/g, '/');
  while (normalized.length % 4 !== 0) normalized += '=';
  const bin = atob(normalized);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

const ENTITY_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function encodeHtmlEntities(str: string, numericAll = false): string {
  if (numericAll) {
    return Array.from(str)
      .map((ch) => {
        const code = ch.codePointAt(0)!;
        return code > 127 || ENTITY_MAP[ch] ? `&#${code};` : ch;
      })
      .join('');
  }
  return str.replace(/[&<>"']/g, (ch) => ENTITY_MAP[ch] || ch);
}

export function decodeHtmlEntities(str: string): string {
  if (typeof document !== 'undefined') {
    const el = document.createElement('textarea');
    el.innerHTML = str;
    return el.value;
  }
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(parseInt(n, 10)));
}

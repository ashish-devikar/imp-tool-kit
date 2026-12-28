const VOID_HTML_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

const RAW_TEXT_TAGS = new Set(['script', 'style', 'pre', 'textarea']);

export type IndentOption = '2' | '4' | 'tab';

function getIndentString(option: IndentOption): string {
  if (option === 'tab') return '\t';
  if (option === '4') return '    ';
  return '  ';
}

/**
 * Formats HTML with configurable indentation (2 spaces, 4 spaces, or tab)
 * while preserving <pre>, <script>, <style>, and <textarea> blocks verbatim.
 */
export function beautifyHtml(input: string, indent: IndentOption = '2'): string {
  const src = input.trim();
  if (!src) return '';

  const saved: string[] = [];
  const placeholder = (idx: number) => `<!--__IMP_RAW_${idx}__-->`;

  const shielded = src.replace(/<(pre|script|style|textarea)\b[^>]*>[\s\S]*?<\/\1>/gi, (match) => {
    const idx = saved.length;
    saved.push(match);
    return placeholder(idx);
  });

  const pad = getIndentString(indent);
  const tokens = shielded
    .replace(/>\s+</g, '><')
    .split(/(<!--[\s\S]*?-->|<[^>]+>)/g)
    .filter((t) => t.length > 0);

  let level = 0;
  const lines: string[] = [];

  for (const rawTok of tokens) {
    const tok = rawTok.trim();
    if (!tok) continue;

    if (tok.startsWith('<!--')) {
      const m = tok.match(/^<!--__IMP_RAW_(\d+)__-->$/);
      if (m) {
        const block = saved[Number(m[1])];
        lines.push(pad.repeat(level) + block);
      } else {
        lines.push(pad.repeat(level) + tok);
      }
      continue;
    }

    if (tok.startsWith('</')) {
      level = Math.max(0, level - 1);
      lines.push(pad.repeat(level) + tok);
      continue;
    }

    if (tok.startsWith('<!') || tok.startsWith('<?')) {
      lines.push(pad.repeat(level) + tok);
      continue;
    }

    if (tok.startsWith('<')) {
      const tagMatch = tok.match(/^<([a-zA-Z0-9:-]+)/);
      const tag = tagMatch ? tagMatch[1].toLowerCase() : '';
      const selfClosing = tok.endsWith('/>') || VOID_HTML_TAGS.has(tag);
      lines.push(pad.repeat(level) + tok);
      if (!selfClosing && !RAW_TEXT_TAGS.has(tag)) {
        level++;
      }
      continue;
    }

    lines.push(pad.repeat(level) + tok.replace(/\s+/g, ' '));
  }

  return lines.join('\n');
}

export interface HtmlIssue {
  severity: 'error' | 'warning' | 'info';
  message: string;
}

/**
 * Lightweight browser-side HTML structure & syntax validator.
 * Checks balanced tags, duplicate IDs, missing doctype/title/alt, and inline scripts.
 */
export function validateHtmlStructure(input: string): HtmlIssue[] {
  const src = input.trim();
  if (!src) return [];

  const issues: HtmlIssue[] = [];

  // Strip comments and raw-text bodies before tag balance scan
  const stripped = src
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|pre|textarea)\b([^>]*)>[\s\S]*?<\/\1>/gi, '<$1$2></$1>');

  const tagRe = /<\/?([a-zA-Z][a-zA-Z0-9:-]*)([^>]*)>/g;
  const stack: string[] = [];
  const ids = new Map<string, number>();

  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(stripped)) !== null) {
    const full = m[0];
    const tag = m[1].toLowerCase();
    const attrs = m[2] || '';

    if (full.startsWith('</')) {
      if (VOID_HTML_TAGS.has(tag)) {
        issues.push({ severity: 'warning', message: `Void tag <${tag}> does not need a closing </${tag}> tag.` });
        continue;
      }
      const last = stack[stack.length - 1];
      if (last === tag) {
        stack.pop();
      } else {
        const idx = stack.lastIndexOf(tag);
        if (idx === -1) {
          issues.push({ severity: 'error', message: `Unexpected closing tag </${tag}> with no matching opening tag.` });
        } else {
          const unclosed = stack.slice(idx + 1).reverse().join(', ');
          issues.push({ severity: 'error', message: `Closing </${tag}> found before closing: ${unclosed}.` });
          stack.splice(idx);
        }
      }
      continue;
    }

    const selfClosing = full.endsWith('/>') || VOID_HTML_TAGS.has(tag);

    // Track duplicate IDs
    const idMatch = attrs.match(/\bid\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s"'=<>`]+))/i);
    if (idMatch) {
      const idVal = idMatch[1] ?? idMatch[2] ?? idMatch[3];
      ids.set(idVal, (ids.get(idVal) ?? 0) + 1);
    }

    // Warn on <img> missing alt
    if (tag === 'img' && !/\balt\s*=/i.test(attrs)) {
      issues.push({ severity: 'warning', message: '<img> element is missing an "alt" attribute for accessibility.' });
    }

    // Warn on unclosed attribute quote heuristic
    const dq = (attrs.match(/"/g) ?? []).length;
    if (dq % 2 !== 0) {
      issues.push({ severity: 'error', message: `Possible unclosed double quote in <${tag}> attributes.` });
    }

    if (!selfClosing) {
      stack.push(tag);
    }
  }

  for (const openTag of stack.reverse()) {
    issues.push({ severity: 'error', message: `Unclosed tag <${openTag}>.` });
  }

  for (const [idVal, count] of ids.entries()) {
    if (count > 1) {
      issues.push({ severity: 'warning', message: `Duplicate id="${idVal}" appears ${count} times.` });
    }
  }

  if (/<html\b/i.test(src) && !/<!doctype\s+html>/i.test(src)) {
    issues.push({ severity: 'warning', message: 'Full HTML document is missing <!DOCTYPE html> declaration.' });
  }
  if (/<head\b/i.test(src) && !/<title\b/i.test(src)) {
    issues.push({ severity: 'info', message: '<head> section does not contain a <title> tag.' });
  }
  if (/<script\b/i.test(src)) {
    issues.push({ severity: 'info', message: '<script> tags detected — scripts are blocked inside the sandboxed live preview.' });
  }

  return issues.slice(0, 50);
}

export interface HtmlHighlightToken {
  type: 'comment' | 'doctype' | 'tagBracket' | 'tagName' | 'attrName' | 'attrValue' | 'text';
  value: string;
}

/**
 * Pure safe tokenizer for React-rendered HTML syntax highlighting (no dangerouslySetInnerHTML).
 */
export function tokenizeHtmlForHighlight(code: string): HtmlHighlightToken[] {
  const tokens: HtmlHighlightToken[] = [];
  const re = /(<!--[\s\S]*?-->|<!DOCTYPE[^>]*>|<\/?[a-zA-Z][a-zA-Z0-9:-]*(?:\s+[^<>]*?)?\/?>)/gi;
  let lastIndex = 0;
  let m: RegExpExecArray | null;

  while ((m = re.exec(code)) !== null) {
    if (m.index > lastIndex) {
      tokens.push({ type: 'text', value: code.slice(lastIndex, m.index) });
    }
    const raw = m[0];
    if (raw.startsWith('<!--')) {
      tokens.push({ type: 'comment', value: raw });
    } else if (/^<!doctype/i.test(raw)) {
      tokens.push({ type: 'doctype', value: raw });
    } else {
      const openMatch = raw.match(/^(<\/?)([a-zA-Z][a-zA-Z0-9:-]*)([\s\S]*?)(\/?>)$/);
      if (!openMatch) {
        tokens.push({ type: 'tagBracket', value: raw });
      } else {
        tokens.push({ type: 'tagBracket', value: openMatch[1] });
        tokens.push({ type: 'tagName', value: openMatch[2] });
        const attrPart = openMatch[3];
        if (attrPart) {
          const attrRe = /(\s+)([a-zA-Z_:][a-zA-Z0-9_.:-]*)(\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?/g;
          let aLast = 0;
          let am: RegExpExecArray | null;
          while ((am = attrRe.exec(attrPart)) !== null) {
            if (am.index > aLast) {
              tokens.push({ type: 'text', value: attrPart.slice(aLast, am.index) });
            }
            tokens.push({ type: 'text', value: am[1] });
            tokens.push({ type: 'attrName', value: am[2] });
            if (am[3]) {
              tokens.push({ type: 'attrValue', value: am[3] });
            }
            aLast = am.index + am[0].length;
          }
          if (aLast < attrPart.length) {
            tokens.push({ type: 'text', value: attrPart.slice(aLast) });
          }
        }
        tokens.push({ type: 'tagBracket', value: openMatch[4] });
      }
    }
    lastIndex = m.index + raw.length;
  }

  if (lastIndex < code.length) {
    tokens.push({ type: 'text', value: code.slice(lastIndex) });
  }
  return tokens;
}

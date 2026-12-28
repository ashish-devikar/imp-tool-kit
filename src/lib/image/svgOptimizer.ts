export interface SvgOptimizeOptions {
  removeComments: boolean;
  removeMetadata: boolean;
  removeEditorAttrs: boolean;
  removeEmptyGroups: boolean;
  removeHiddenElements: boolean;
  minifyStyles: boolean;
  roundDecimals: boolean;
  precision: number;
  pretty: boolean;
}

export const DEFAULT_SVG_OPTIONS: SvgOptimizeOptions = {
  removeComments: true,
  removeMetadata: true,
  removeEditorAttrs: true,
  removeEmptyGroups: true,
  removeHiddenElements: false,
  minifyStyles: true,
  roundDecimals: true,
  precision: 2,
  pretty: false,
};

const EDITOR_PREFIXES = ['inkscape:', 'sodipodi:', 'sketch:', 'serif:', 'i:', 'adobe:', 'xmlns:inkscape', 'xmlns:sodipodi', 'xmlns:sketch', 'xmlns:serif', 'xmlns:i', 'xmlns:dc', 'xmlns:cc', 'xmlns:rdf', 'data-name'];
const METADATA_TAGS = new Set(['metadata', 'title', 'desc', 'namedview', 'pgf']);

function roundNumbersInString(str: string, precision: number): string {
  const factor = Math.pow(10, precision);
  return str.replace(/-?\d+\.\d+/g, (num) => {
    const val = Math.round(parseFloat(num) * factor) / factor;
    return String(val);
  });
}

function optimizeNode(el: Element, opts: SvgOptimizeOptions): void {
  // Remove metadata/editor children
  const children = Array.from(el.childNodes);
  for (const child of children) {
    if (child.nodeType === Node.COMMENT_NODE) {
      if (opts.removeComments) {
        el.removeChild(child);
      }
      continue;
    }
    if (child.nodeType === Node.ELEMENT_NODE) {
      const childEl = child as Element;
      const localName = childEl.localName?.toLowerCase() ?? '';
      const tagName = childEl.tagName?.toLowerCase() ?? '';

      if (opts.removeMetadata && (METADATA_TAGS.has(localName) || tagName.startsWith('sodipodi:') || tagName.startsWith('inkscape:'))) {
        el.removeChild(childEl);
        continue;
      }

      if (opts.removeHiddenElements) {
        const display = childEl.getAttribute('display');
        const visibility = childEl.getAttribute('visibility');
        if (display === 'none' || visibility === 'hidden') {
          el.removeChild(childEl);
          continue;
        }
      }

      optimizeNode(childEl, opts);

      if (opts.removeEmptyGroups && (localName === 'g' || localName === 'defs')) {
        if (childEl.children.length === 0 && !childEl.textContent?.trim()) {
          el.removeChild(childEl);
          continue;
        }
      }
    }
  }

  // Strip editor attributes & round coordinates
  for (const attr of Array.from(el.attributes)) {
    const name = attr.name;
    const lower = name.toLowerCase();
    if (opts.removeEditorAttrs && EDITOR_PREFIXES.some((p) => lower === p || lower.startsWith(p))) {
      el.removeAttribute(name);
      continue;
    }
    if (lower === 'style' && opts.minifyStyles) {
      const minified = attr.value
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\s*:\s*/g, ':')
        .replace(/\s*;\s*/g, ';')
        .replace(/;+$/g, '')
        .trim();
      if (!minified) el.removeAttribute('style');
      else el.setAttribute('style', minified);
      continue;
    }
    if (
      opts.roundDecimals &&
      (lower === 'd' || lower === 'points' || lower === 'transform' || lower === 'x' || lower === 'y' || lower === 'x1' || lower === 'y1' || lower === 'x2' || lower === 'y2' || lower === 'cx' || lower === 'cy' || lower === 'r' || lower === 'rx' || lower === 'ry' || lower === 'width' || lower === 'height' || lower === 'stroke-width' || lower === 'viewbox')
    ) {
      el.setAttribute(name, roundNumbersInString(attr.value, opts.precision));
    }
  }

  if (el.localName?.toLowerCase() === 'style' && opts.minifyStyles && el.textContent) {
    el.textContent = el.textContent
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\s+/g, ' ')
      .replace(/\s*([{}:;,])\s*/g, '$1')
      .replace(/;}/g, '}')
      .trim();
  }
}

export function optimizeSvgString(input: string, opts: Partial<SvgOptimizeOptions> = {}): {
  output: string;
  originalBytes: number;
  optimizedBytes: number;
  savedPercent: number;
} {
  const options: SvgOptimizeOptions = { ...DEFAULT_SVG_OPTIONS, ...opts };
  const originalBytes = new TextEncoder().encode(input).length;

  let cleaned = input.trim();
  // Remove XML prolog / DOCTYPE
  cleaned = cleaned.replace(/<\?xml[\s\S]*?\?>/gi, '').replace(/<!DOCTYPE[\s\S]*?>/gi, '').trim();

  if (typeof DOMParser !== 'undefined' && typeof XMLSerializer !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(cleaned, 'image/svg+xml');
    const parseErr = doc.querySelector('parsererror');
    if (parseErr) {
      throw new Error('Invalid SVG markup: could not parse XML.');
    }
    const root = doc.documentElement;
    if (!root || root.localName.toLowerCase() !== 'svg') {
      throw new Error('Input does not contain a root <svg> element.');
    }
    optimizeNode(root, options);
    let serialized = new XMLSerializer().serializeToString(root);
    // Clean redundant whitespace
    serialized = serialized
      .replace(/\s{2,}/g, ' ')
      .replace(/>\s+</g, options.pretty ? '>\n<' : '><')
      .replace(/\s+\/>/g, '/>')
      .trim();

    if (options.pretty) {
      serialized = prettyPrintXmlSimple(serialized);
    }

    const optimizedBytes = new TextEncoder().encode(serialized).length;
    const savedPercent = originalBytes > 0 ? ((originalBytes - optimizedBytes) / originalBytes) * 100 : 0;
    return { output: serialized, originalBytes, optimizedBytes, savedPercent };
  }

  // Fallback regex path
  if (options.removeComments) cleaned = cleaned.replace(/<!--[\s\S]*?-->/g, '');
  if (options.removeMetadata) cleaned = cleaned.replace(/<metadata[\s\S]*?<\/metadata>/gi, '');
  if (!options.pretty) cleaned = cleaned.replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ');
  const optimizedBytes = new TextEncoder().encode(cleaned).length;
  return {
    output: cleaned,
    originalBytes,
    optimizedBytes,
    savedPercent: originalBytes > 0 ? ((originalBytes - optimizedBytes) / originalBytes) * 100 : 0,
  };
}

function prettyPrintXmlSimple(xml: string): string {
  const tokens = xml.replace(/>\s*</g, '><').split(/(?=<)|(?<=>)/).filter(Boolean);
  let indent = 0;
  const lines: string[] = [];
  for (const tok of tokens) {
    if (tok.startsWith('</')) {
      indent = Math.max(0, indent - 1);
      lines.push(`${'  '.repeat(indent)}${tok}`);
    } else if (tok.startsWith('<') && !tok.endsWith('/>') && !tok.startsWith('<!') && !tok.startsWith('<?')) {
      lines.push(`${'  '.repeat(indent)}${tok}`);
      indent++;
    } else if (tok.startsWith('<')) {
      lines.push(`${'  '.repeat(indent)}${tok}`);
    } else if (tok.trim()) {
      lines.push(`${'  '.repeat(indent)}${tok.trim()}`);
    }
  }
  return lines.join('\n');
}

import Papa from 'papaparse';

export type DuplicateMode = 'lines' | 'words' | 'emails' | 'urls' | 'csv';

export interface DuplicateRemoverOptions {
  caseSensitive: boolean;
  ignoreEdgeSpaces: boolean;
  removeEmpty: boolean;
  trimExtraSpaces: boolean;
  preserveCsvHeader: boolean;
}

export interface DuplicateRemoverResult {
  output: string;
  totalCount: number;
  uniqueCount: number;
  removedCount: number;
  removedItems: string[];
}

function normalizeExtraSpaces(s: string): string {
  return s.replace(/\t+/g, ' ').replace(/ {2,}/g, ' ');
}

function makeKey(value: string, opts: DuplicateRemoverOptions): string {
  let k = value;
  if (opts.trimExtraSpaces) k = normalizeExtraSpaces(k);
  if (opts.ignoreEdgeSpaces) k = k.trim();
  if (!opts.caseSensitive) k = k.toLowerCase();
  return k;
}

export function runDuplicateRemover(
  input: string,
  mode: DuplicateMode,
  options: Partial<DuplicateRemoverOptions> = {}
): DuplicateRemoverResult {
  const opts: DuplicateRemoverOptions = {
    caseSensitive: false,
    ignoreEdgeSpaces: true,
    removeEmpty: true,
    trimExtraSpaces: false,
    preserveCsvHeader: true,
    ...options,
  };

  if (!input.trim() && mode !== 'lines') {
    return { output: '', totalCount: 0, uniqueCount: 0, removedCount: 0, removedItems: [] };
  }

  if (mode === 'lines') {
    const rawLines = input.split(/\r?\n/);
    const seen = new Set<string>();
    const kept: string[] = [];
    const removedItems: string[] = [];
    let totalCount = 0;

    for (const rawLine of rawLines) {
      let line = opts.trimExtraSpaces ? normalizeExtraSpaces(rawLine) : rawLine;
      if (opts.ignoreEdgeSpaces) line = line.trim();
      if (opts.removeEmpty && line.trim() === '') {
        continue;
      }
      totalCount++;
      const key = makeKey(line, opts);
      if (seen.has(key)) {
        removedItems.push(line);
        continue;
      }
      seen.add(key);
      kept.push(line);
    }

    return {
      output: kept.join('\n'),
      totalCount,
      uniqueCount: kept.length,
      removedCount: removedItems.length,
      removedItems,
    };
  }

  if (mode === 'words') {
    const matches = input.match(/[^\s,;|()[\]{}"']+/g) ?? [];
    const seen = new Set<string>();
    const kept: string[] = [];
    const removedItems: string[] = [];

    for (const w of matches) {
      const cleaned = opts.ignoreEdgeSpaces ? w.trim() : w;
      if (!cleaned) continue;
      const key = opts.caseSensitive ? cleaned : cleaned.toLowerCase();
      if (seen.has(key)) {
        removedItems.push(cleaned);
        continue;
      }
      seen.add(key);
      kept.push(cleaned);
    }

    return {
      output: kept.join(' '),
      totalCount: matches.length,
      uniqueCount: kept.length,
      removedCount: removedItems.length,
      removedItems,
    };
  }

  if (mode === 'emails') {
    const emailRe = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
    const matches = input.match(emailRe) ?? [];
    const seen = new Set<string>();
    const kept: string[] = [];
    const removedItems: string[] = [];

    for (const raw of matches) {
      const item = opts.ignoreEdgeSpaces ? raw.trim() : raw;
      const key = opts.caseSensitive ? item : item.toLowerCase();
      if (seen.has(key)) {
        removedItems.push(item);
        continue;
      }
      seen.add(key);
      kept.push(item);
    }

    return {
      output: kept.join('\n'),
      totalCount: matches.length,
      uniqueCount: kept.length,
      removedCount: removedItems.length,
      removedItems,
    };
  }

  if (mode === 'urls') {
    const urlRe = /https?:\/\/[^\s<>"',;)\]]+/gi;
    const matches = input.match(urlRe) ?? [];
    const seen = new Set<string>();
    const kept: string[] = [];
    const removedItems: string[] = [];

    for (const raw of matches) {
      let item = raw.replace(/[.,;!?]+$/, '');
      if (opts.ignoreEdgeSpaces) item = item.trim();
      let key = opts.caseSensitive ? item : item.toLowerCase();
      // Normalize trailing slash for root/path matching
      if (key.endsWith('/') && key.length > 8) key = key.slice(0, -1);
      if (seen.has(key)) {
        removedItems.push(item);
        continue;
      }
      seen.add(key);
      kept.push(item);
    }

    return {
      output: kept.join('\n'),
      totalCount: matches.length,
      uniqueCount: kept.length,
      removedCount: removedItems.length,
      removedItems,
    };
  }

  // CSV row deduplication (RFC-4180 aware via PapaParse)
  const parsed = Papa.parse<string[]>(input.trim(), {
    skipEmptyLines: opts.removeEmpty,
  });
  const rows = parsed.data ?? [];
  if (rows.length === 0) {
    return { output: '', totalCount: 0, uniqueCount: 0, removedCount: 0, removedItems: [] };
  }

  const headerRow = opts.preserveCsvHeader ? rows[0] : null;
  const dataRows = opts.preserveCsvHeader ? rows.slice(1) : rows;
  const seen = new Set<string>();
  const keptRows: string[][] = headerRow ? [headerRow] : [];
  const removedItems: string[] = [];

  for (const row of dataRows) {
    const normCells = row.map((cell) => {
      let c = String(cell ?? '');
      if (opts.trimExtraSpaces) c = normalizeExtraSpaces(c);
      if (opts.ignoreEdgeSpaces) c = c.trim();
      return c;
    });
    const key = normCells.map((c) => (opts.caseSensitive ? c : c.toLowerCase())).join('\u001f');
    if (seen.has(key)) {
      removedItems.push(Papa.unparse([normCells]));
      continue;
    }
    seen.add(key);
    keptRows.push(normCells);
  }

  return {
    output: Papa.unparse(keptRows),
    totalCount: dataRows.length,
    uniqueCount: dataRows.length - removedItems.length,
    removedCount: removedItems.length,
    removedItems,
  };
}

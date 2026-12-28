export type EmailStatus = 'valid' | 'invalid' | 'duplicate';

export interface EmailValidationEntry {
  index: number;
  raw: string;
  normalized: string;
  status: EmailStatus;
  reason: string;
}

export interface EmailValidationSummary {
  entries: EmailValidationEntry[];
  totalEntries: number;
  validCount: number;
  invalidCount: number;
  duplicateCount: number;
  emptyCount: number;
  validEmails: string[];
}

export function validateEmailSyntax(raw: string): { valid: boolean; reason: string } {
  const email = raw.trim();
  if (!email) {
    return { valid: false, reason: 'Empty entry' };
  }
  if (/\s/.test(email)) {
    return { valid: false, reason: 'Contains whitespace characters' };
  }
  const atCount = (email.match(/@/g) ?? []).length;
  if (atCount === 0) {
    return { valid: false, reason: 'Missing "@" symbol' };
  }
  if (atCount > 1) {
    return { valid: false, reason: 'Contains multiple "@" symbols' };
  }

  const [local, domain] = email.split('@');
  if (!local) {
    return { valid: false, reason: 'Missing local part before "@"' };
  }
  if (!domain) {
    return { valid: false, reason: 'Missing domain after "@"' };
  }
  if (local.length > 64) {
    return { valid: false, reason: 'Local part exceeds 64 characters' };
  }
  if (email.length > 254 || domain.length > 253) {
    return { valid: false, reason: 'Address exceeds maximum length (254 chars)' };
  }
  if (local.startsWith('.') || local.endsWith('.')) {
    return { valid: false, reason: 'Local part cannot start or end with "."' };
  }
  if (local.includes('..')) {
    return { valid: false, reason: 'Local part contains consecutive dots ".."' };
  }
  if (!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) {
    return { valid: false, reason: 'Local part contains invalid characters' };
  }
  if (!domain.includes('.')) {
    return { valid: false, reason: 'Domain is missing a dot / top-level domain (e.g. .com)' };
  }
  if (domain.startsWith('.') || domain.endsWith('.')) {
    return { valid: false, reason: 'Domain cannot start or end with "."' };
  }
  if (domain.includes('..')) {
    return { valid: false, reason: 'Domain contains consecutive dots ".."' };
  }

  const labels = domain.split('.');
  for (const label of labels) {
    if (!label) {
      return { valid: false, reason: 'Domain contains an empty label' };
    }
    if (label.length > 63) {
      return { valid: false, reason: `Domain label "${label}" exceeds 63 characters` };
    }
    if (label.startsWith('-') || label.endsWith('-')) {
      return { valid: false, reason: `Domain label "${label}" cannot start or end with "-"` };
    }
    if (!/^[A-Za-z0-9-]+$/.test(label)) {
      return { valid: false, reason: `Domain label "${label}" contains invalid characters` };
    }
  }

  const tld = labels[labels.length - 1];
  if (tld.length < 2 || !/^[A-Za-z]{2,}$/.test(tld)) {
    return { valid: false, reason: `Invalid top-level domain ".${tld}"` };
  }

  return { valid: true, reason: 'Valid email syntax (format only — deliverability not checked)' };
}

/**
 * Parses single or bulk email input separated by newlines, commas, or semicolons.
 * Tracks empty entries, syntax validity, and case-insensitive duplicates.
 */
export function validateBulkEmails(input: string): EmailValidationSummary {
  const rawTokens = input.split(/\r\n|\r|\n|,|;/);
  const entries: EmailValidationEntry[] = [];
  const seen = new Set<string>();

  let validCount = 0;
  let invalidCount = 0;
  let duplicateCount = 0;
  let emptyCount = 0;
  const validEmails: string[] = [];

  rawTokens.forEach((tok, idx) => {
    const trimmed = tok.trim();
    if (!trimmed) {
      // Only count empty entries when user actually provided delimiters/lines around text
      if (input.trim().length > 0) {
        emptyCount++;
      }
      return;
    }

    const normalized = trimmed.toLowerCase();
    const check = validateEmailSyntax(trimmed);

    if (!check.valid) {
      invalidCount++;
      entries.push({
        index: idx + 1,
        raw: trimmed,
        normalized,
        status: 'invalid',
        reason: check.reason,
      });
      return;
    }

    if (seen.has(normalized)) {
      duplicateCount++;
      entries.push({
        index: idx + 1,
        raw: trimmed,
        normalized,
        status: 'duplicate',
        reason: 'Duplicate of an earlier valid email address',
      });
      return;
    }

    seen.add(normalized);
    validCount++;
    validEmails.push(trimmed);
    entries.push({
      index: idx + 1,
      raw: trimmed,
      normalized,
      status: 'valid',
      reason: check.reason,
    });
  });

  return {
    entries,
    totalEntries: entries.length,
    validCount,
    invalidCount,
    duplicateCount,
    emptyCount,
    validEmails,
  };
}

export function formatEmailResultsCsv(entries: EmailValidationEntry[]): string {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const rows = ['Email,Status,Reason'];
  for (const e of entries) {
    rows.push(`${esc(e.raw)},${esc(e.status)},${esc(e.reason)}`);
  }
  return rows.join('\n');
}

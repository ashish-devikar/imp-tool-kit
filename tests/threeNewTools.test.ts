import { describe, expect, it } from 'vitest';
import { formatEmailResultsCsv, validateBulkEmails, validateEmailSyntax } from '@/lib/text/emailValidator';
import { beautifyHtml, tokenizeHtmlForHighlight, validateHtmlStructure } from '@/lib/text/htmlTools';
import { runDuplicateRemover } from '@/lib/text/duplicateRemover';

describe('Email Validator', () => {
  it('accepts valid email syntaxes and rejects malformed addresses', () => {
    expect(validateEmailSyntax('alice@example.com').valid).toBe(true);
    expect(validateEmailSyntax('dev+tag@sub.domain.co.in').valid).toBe(true);

    expect(validateEmailSyntax('missing-at.com').valid).toBe(false);
    expect(validateEmailSyntax('two@@example.com').valid).toBe(false);
    expect(validateEmailSyntax('bad..dots@example.com').valid).toBe(false);
    expect(validateEmailSyntax('trailing.@example.com').valid).toBe(false);
    expect(validateEmailSyntax('user@nodot').valid).toBe(false);
    expect(validateEmailSyntax('user@bad.-domain.com').valid).toBe(false);
    expect(validateEmailSyntax('user@example.c').valid).toBe(false);
    expect(validateEmailSyntax('has space@example.com').valid).toBe(false);
  });

  it('validates bulk lists, detects case-insensitive duplicates, counts empty entries, and exports CSV', () => {
    const res = validateBulkEmails('alice@example.com\nALICE@example.com\nbob@test.org, bad-email\n\ncharlie@ok.io');
    expect(res.totalEntries).toBe(5);
    expect(res.validCount).toBe(3);
    expect(res.duplicateCount).toBe(1);
    expect(res.invalidCount).toBe(1);
    expect(res.emptyCount).toBe(1);
    expect(res.validEmails).toEqual(['alice@example.com', 'bob@test.org', 'charlie@ok.io']);

    const csv = formatEmailResultsCsv(res.entries);
    expect(csv).toContain('Email,Status,Reason');
    expect(csv).toContain('"ALICE@example.com","duplicate"');
  });
});

describe('HTML Formatter, Validator & Highlighter', () => {
  it('formats HTML with 2 spaces, 4 spaces, and tabs while preserving raw blocks and void tags', () => {
    const raw = '<div><br><p>Hi</p><pre>  keep   me\nline2</pre></div>';
    const two = beautifyHtml(raw, '2');
    const four = beautifyHtml(raw, '4');
    const tabs = beautifyHtml(raw, 'tab');

    expect(two).toContain('\n  <br>\n  <p>');
    expect(four).toContain('\n    <br>\n    <p>');
    expect(tabs).toContain('\n\t<br>\n\t<p>');
    expect(two).toContain('  keep   me\nline2');
  });

  it('detects structural HTML issues and safely tokenizes for syntax highlighting', () => {
    const broken = '<html><body><div id="a"><img src="x.png"></div><span id="a"><script>alert(1)</script></body></html>';
    const issues = validateHtmlStructure(broken);
    expect(issues.some((i) => i.severity === 'error' && i.message.includes('span'))).toBe(true);
    expect(issues.some((i) => i.message.includes('Duplicate id="a"'))).toBe(true);
    expect(issues.some((i) => i.message.includes('alt'))).toBe(true);
    expect(issues.some((i) => i.message.includes('DOCTYPE'))).toBe(true);
    expect(issues.some((i) => i.message.includes('scripts are blocked'))).toBe(true);

    const tokens = tokenizeHtmlForHighlight('<a href="https://example.com">Hi</a><!-- note -->');
    expect(tokens.some((t) => t.type === 'tagName' && t.value === 'a')).toBe(true);
    expect(tokens.some((t) => t.type === 'attrName' && t.value === 'href')).toBe(true);
    expect(tokens.some((t) => t.type === 'comment')).toBe(true);
  });
});

describe('Duplicate Remover (all 5 modes)', () => {
  it('deduplicates lines with order preservation and toggles', () => {
    const res = runDuplicateRemover('  Apple  \nbanana\nAPPLE\n\nCherry\nbanana', 'lines', {
      caseSensitive: false,
      ignoreEdgeSpaces: true,
      removeEmpty: true,
    });
    expect(res.output).toBe('Apple\nbanana\nCherry');
    expect(res.totalCount).toBe(5);
    expect(res.uniqueCount).toBe(3);
    expect(res.removedCount).toBe(2);

    const cs = runDuplicateRemover('Apple\napple', 'lines', { caseSensitive: true });
    expect(cs.uniqueCount).toBe(2);
  });

  it('deduplicates words, emails, URLs, and RFC-4180 CSV rows', () => {
    const words = runDuplicateRemover('fast local Fast web local tools', 'words', { caseSensitive: false });
    expect(words.output).toBe('fast local web tools');
    expect(words.removedCount).toBe(2);

    const emails = runDuplicateRemover('a@b.com, C@D.org; A@B.COM\ne@f.io', 'emails', { caseSensitive: false });
    expect(emails.output).toBe('a@b.com\nC@D.org\ne@f.io');
    expect(emails.removedCount).toBe(1);

    const urls = runDuplicateRemover('https://example.com/a/\nhttps://example.com/a\nhttps://example.com/b', 'urls', { caseSensitive: false });
    expect(urls.uniqueCount).toBe(2);
    expect(urls.removedCount).toBe(1);

    const csv = runDuplicateRemover(
      'Name,Email\nAlice,a@example.com\nBob,b@example.com\nalice,a@example.com',
      'csv',
      { preserveCsvHeader: true, caseSensitive: false }
    );
    expect(csv.uniqueCount).toBe(2);
    expect(csv.removedCount).toBe(1);
    expect(csv.output.split(/\r?\n/)[0]).toBe('Name,Email');
  });
});

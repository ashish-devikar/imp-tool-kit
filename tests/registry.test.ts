import { describe, expect, it } from 'vitest';
import { ALL_TOOLS, getToolBySlug, searchTools, suggestToolsForFile } from '@/data/tools';

describe('Tool Registry Integrity', () => {
  it('contains 173 tools across all 13 categories', () => {
    expect(ALL_TOOLS.length).toBe(173);
    const cats = new Set(ALL_TOOLS.map((t) => t.category));
    expect(cats.size).toBe(13);
  });

  it('has unique slugs and valid related tool references', () => {
    const slugs = new Set<string>();
    for (const tool of ALL_TOOLS) {
      expect(slugs.has(tool.slug), `Duplicate slug: ${tool.slug}`).toBe(false);
      slugs.add(tool.slug);
      expect(tool.name.length).toBeGreaterThan(2);
      expect(tool.shortDescription.length).toBeGreaterThan(10);
      expect(tool.howTo.length).toBeGreaterThan(0);
      expect(tool.faqs.length).toBeGreaterThan(0);
    }

    for (const tool of ALL_TOOLS) {
      for (const rel of tool.related) {
        expect(getToolBySlug(rel), `Broken related link "${rel}" in "${tool.slug}"`).toBeDefined();
      }
    }
  });

  it('searches and suggests tools accurately', () => {
    expect(searchTools('compress png').some((t) => t.slug === 'png-compressor')).toBe(true);
    expect(searchTools('merge pdf')[0].slug).toBe('merge-pdf');
    expect(suggestToolsForFile({ name: 'report.pdf', type: 'application/pdf' }).some((t) => t.slug === 'merge-pdf')).toBe(true);
    expect(suggestToolsForFile({ name: 'photo.jpg', type: 'image/jpeg' }).some((t) => t.slug === 'image-compressor')).toBe(true);
  });
});

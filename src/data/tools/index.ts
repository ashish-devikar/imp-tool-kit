import type { CategoryInfo, ToolCategoryId, ToolDefinition } from '@/types/tool';
import { IMAGE_TOOLS } from './imageTools';
import { VIDEO_TOOLS } from './videoTools';
import { GIF_TOOLS } from './gifTools';
import { PDF_TOOLS } from './pdfTools';
import { DOC_TOOLS } from './docTools';
import { DEV_TOOLS } from './devTools';
import { GST_TOOLS } from './gstTools';
import { CALCULATOR_TOOLS } from './calculatorTools';
import { MOUSE_TOOLS } from './mouseTools';
import { AI_TRANSLATE_LANGUAGE_TOOLS } from './languageTools';

export const CATEGORIES: CategoryInfo[] = [
  {
    id: 'image',
    name: 'Image Tools',
    shortName: 'Image',
    description: 'Compress, resize, crop, convert, enhance, upscale, remove backgrounds, strip EXIF, watermark, filter & collage.',
    icon: 'Image',
    accentFrom: '#10b981',
    accentTo: '#06b6d4',
    badgeBg: 'rgba(16, 185, 129, 0.14)',
  },
  {
    id: 'video',
    name: 'Video Tools',
    shortName: 'Video',
    description: 'Compress, convert MP4/WebM, resize, trim, crop, extract MP3/frames/thumbnails, mute, rotate & speed control.',
    icon: 'Video',
    accentFrom: '#f97316',
    accentTo: '#ec4899',
    badgeBg: 'rgba(249, 115, 22, 0.14)',
  },
  {
    id: 'gif',
    name: 'GIF Tools',
    shortName: 'GIF',
    description: 'Compress, resize, crop, optimize, speed/reverse/boomerang, split, extract frames, convert & create GIFs.',
    icon: 'Clapperboard',
    accentFrom: '#a855f7',
    accentTo: '#ec4899',
    badgeBg: 'rgba(168, 85, 247, 0.14)',
  },
  {
    id: 'pdf',
    name: 'PDF Tools',
    shortName: 'PDF',
    description: 'Compress, merge, split, organize, rotate, watermark, number, encrypt, unlock, repair & convert PDFs.',
    icon: 'FileText',
    accentFrom: '#ef4444',
    accentTo: '#f97316',
    badgeBg: 'rgba(239, 68, 68, 0.14)',
  },
  {
    id: 'docs',
    name: 'Documents & Files',
    shortName: 'Docs',
    description: 'DOCX/CSV/XLSX/MD conversions, JSON/XML/HTML/CSS/JS formatters & minifiers, MIME & magic-byte checkers.',
    icon: 'FileCode2',
    accentFrom: '#3b82f6',
    accentTo: '#6366f1',
    badgeBg: 'rgba(59, 130, 246, 0.14)',
  },
  {
    id: 'dev',
    name: 'Developer & Utilities',
    shortName: 'Dev & Utils',
    description: 'QR & barcode tools, UUIDs, passwords, hashes, encoders, colors, CSS generators, units, regex & diff checker.',
    icon: 'Terminal',
    accentFrom: '#6366f1',
    accentTo: '#06b6d4',
    badgeBg: 'rgba(99, 102, 241, 0.14)',
  },
  {
    id: 'gst',
    name: 'GST & Billing',
    shortName: 'GST & Billing',
    description: 'India GST calculator (CGST/SGST/IGST) and local GST billing utility with customers, HSN/SAC, PDF invoices & Excel reports.',
    icon: 'ReceiptIndianRupee',
    accentFrom: '#10b981',
    accentTo: '#14b8a6',
    badgeBg: 'rgba(16, 185, 129, 0.14)',
  },
  {
    id: 'calculators',
    name: 'Calculators',
    shortName: 'Calculators',
    description: 'Basic, scientific, percentage, EMI, SIP/FD/RD, income tax, salary, PF/gratuity, age, date, math, BMI & BMR calculators.',
    icon: 'Calculator',
    accentFrom: '#f59e0b',
    accentTo: '#f97316',
    badgeBg: 'rgba(245, 158, 11, 0.14)',
  },
  {
    id: 'mouse',
    name: 'Mouse & Cursor Tools',
    shortName: 'Mouse Tools',
    description: 'Click counter, button & double-click tester, movement/speed tracker, polling-rate estimator & scroll wheel tester.',
    icon: 'MousePointerClick',
    accentFrom: '#06b6d4',
    accentTo: '#3b82f6',
    badgeBg: 'rgba(6, 182, 212, 0.14)',
  },
  {
    id: 'ai',
    name: 'AI Assistant',
    shortName: 'AI Assistant',
    description: 'ChatGPT-style chat workspace with history, Markdown/code rendering, Local Helper mode & optional /api/chat integration.',
    icon: 'Bot',
    accentFrom: '#8b5cf6',
    accentTo: '#ec4899',
    badgeBg: 'rgba(139, 92, 246, 0.14)',
  },
  {
    id: 'translators',
    name: 'Translators',
    shortName: 'Translators',
    description: '18-language translation studio with verified offline phrasebook, document text loading & optional /api/translate endpoint.',
    icon: 'Languages',
    accentFrom: '#0ea5e9',
    accentTo: '#6366f1',
    badgeBg: 'rgba(14, 165, 233, 0.14)',
  },
  {
    id: 'language',
    name: 'Language Tools',
    shortName: 'Language',
    description: 'Browser-native Text-to-Speech (TTS) and Speech-to-Text (dictation) tools with multilingual BCP-47 support.',
    icon: 'Volume2',
    accentFrom: '#ec4899',
    accentTo: '#f43f5e',
    badgeBg: 'rgba(236, 72, 153, 0.14)',
  },
  {
    id: 'text',
    name: 'Text Utilities',
    shortName: 'Text Utils',
    description: 'Local extractive text summarizer, heuristic grammar/spell checker, line formatter, deduplicator & extra-space cleaner.',
    icon: 'AlignLeft',
    accentFrom: '#64748b',
    accentTo: '#3b82f6',
    badgeBg: 'rgba(100, 116, 139, 0.14)',
  },
];

export const ALL_TOOLS: ToolDefinition[] = [
  ...IMAGE_TOOLS,
  ...VIDEO_TOOLS,
  ...GIF_TOOLS,
  ...PDF_TOOLS,
  ...DOC_TOOLS,
  ...DEV_TOOLS,
  ...GST_TOOLS,
  ...CALCULATOR_TOOLS,
  ...MOUSE_TOOLS,
  ...AI_TRANSLATE_LANGUAGE_TOOLS,
];

const TOOL_MAP = new Map<string, ToolDefinition>(ALL_TOOLS.map((t) => [t.slug, t]));

export function getToolBySlug(slug: string): ToolDefinition | undefined {
  return TOOL_MAP.get(slug);
}

export function getCategoryById(id: string): CategoryInfo | undefined {
  return CATEGORIES.find((c) => c.id === id);
}

export function getToolsByCategory(id: ToolCategoryId): ToolDefinition[] {
  return ALL_TOOLS.filter((t) => t.category === id);
}

export function getPopularTools(limit = 12): ToolDefinition[] {
  return ALL_TOOLS.filter((t) => t.popular).slice(0, limit);
}

export function getRelatedTools(tool: ToolDefinition): ToolDefinition[] {
  return tool.related
    .map((slug) => TOOL_MAP.get(slug))
    .filter((t): t is ToolDefinition => Boolean(t));
}

export function searchTools(query: string, category?: ToolCategoryId | 'all'): ToolDefinition[] {
  const q = query.trim().toLowerCase();
  const base = category && category !== 'all' ? getToolsByCategory(category) : ALL_TOOLS;
  if (!q) return base;
  const terms = q.split(/\s+/).filter(Boolean);
  return base
    .map((tool) => {
      const hay = `${tool.name} ${tool.slug} ${tool.shortDescription} ${tool.keywords.join(' ')} ${tool.category}`.toLowerCase();
      let score = 0;
      for (const term of terms) {
        if (!hay.includes(term)) return null;
        if (tool.name.toLowerCase().includes(term)) score += 10;
        if (tool.name.toLowerCase().startsWith(term)) score += 8;
        if (tool.keywords.some((k) => k.toLowerCase() === term)) score += 6;
        if (tool.slug.includes(term)) score += 4;
        score += 1;
      }
      return { tool, score };
    })
    .filter((x): x is { tool: ToolDefinition; score: number } => Boolean(x))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.tool);
}

export function suggestToolsForFile(file: { name: string; type: string }): ToolDefinition[] {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const mime = file.type.toLowerCase();

  let slugs: string[] = [];
  if (ext === 'svg' || mime === 'image/svg+xml') {
    slugs = ['svg-optimizer', 'image-to-png', 'image-to-base64', 'file-metadata-viewer'];
  } else if (ext === 'gif' || mime === 'image/gif') {
    slugs = ['gif-compressor', 'gif-resizer', 'gif-to-mp4', 'gif-frame-extractor', 'gif-speed-controller'];
  } else if (mime.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'avif', 'bmp'].includes(ext)) {
    slugs = ['image-compressor', 'image-resizer', 'image-format-converter', 'cinematic-video-creator', 'image-background-remover', 'image-cropper'];
  } else if (mime.startsWith('audio/') || ['mp3', 'wav', 'm4a', 'ogg', 'aac'].includes(ext)) {
    slugs = ['cinematic-video-creator', 'file-metadata-viewer', 'file-hash-generator'];
  } else if (mime.startsWith('video/') || ['mp4', 'webm', 'mov', 'avi', 'mkv'].includes(ext)) {
    slugs = ['video-compressor', 'video-to-gif', 'video-trimmer', 'video-to-mp3', 'video-thumbnail-extractor', 'video-muter'];
  } else if (ext === 'pdf' || mime === 'application/pdf') {
    slugs = ['pdf-compressor', 'merge-pdf', 'split-pdf', 'pdf-to-jpg', 'pdf-to-word', 'pdf-page-organizer', 'protect-pdf'];
  } else if (ext === 'docx') {
    slugs = ['docx-to-pdf', 'docx-to-txt', 'file-metadata-viewer'];
  } else if (ext === 'csv' || ext === 'tsv') {
    slugs = ['csv-to-xlsx', 'file-metadata-viewer'];
  } else if (ext === 'xlsx' || ext === 'xls') {
    slugs = ['xlsx-to-csv', 'file-metadata-viewer'];
  } else if (ext === 'json') {
    slugs = ['json-formatter', 'json-validator', 'diff-checker'];
  } else if (ext === 'xml') {
    slugs = ['xml-formatter', 'xml-validator'];
  } else if (ext === 'html' || ext === 'htm') {
    slugs = ['html-formatter', 'html-minifier', 'html-to-markdown'];
  } else if (ext === 'css') {
    slugs = ['css-formatter', 'css-minifier'];
  } else if (ext === 'js' || ext === 'mjs') {
    slugs = ['js-formatter', 'js-minifier'];
  } else if (ext === 'md' || ext === 'markdown') {
    slugs = ['markdown-to-html', 'word-counter'];
  } else if (ext === 'txt') {
    slugs = ['txt-to-pdf', 'word-counter', 'text-case-converter'];
  } else {
    slugs = ['file-metadata-viewer', 'file-extension-checker', 'mime-type-checker', 'file-hash-generator'];
  }

  return slugs.map((s) => TOOL_MAP.get(s)).filter((t): t is ToolDefinition => Boolean(t));
}

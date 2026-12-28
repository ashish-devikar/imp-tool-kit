export type ToolCategoryId =
  | 'image'
  | 'video'
  | 'gif'
  | 'pdf'
  | 'docs'
  | 'dev'
  | 'calculators'
  | 'gst'
  | 'mouse'
  | 'ai'
  | 'translators'
  | 'language'
  | 'text';

export interface ToolFaq {
  q: string;
  a: string;
}

export interface ToolDefinition {
  slug: string;
  name: string;
  category: ToolCategoryId;
  shortDescription: string;
  icon: string;
  popular?: boolean;
  badge?: string;
  keywords: string[];
  acceptedFormats?: string;
  outputFormats?: string;
  engine: string;
  howTo: string[];
  limitations?: string;
  faqs: ToolFaq[];
  related: string[];
  componentKey: string;
  preset?: Record<string, string | number | boolean>;
}

export interface CategoryInfo {
  id: ToolCategoryId;
  name: string;
  shortName: string;
  description: string;
  icon: string;
  accentFrom: string;
  accentTo: string;
  badgeBg: string;
}

export type BatchStatus = 'pending' | 'processing' | 'done' | 'error' | 'cancelled';

export interface BatchResult {
  blob: Blob;
  filename: string;
  mimeType: string;
  width?: number;
  height?: number;
  note?: string;
}

export interface BatchItem {
  id: string;
  file: File;
  originalSize: number;
  status: BatchStatus;
  progress: number;
  result?: BatchResult;
  error?: string;
  previewUrl?: string;
  resultUrl?: string;
}

import React, { Suspense, lazy, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Search, Star, Loader2, ShieldCheck } from 'lucide-react';
import { getCategoryById, getToolBySlug } from '@/data/tools';
import { DynamicIcon } from '@/components/ui/DynamicIcon';
import { SeoSections } from '@/components/ui/SeoSections';
import { useRecentTools } from '@/hooks/useRecentTools';
import { useSeo } from '@/hooks/useSeo';
import { useI18n } from '@/hooks/useI18n';
import type { TranslationKey } from '@/lib/i18n/translations';

type WorkspaceComponent = React.ComponentType<{ preset?: Record<string, string | number | boolean> }>;

const WORKSPACE_MAP: Record<string, React.LazyExoticComponent<WorkspaceComponent>> = {
  // Image
  'image-compress': lazy(() => import('@/components/tools/image/ImageCompressWorkspace').then((m) => ({ default: m.ImageCompressWorkspace }))),
  'svg-optimizer': lazy(() => import('@/components/tools/image/SvgOptimizerWorkspace').then((m) => ({ default: m.SvgOptimizerWorkspace }))),
  'image-resize': lazy(() => import('@/components/tools/image/ImageResizeWorkspace').then((m) => ({ default: m.ImageResizeWorkspace }))),
  'image-crop': lazy(() => import('@/components/tools/image/ImageCropWorkspace').then((m) => ({ default: m.ImageCropWorkspace }))),
  'image-transform': lazy(() => import('@/components/tools/image/ImageTransformWorkspace').then((m) => ({ default: m.ImageTransformWorkspace }))),
  'image-enhance': lazy(() => import('@/components/tools/image/ImageEnhanceWorkspace').then((m) => ({ default: m.ImageEnhanceWorkspace }))),
  'image-bg-remove': lazy(() => import('@/components/tools/image/ImageBgRemoveWorkspace').then((m) => ({ default: m.ImageBgRemoveWorkspace }))),
  'image-metadata': lazy(() => import('@/components/tools/image/ImageMetadataWorkspace').then((m) => ({ default: m.ImageMetadataWorkspace }))),
  'image-color-picker': lazy(() => import('@/components/tools/image/ImageColorPickerWorkspace').then((m) => ({ default: m.ImageColorPickerWorkspace }))),
  'image-base64': lazy(() => import('@/components/tools/image/ImageBase64Workspace').then((m) => ({ default: m.ImageBase64Workspace }))),
  'image-watermark': lazy(() => import('@/components/tools/image/ImageWatermarkWorkspace').then((m) => ({ default: m.ImageWatermarkWorkspace }))),
  'image-blur': lazy(() => import('@/components/tools/image/ImageBlurWorkspace').then((m) => ({ default: m.ImageBlurWorkspace }))),
  'image-filters': lazy(() => import('@/components/tools/image/ImageFiltersWorkspace').then((m) => ({ default: m.ImageFiltersWorkspace }))),
  'image-collage': lazy(() => import('@/components/tools/image/ImageCollageWorkspace').then((m) => ({ default: m.ImageCollageWorkspace }))),
  // Video
  'video-downloader': lazy(() => import('@/components/tools/video/VideoDownloaderWorkspace').then((m) => ({ default: m.VideoDownloaderWorkspace }))),
  'mp4-converter': lazy(() => import('@/components/tools/video/Mp4ConverterWorkspace').then((m) => ({ default: m.Mp4ConverterWorkspace }))),
  'kino-studio': lazy(() => import('@/components/tools/video/KinoStudioWorkspace').then((m) => ({ default: m.KinoStudioWorkspace }))),
  'studio-video-editor': lazy(() => import('@/components/tools/video/StudioVideoEditor').then((m) => ({ default: m.StudioVideoEditor }))),
  'cinematic-video': lazy(() => import('@/components/tools/video/CinematicVideoWorkspace').then((m) => ({ default: m.CinematicVideoWorkspace }))),
  'video-studio': lazy(() => import('@/components/tools/video/VideoStudioWorkspace').then((m) => ({ default: m.VideoStudioWorkspace }))),
  'video-native': lazy(() => import('@/components/tools/video/VideoNativeWorkspace').then((m) => ({ default: m.VideoNativeWorkspace }))),
  // GIF
  'gif-studio': lazy(() => import('@/components/tools/gif/GifStudioWorkspace').then((m) => ({ default: m.GifStudioWorkspace }))),
  'gif-maker': lazy(() => import('@/components/tools/gif/GifMakerWorkspace').then((m) => ({ default: m.GifMakerWorkspace }))),
  'gif-ffmpeg': lazy(() => import('@/components/tools/gif/GifFfmpegWorkspace').then((m) => ({ default: m.GifFfmpegWorkspace }))),
  // PDF
  'pdf-compress': lazy(() => import('@/components/tools/pdf/PdfCompressWorkspace').then((m) => ({ default: m.PdfCompressWorkspace }))),
  'pdf-merge': lazy(() => import('@/components/tools/pdf/PdfMergeWorkspace').then((m) => ({ default: m.PdfMergeWorkspace }))),
  'pdf-split': lazy(() => import('@/components/tools/pdf/PdfSplitWorkspace').then((m) => ({ default: m.PdfSplitWorkspace }))),
  'pdf-pages': lazy(() => import('@/components/tools/pdf/PdfPagesWorkspace').then((m) => ({ default: m.PdfPagesWorkspace }))),
  'pdf-organizer': lazy(() => import('@/components/tools/pdf/PdfOrganizerWorkspace').then((m) => ({ default: m.PdfOrganizerWorkspace }))),
  'pdf-rotate': lazy(() => import('@/components/tools/pdf/PdfRotateWorkspace').then((m) => ({ default: m.PdfRotateWorkspace }))),
  'pdf-to-image': lazy(() => import('@/components/tools/pdf/PdfToImageWorkspace').then((m) => ({ default: m.PdfToImageWorkspace }))),
  'img-to-pdf': lazy(() => import('@/components/tools/pdf/ImgToPdfWorkspace').then((m) => ({ default: m.ImgToPdfWorkspace }))),
  'pdf-office': lazy(() => import('@/components/tools/pdf/PdfOfficeWorkspace').then((m) => ({ default: m.PdfOfficeWorkspace }))),
  'pdf-metadata': lazy(() => import('@/components/tools/pdf/PdfMetadataWorkspace').then((m) => ({ default: m.PdfMetadataWorkspace }))),
  'pdf-watermark': lazy(() => import('@/components/tools/pdf/PdfWatermarkWorkspace').then((m) => ({ default: m.PdfWatermarkWorkspace }))),
  'pdf-page-numbers': lazy(() => import('@/components/tools/pdf/PdfPageNumbersWorkspace').then((m) => ({ default: m.PdfPageNumbersWorkspace }))),
  'pdf-security': lazy(() => import('@/components/tools/pdf/PdfSecurityWorkspace').then((m) => ({ default: m.PdfSecurityWorkspace }))),
  'pdf-repair': lazy(() => import('@/components/tools/pdf/PdfRepairWorkspace').then((m) => ({ default: m.PdfRepairWorkspace }))),
  // Docs
  'doc-convert': lazy(() => import('@/components/tools/docs/DocConvertWorkspace').then((m) => ({ default: m.DocConvertWorkspace }))),
  'code-tool': lazy(() => import('@/components/tools/docs/CodeToolWorkspace').then((m) => ({ default: m.CodeToolWorkspace }))),
  'md-html': lazy(() => import('@/components/tools/docs/MdHtmlWorkspace').then((m) => ({ default: m.MdHtmlWorkspace }))),
  'file-inspect': lazy(() => import('@/components/tools/docs/FileInspectWorkspace').then((m) => ({ default: m.FileInspectWorkspace }))),
  'universal-converter': lazy(() => import('@/components/tools/docs/UniversalConverterWorkspace').then((m) => ({ default: m.UniversalConverterWorkspace }))),
  'url-to-html': lazy(() => import('@/components/tools/docs/UrlToHtmlWorkspace').then((m) => ({ default: m.UrlToHtmlWorkspace }))),
  'html-formatter': lazy(() => import('@/components/tools/docs/HtmlFormatterWorkspace').then((m) => ({ default: m.HtmlFormatterWorkspace }))),
  // GST, Calculators, Mouse, AI, Translators, Language, Text
  'gst-calculator': lazy(() => import('@/components/tools/gst/GstCalculatorWorkspace').then((m) => ({ default: m.GstCalculatorWorkspace }))),
  'gst-billing': lazy(() => import('@/components/tools/gst/GstBillingWorkspace').then((m) => ({ default: m.GstBillingWorkspace }))),
  'calculator-hub': lazy(() => import('@/components/tools/calculators/CalculatorHubWorkspace').then((m) => ({ default: m.CalculatorHubWorkspace }))),
  'mouse-tools': lazy(() => import('@/components/tools/mouse/MouseToolsWorkspace').then((m) => ({ default: m.MouseToolsWorkspace }))),
  'ai-chat': lazy(() => import('@/components/tools/ai/AiChatWorkspace').then((m) => ({ default: m.AiChatWorkspace }))),
  'translator': lazy(() => import('@/components/tools/language/TranslatorWorkspace').then((m) => ({ default: m.TranslatorWorkspace }))),
  'speech': lazy(() => import('@/components/tools/language/SpeechWorkspace').then((m) => ({ default: m.SpeechWorkspace }))),
  'text-pro': lazy(() => import('@/components/tools/language/TextProWorkspace').then((m) => ({ default: m.TextProWorkspace }))),
  'duplicate-remover': lazy(() => import('@/components/tools/text/DuplicateRemoverWorkspace').then((m) => ({ default: m.DuplicateRemoverWorkspace }))),
  'email-validator': lazy(() => import('@/components/tools/dev/EmailValidatorWorkspace').then((m) => ({ default: m.EmailValidatorWorkspace }))),
  // Dev & Utilities
  'qr-gen': lazy(() => import('@/components/tools/dev/QrGenWorkspace').then((m) => ({ default: m.QrGenWorkspace }))),
  'qr-scan': lazy(() => import('@/components/tools/dev/QrScanWorkspace').then((m) => ({ default: m.QrScanWorkspace }))),
  'barcode-gen': lazy(() => import('@/components/tools/dev/BarcodeGenWorkspace').then((m) => ({ default: m.BarcodeGenWorkspace }))),
  'barcode-read': lazy(() => import('@/components/tools/dev/BarcodeReadWorkspace').then((m) => ({ default: m.BarcodeReadWorkspace }))),
  'uuid-gen': lazy(() => import('@/components/tools/dev/UuidWorkspace').then((m) => ({ default: m.UuidWorkspace }))),
  'password-gen': lazy(() => import('@/components/tools/dev/PasswordWorkspace').then((m) => ({ default: m.PasswordWorkspace }))),
  'hash-tool': lazy(() => import('@/components/tools/dev/HashWorkspace').then((m) => ({ default: m.HashWorkspace }))),
  'text-case': lazy(() => import('@/components/tools/dev/TextCaseWorkspace').then((m) => ({ default: m.TextCaseWorkspace }))),
  'text-stats': lazy(() => import('@/components/tools/dev/TextStatsWorkspace').then((m) => ({ default: m.TextStatsWorkspace }))),
  'lorem-gen': lazy(() => import('@/components/tools/dev/LoremWorkspace').then((m) => ({ default: m.LoremWorkspace }))),
  'encode-decode': lazy(() => import('@/components/tools/dev/EncodeDecodeWorkspace').then((m) => ({ default: m.EncodeDecodeWorkspace }))),
  'color-tool': lazy(() => import('@/components/tools/dev/ColorToolWorkspace').then((m) => ({ default: m.ColorToolWorkspace }))),
  'css-gradient': lazy(() => import('@/components/tools/dev/CssGradientWorkspace').then((m) => ({ default: m.CssGradientWorkspace }))),
  'css-shadow': lazy(() => import('@/components/tools/dev/CssShadowWorkspace').then((m) => ({ default: m.CssShadowWorkspace }))),
  'css-radius': lazy(() => import('@/components/tools/dev/CssRadiusWorkspace').then((m) => ({ default: m.CssRadiusWorkspace }))),
  'timestamp': lazy(() => import('@/components/tools/dev/TimestampWorkspace').then((m) => ({ default: m.TimestampWorkspace }))),
  'unit-converter': lazy(() => import('@/components/tools/dev/UnitConverterWorkspace').then((m) => ({ default: m.UnitConverterWorkspace }))),
  'aspect-ratio': lazy(() => import('@/components/tools/dev/AspectRatioWorkspace').then((m) => ({ default: m.AspectRatioWorkspace }))),
  'regex-tester': lazy(() => import('@/components/tools/dev/RegexWorkspace').then((m) => ({ default: m.RegexWorkspace }))),
  'diff-checker': lazy(() => import('@/components/tools/dev/DiffWorkspace').then((m) => ({ default: m.DiffWorkspace }))),
};

export function ToolPage() {
  const { t } = useI18n();
  const { slug } = useParams();
  const tool = getToolBySlug(slug || '');
  const cat = tool ? getCategoryById(tool.category) : undefined;
  const { recordRecent, toggleFavorite, isFavorite } = useRecentTools();

  useEffect(() => {
    if (tool) {
      recordRecent(tool.slug);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [tool, recordRecent]);

  useSeo({
    title: tool ? `${tool.name} — Free Local Browser Tool | ImpToolKit` : 'Tool Not Found | ImpToolKit',
    description: tool ? `${tool.shortDescription} Runs 100% locally in your browser with zero uploads.` : 'Tool not found.',
    canonicalPath: tool ? `/tools/${tool.slug}` : undefined,
    faqs: tool?.faqs,
    toolName: tool?.name,
  });

  if (!tool) {
    return (
      <div className="panel-card p-10 text-center space-y-3">
        <p className="text-xl font-bold">Tool not found</p>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>We couldn&apos;t locate &ldquo;{slug}&rdquo;.</p>
        <Link to="/" className="btn-primary">Browse All Tools</Link>
      </div>
    );
  }

  const Workspace = WORKSPACE_MAP[tool.componentKey];

  return (
    <div>
      {/* Top breadcrumb & controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
          <Link to="/" className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 hover:border-indigo-500/40" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
            <ArrowLeft className="h-3.5 w-3.5" /> {t('allTools')}
          </Link>
          {cat && (
            <Link to={`/category/${cat.id}`} className="hover:text-indigo-400">
              {t(`cat_${cat.id}` as TranslationKey)}
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => toggleFavorite(tool.slug)}
            className="btn-secondary !py-1.5 !px-2.5 text-xs"
            title={isFavorite(tool.slug) ? t('pinned') : t('pin')}
          >
            <Star className={`h-3.5 w-3.5 ${isFavorite(tool.slug) ? 'fill-amber-400 text-amber-400' : ''}`} />
            <span className="hidden sm:inline">{isFavorite(tool.slug) ? t('pinned') : t('pin')}</span>
          </button>
          <button
            onClick={() => window.dispatchEvent(new CustomEvent('imptoolkit:open-search'))}
            className="btn-secondary !py-1.5 !px-2.5 text-xs"
          >
            <Search className="h-3.5 w-3.5" /> {t('switchTool')}
          </button>
        </div>
      </div>

      {/* Tool Heading */}
      <header className="mb-6 flex items-start gap-4">
        <div
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
          style={{ backgroundColor: cat?.badgeBg ?? 'var(--accent-soft)', color: cat?.accentFrom ?? '#6366f1' }}
        >
          <DynamicIcon name={tool.icon} className="h-6 w-6" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{tool.name}</h1>
            {cat && (
              <span
                className="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                style={{ backgroundColor: cat.badgeBg, color: cat.accentFrom }}
              >
                {t(`cat_${cat.id}` as TranslationKey)}
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 text-emerald-500 px-2 py-0.5 text-[10px] font-semibold uppercase">
              <ShieldCheck className="h-3 w-3" /> {t('localOnly')}
            </span>
          </div>
          <p className="text-sm mt-1 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            {tool.shortDescription}
          </p>
        </div>
      </header>

      {/* Lazy-Loaded Tool Workspace */}
      <Suspense
        fallback={
          <div className="panel-card p-12 flex items-center justify-center gap-2.5 text-sm" style={{ color: 'var(--text-muted)' }}>
            <Loader2 className="h-5 w-5 animate-spin text-indigo-400" />
            {t('loadingEngine')}
          </div>
        }
      >
        {Workspace ? (
          <Workspace key={tool.slug} preset={tool.preset} />
        ) : (
          <div className="panel-card p-8 text-center text-sm text-red-500">
            Workspace component &ldquo;{tool.componentKey}&rdquo; not registered.
          </div>
        )}
      </Suspense>

      {/* SEO Instructions, Limitations, FAQs, Related */}
      <SeoSections tool={tool} />
    </div>
  );
}

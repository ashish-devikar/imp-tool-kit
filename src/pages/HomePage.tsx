import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  ShieldCheck,
  Zap,
  WifiOff,
  Layers,
  ArrowRight,
  Clock,
  Star,
  HelpCircle,
  ChevronDown,
} from 'lucide-react';
import {
  ALL_TOOLS,
  CATEGORIES,
  getPopularTools,
  getToolBySlug,
  searchTools,
  suggestToolsForFile,
} from '@/data/tools';
import type { ToolCategoryId } from '@/types/tool';
import { ToolCard } from '@/components/ui/ToolCard';
import { DynamicIcon } from '@/components/ui/DynamicIcon';
import { Dropzone } from '@/components/ui/Dropzone';
import { useRecentTools } from '@/hooks/useRecentTools';
import { useSeo } from '@/hooks/useSeo';
import { useI18n } from '@/hooks/useI18n';
import type { TranslationKey } from '@/lib/i18n/translations';

const HOME_FAQS = [
  {
    q: 'Are any files uploaded to external servers?',
    a: 'No. Every tool executes directly inside your browser using JavaScript, HTML5 Canvas, Web Workers, Web Crypto, PDF.js, @cantoo/pdf-lib, gifenc, SheetJS, and locally bundled FFmpeg.wasm.',
  },
  {
    q: 'Does ImpToolKit require API keys or subscriptions?',
    a: 'Never. There are zero paid API dependencies, zero cloud conversion queues, and zero signup walls.',
  },
  {
    q: 'Can I use it offline after visiting once?',
    a: 'Yes! ImpToolKit is an installable Progressive Web App (PWA). The app shell caches locally and FFmpeg.wasm caches on first use for offline video conversions.',
  },
  {
    q: 'What are the honest limits of browser-side processing?',
    a: 'Tasks like OCR on scanned PDFs, generative AI upscaling, or complex hair-level background segmentation require large remote ML models. We provide deterministic local alternatives and clearly disclose limitations on each relevant tool page.',
  },
];

export function HomePage() {
  useSeo({
    title: 'ImpToolKit — Free Local Tools, GST Billing, Calculators & Multilingual Studio',
    description:
      '171+ browser-native utilities including Image, Video, GIF, PDF, GST Calculator & Billing, All-in-One Calculators, Mouse Tools, AI Chat Helper, 18-Language Translator & Dev tools.',
    canonicalPath: '/',
  });

  const { t } = useI18n();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ToolCategoryId | 'all'>('all');
  const [droppedFile, setDroppedFile] = useState<File | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const { recent, favorites, toggleFavorite, isFavorite } = useRecentTools();

  const popular = useMemo(() => getPopularTools(12), []);
  const recentTools = useMemo(
    () => recent.map((s) => getToolBySlug(s)).filter((t): t is NonNullable<typeof t> => Boolean(t)),
    [recent]
  );
  const favoriteTools = useMemo(
    () => favorites.map((s) => getToolBySlug(s)).filter((t): t is NonNullable<typeof t> => Boolean(t)),
    [favorites]
  );
  const filteredTools = useMemo(() => searchTools(query, category), [query, category]);
  const suggestedForDropped = useMemo(
    () => (droppedFile ? suggestToolsForFile(droppedFile) : []),
    [droppedFile]
  );

  return (
    <div className="space-y-12">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl border p-6 sm:p-10" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-indigo-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-cyan-500/15 blur-3xl" />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-500">
              <ShieldCheck className="h-3.5 w-3.5" />
              {ALL_TOOLS.length} {t('toolsCount')} · {t('heroBadge')}
            </span>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.08]">
              {t('heroTitleStart')}{' '}
              <span className="bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-400 bg-clip-text text-transparent">
                {t('heroTitleHighlight')}
              </span>
            </h1>

            <p className="text-sm sm:text-base max-w-xl leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {t('heroDesc')}
            </p>

            {/* Primary Search Bar */}
            <div className="relative max-w-xl">
              <Search className="absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-indigo-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('homeSearchPlaceholder')}
                className="input-field !ps-10 !py-3 !text-sm !rounded-2xl shadow-sm"
              />
            </div>

            {/* Quick Category Pills */}
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <Link
                  key={c.id}
                  to={`/category/${c.id}`}
                  className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors hover:border-indigo-500/50"
                  style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                >
                  <DynamicIcon name={c.icon} className="h-3.5 w-3.5" style={{ color: c.accentFrom }} />
                  {t(`cat_${c.id}` as TranslationKey)}
                </Link>
              ))}
            </div>
          </div>

          {/* Smart Intake Dropzone */}
          <div className="lg:col-span-5">
            <Dropzone
              compact
              onFiles={(files) => setDroppedFile(files[0] ?? null)}
              title={droppedFile ? `${t('detectedFile')}: ${droppedFile.name}` : t('dropzoneTitle')}
              subtitle={droppedFile ? t('pickRecommended') : t('dropzoneSubtitle')}
            />
            {droppedFile && suggestedForDropped.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {suggestedForDropped.map((t) => (
                  <button
                    key={t.slug}
                    onClick={() => navigate(`/tools/${t.slug}`)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 text-white px-2.5 py-1.5 text-xs font-medium hover:bg-indigo-500 cursor-pointer"
                  >
                    {t.name}
                    <ArrowRight className="h-3 w-3" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Recently Used & Favorites */}
      {(recentTools.length > 0 || favoriteTools.length > 0) && !query && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {recentTools.length > 0 && (
            <div className="space-y-3">
              <h2 className="flex items-center gap-2 font-semibold text-base">
                <Clock className="h-4 w-4 text-indigo-400" />
                {t('recentlyUsed')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {recentTools.slice(0, 4).map((tItem) => (
                  <ToolCard key={tItem.slug} tool={tItem} compact isFavorite={isFavorite(tItem.slug)} onToggleFavorite={toggleFavorite} />
                ))}
              </div>
            </div>
          )}
          {favoriteTools.length > 0 && (
            <div className="space-y-3">
              <h2 className="flex items-center gap-2 font-semibold text-base">
                <Star className="h-4 w-4 text-amber-400 fill-amber-400" />
                {t('pinnedFavorites')}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {favoriteTools.slice(0, 4).map((tItem) => (
                  <ToolCard key={tItem.slug} tool={tItem} compact isFavorite={isFavorite(tItem.slug)} onToggleFavorite={toggleFavorite} />
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Popular Tools */}
      {!query && category === 'all' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold tracking-tight">{t('popularTools')}</h2>
            <Link to="/batch" className="text-xs font-medium text-indigo-400 hover:underline flex items-center gap-1">
              {t('openBatchStudio')} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {popular.map((tool) => (
              <ToolCard
                key={tool.slug}
                tool={tool}
                isFavorite={isFavorite(tool.slug)}
                onToggleFavorite={toggleFavorite}
              />
            ))}
          </div>
        </section>
      )}

      {/* Categories Showcase */}
      {!query && category === 'all' && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold tracking-tight">{t('exploreByCategory')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {CATEGORIES.map((cat) => {
              const count = ALL_TOOLS.filter((tool) => tool.category === cat.id).length;
              return (
                <Link
                  key={cat.id}
                  to={`/category/${cat.id}`}
                  className="group panel-card p-5 transition-all hover:-translate-y-0.5 hover:border-indigo-500/40"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div
                      className="flex h-11 w-11 items-center justify-center rounded-xl"
                      style={{ backgroundColor: cat.badgeBg, color: cat.accentFrom }}
                    >
                      <DynamicIcon name={cat.icon} className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-mono font-semibold rounded-full px-2.5 py-0.5" style={{ backgroundColor: 'var(--surface-2)', color: 'var(--text-muted)' }}>
                      {count} {t('toolsCount')}
                    </span>
                  </div>
                  <h3 className="font-bold text-base group-hover:text-indigo-400 transition-colors">{t(`cat_${cat.id}` as TranslationKey)}</h3>
                  <p className="text-xs mt-1.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    {cat.description}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Filterable Complete Directory */}
      <section id="directory" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-xl font-bold tracking-tight">
            {query ? `${t('searchResults')} (${filteredTools.length})` : `${t('allTools')} (${filteredTools.length})`}
          </h2>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              onClick={() => setCategory('all')}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                category === 'all' ? 'bg-indigo-600 text-white' : 'border hover:border-indigo-500/40'
              }`}
              style={category === 'all' ? undefined : { backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              {t('all')} ({ALL_TOOLS.length})
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                onClick={() => setCategory(c.id)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  category === c.id ? 'bg-indigo-600 text-white' : 'border hover:border-indigo-500/40'
                }`}
                style={category === c.id ? undefined : { backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                {t(`cat_${c.id}` as TranslationKey)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {filteredTools.map((tool) => (
            <ToolCard
              key={tool.slug}
              tool={tool}
              isFavorite={isFavorite(tool.slug)}
              onToggleFavorite={toggleFavorite}
            />
          ))}
        </div>
        {filteredTools.length === 0 && (
          <div className="panel-card p-12 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            {t('noToolsMatched')}
          </div>
        )}
      </section>

      {/* Why ImpToolKit & Privacy Section */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { icon: 'ShieldCheck', color: '#10b981', title: t('why1Title'), desc: t('why1Desc') },
          { icon: 'Zap', color: '#f59e0b', title: t('why2Title'), desc: t('why2Desc') },
          { icon: 'Layers', color: '#6366f1', title: t('why3Title'), desc: t('why3Desc') },
          { icon: 'WifiOff', color: '#06b6d4', title: t('why4Title'), desc: t('why4Desc') },
        ].map((item) => (
          <div key={item.title} className="panel-card p-5 space-y-2">
            <DynamicIcon name={item.icon} className="h-6 w-6" style={{ color: item.color }} />
            <h3 className="font-semibold text-sm">{item.title}</h3>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>{item.desc}</p>
          </div>
        ))}
      </section>

      {/* Home FAQ */}
      <section className="panel-card p-6">
        <h2 className="flex items-center gap-2 font-bold text-lg mb-4">
          <HelpCircle className="h-5 w-5 text-indigo-400" />
          {t('faqTitle')}
        </h2>
        <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
          {HOME_FAQS.map((f, i) => (
            <div key={i} className="py-3 first:pt-0 last:pb-0">
              <button
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                className="flex w-full items-center justify-between text-left text-sm font-medium cursor-pointer"
              >
                <span>{f.q}</span>
                <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${openFaq === i ? 'rotate-180' : ''}`} />
              </button>
              {openFaq === i && (
                <p className="mt-2 text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>{f.a}</p>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

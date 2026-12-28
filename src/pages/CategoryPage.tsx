import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Search } from 'lucide-react';
import { getCategoryById, searchTools } from '@/data/tools';
import type { ToolCategoryId } from '@/types/tool';
import { DynamicIcon } from '@/components/ui/DynamicIcon';
import { ToolCard } from '@/components/ui/ToolCard';
import { useRecentTools } from '@/hooks/useRecentTools';
import { useSeo } from '@/hooks/useSeo';
import { useI18n } from '@/hooks/useI18n';
import type { TranslationKey } from '@/lib/i18n/translations';

export function CategoryPage() {
  const { t } = useI18n();
  const { categoryId } = useParams();
  const cat = getCategoryById(categoryId || '');
  const [query, setQuery] = useState('');
  const { toggleFavorite, isFavorite } = useRecentTools();

  useSeo({
    title: cat ? `${cat.name} — Free Local Browser Tools | ImpToolKit` : 'Category Not Found | ImpToolKit',
    description: cat?.description ?? 'Explore free browser-based tools.',
    canonicalPath: cat ? `/category/${cat.id}` : undefined,
  });

  const tools = useMemo(() => {
    if (!cat) return [];
    return searchTools(query, cat.id as ToolCategoryId);
  }, [cat, query]);

  if (!cat) {
    return (
      <div className="panel-card p-10 text-center space-y-3">
        <p className="text-lg font-bold">Category not found</p>
        <Link to="/" className="btn-primary">Back to Home</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-medium hover:text-indigo-400" style={{ color: 'var(--text-muted)' }}>
        <ArrowLeft className="h-3.5 w-3.5" /> {t('backToAllTools')}
      </Link>

      <div className="panel-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
            style={{ backgroundColor: cat.badgeBg, color: cat.accentFrom }}
          >
            <DynamicIcon name={cat.icon} className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{t(`cat_${cat.id}` as TranslationKey)}</h1>
            <p className="text-sm mt-1 max-w-2xl" style={{ color: 'var(--text-muted)' }}>
              {cat.description}
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-indigo-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Filter ${cat.shortName.toLowerCase()} tools...`}
            className="input-field !pl-9"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5">
        {tools.map((tool) => (
          <ToolCard
            key={tool.slug}
            tool={tool}
            isFavorite={isFavorite(tool.slug)}
            onToggleFavorite={toggleFavorite}
          />
        ))}
      </div>
    </div>
  );
}

import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { getCategoryById } from '@/data/tools';
import { DynamicIcon } from './DynamicIcon';

interface ToolCardProps {
  tool: ToolDefinition;
  compact?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: (slug: string) => void;
}

export function ToolCard({ tool, compact = false, isFavorite, onToggleFavorite }: ToolCardProps) {
  const cat = getCategoryById(tool.category);
  const accent = cat?.accentFrom ?? '#6366f1';

  return (
    <Link
      to={`/tools/${tool.slug}`}
      className={`group relative flex flex-col justify-between rounded-2xl border p-4 transition-all hover:-translate-y-0.5 hover:shadow-md ${
        compact ? 'p-3.5' : 'p-4'
      }`}
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--border)',
      }}
    >
      <div>
        <div className="flex items-start justify-between gap-2 mb-3">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-xl shrink-0 transition-transform group-hover:scale-105"
            style={{ backgroundColor: cat?.badgeBg ?? 'var(--accent-soft)', color: accent }}
          >
            <DynamicIcon name={tool.icon} className="h-5 w-5" />
          </div>

          <div className="flex items-center gap-1.5">
            {tool.badge && (
              <span
                className="rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase"
                style={{ backgroundColor: 'var(--surface-2)', color: 'var(--text-muted)' }}
              >
                {tool.badge}
              </span>
            )}
            {onToggleFavorite && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onToggleFavorite(tool.slug);
                }}
                className="p-1 rounded-md opacity-60 hover:opacity-100 transition-opacity cursor-pointer"
                aria-label={isFavorite ? 'Remove favorite' : 'Add favorite'}
              >
                <Star
                  className={`h-3.5 w-3.5 ${isFavorite ? 'fill-amber-400 text-amber-400 opacity-100' : ''}`}
                />
              </button>
            )}
          </div>
        </div>

        <h3 className="font-semibold text-sm group-hover:text-indigo-400 transition-colors leading-snug">
          {tool.name}
        </h3>
        {!compact && (
          <p className="text-xs mt-1.5 line-clamp-2 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            {tool.shortDescription}
          </p>
        )}
      </div>
    </Link>
  );
}

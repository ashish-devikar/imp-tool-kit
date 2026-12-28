import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { CATEGORIES, searchTools } from '@/data/tools';
import type { ToolCategoryId } from '@/types/tool';
import { DynamicIcon } from '../ui/DynamicIcon';
import { useI18n } from '@/hooks/useI18n';
import type { TranslationKey } from '@/lib/i18n/translations';

interface CommandSearchProps {
  open: boolean;
  onClose: () => void;
}

export function CommandSearch({ open, onClose }: CommandSearchProps) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ToolCategoryId | 'all'>('all');
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setQuery('');
      setCategory('all');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const results = useMemo(() => searchTools(query, category).slice(0, 30), [query, category]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 backdrop-blur-sm px-4 pt-[10vh]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border-strong)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b" style={{ borderColor: 'var(--border)' }}>
          <Search className="h-4 w-4 text-indigo-400 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('homeSearchPlaceholder')}
            className="flex-1 bg-transparent outline-none text-sm"
            style={{ color: 'var(--text)' }}
          />
          <button onClick={onClose} className="p-1 rounded-lg opacity-60 hover:opacity-100 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Category Pills */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto px-4 py-2.5 border-b"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-2)' }}
        >
          <button
            onClick={() => setCategory('all')}
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium cursor-pointer transition-colors ${
              category === 'all' ? 'bg-indigo-600 text-white' : 'hover:bg-indigo-500/10'
            }`}
          >
            {t('all')}
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setCategory(c.id)}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium cursor-pointer transition-colors ${
                category === c.id ? 'bg-indigo-600 text-white' : 'hover:bg-indigo-500/10'
              }`}
            >
              {t(`cat_${c.id}` as TranslationKey)}
            </button>
          ))}
        </div>

        {/* Results */}
        <div className="max-h-[55vh] overflow-y-auto p-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {results.length === 0 && (
            <div className="col-span-full py-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
              {t('noMatches')} &ldquo;{query}&rdquo;.
            </div>
          )}
          {results.map((tool) => {
            const cat = CATEGORIES.find((c) => c.id === tool.category);
            return (
              <button
                key={tool.slug}
                onClick={() => {
                  navigate(`/tools/${tool.slug}`);
                  onClose();
                }}
                className="flex items-center gap-3 rounded-xl border p-2.5 text-left transition-colors hover:border-indigo-500/50 hover:bg-indigo-500/[0.06] cursor-pointer"
                style={{ borderColor: 'var(--border)' }}
              >
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                  style={{ backgroundColor: cat?.badgeBg, color: cat?.accentFrom }}
                >
                  <DynamicIcon name={tool.icon} className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">{tool.name}</p>
                  <p className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                    {cat?.shortName}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

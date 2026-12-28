import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { ALL_TOOLS, CATEGORIES } from '@/data/tools';
import { useI18n } from '@/hooks/useI18n';
import type { TranslationKey } from '@/lib/i18n/translations';

export function Footer() {
  const { t } = useI18n();
  return (
    <footer className="border-t mt-14 px-4 sm:px-8 py-10 text-xs" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
      <div className="max-w-6xl mx-auto grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-8">
        <div className="col-span-2">
          <p className="font-bold text-sm">ImpToolKit</p>
          <p className="mt-2 leading-relaxed max-w-xs" style={{ color: 'var(--text-muted)' }}>
            {ALL_TOOLS.length} — {t('footerTagline')}
          </p>
          <div className="mt-3 inline-flex items-center gap-1.5 text-emerald-500 font-medium">
            <ShieldCheck className="h-3.5 w-3.5" />
            {t('footerBadge')}
          </div>
        </div>

        {CATEGORIES.slice(0, 4).map((cat) => (
          <div key={cat.id}>
            <p className="font-semibold mb-2.5">{t(`cat_${cat.id}` as TranslationKey)}</p>
            <ul className="space-y-1.5" style={{ color: 'var(--text-muted)' }}>
              <li>
                <Link to={`/category/${cat.id}`} className="hover:text-indigo-400">
                  {t('allTools')} ({t(`cat_${cat.id}` as TranslationKey)})
                </Link>
              </li>
              {ALL_TOOLS.filter((tItem) => tItem.category === cat.id)
                .slice(0, 4)
                .map((tool) => (
                  <li key={tool.slug}>
                    <Link to={`/tools/${tool.slug}`} className="hover:text-indigo-400">
                      {tool.name}
                    </Link>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>

      <div
        className="max-w-6xl mx-auto mt-8 pt-6 border-t flex flex-col sm:flex-row items-center justify-between gap-2"
        style={{ borderColor: 'var(--border)', color: 'var(--text-soft)' }}
      >
        <p>© {new Date().getFullYear()} ImpToolKit — Open-Source Local Browser Studio</p>
        <div className="flex items-center gap-4">
          <Link to="/batch" className="hover:text-indigo-400">{t('batchStudio')}</Link>
          <Link to="/privacy" className="hover:text-indigo-400">{t('privacyAndLimitations')}</Link>
        </div>
      </div>
    </footer>
  );
}

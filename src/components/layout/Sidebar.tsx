import { Link, useLocation } from 'react-router-dom';
import { Home, Layers, ShieldCheck, X } from 'lucide-react';
import { ALL_TOOLS, CATEGORIES } from '@/data/tools';
import { DynamicIcon } from '../ui/DynamicIcon';
import { useI18n } from '@/hooks/useI18n';
import type { TranslationKey } from '@/lib/i18n/translations';

interface SidebarProps {
  openMobile: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ openMobile, onCloseMobile }: SidebarProps) {
  const location = useLocation();
  const { t } = useI18n();

  const navContent = (
    <div className="flex flex-col h-full p-3 gap-1">
      <div className="flex items-center justify-between px-2 py-1 lg:hidden mb-2">
        <span className="font-bold text-sm">{t('navigation')}</span>
        <button onClick={onCloseMobile} className="p-1.5 rounded-lg hover:bg-indigo-500/10 cursor-pointer">
          <X className="h-4 w-4" />
        </button>
      </div>

      <Link
        to="/"
        onClick={onCloseMobile}
        className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
          location.pathname === '/' ? 'bg-indigo-600 text-white shadow-sm' : 'hover:bg-indigo-500/10'
        }`}
      >
        <Home className="h-4 w-4 shrink-0" />
        <span>{t('allTools')}</span>
        <span className="ms-auto text-[11px] opacity-75 font-mono">{ALL_TOOLS.length}</span>
      </Link>

      <Link
        to="/batch"
        onClick={onCloseMobile}
        className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
          location.pathname === '/batch' ? 'bg-indigo-600 text-white shadow-sm' : 'hover:bg-indigo-500/10'
        }`}
      >
        <Layers className="h-4 w-4 shrink-0" />
        <span>{t('batchStudio')}</span>
      </Link>

      <div className="pt-4 pb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-soft)' }}>
        {t('categories')}
      </div>

      {CATEGORIES.map((cat) => {
        const count = ALL_TOOLS.filter((tItem) => tItem.category === cat.id).length;
        const active = location.pathname === `/category/${cat.id}`;
        const label = t(`cat_${cat.id}` as TranslationKey) || cat.shortName;
        return (
          <Link
            key={cat.id}
            to={`/category/${cat.id}`}
            onClick={onCloseMobile}
            className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
              active ? 'bg-indigo-500/15 text-indigo-400' : 'hover:bg-indigo-500/10'
            }`}
          >
            <div
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
              style={{ backgroundColor: cat.badgeBg, color: cat.accentFrom }}
            >
              <DynamicIcon name={cat.icon} className="h-3.5 w-3.5" />
            </div>
            <span className="truncate">{label}</span>
            <span className="ms-auto text-[11px] font-mono opacity-60">{count}</span>
          </Link>
        );
      })}

      <div className="mt-auto pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
        <Link
          to="/privacy"
          onClick={onCloseMobile}
          className={`flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
            location.pathname === '/privacy' ? 'bg-emerald-500/15 text-emerald-500' : 'text-emerald-500/90 hover:bg-emerald-500/10'
          }`}
        >
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>{t('zeroUploadPrivacy')}</span>
        </Link>
        <p className="px-3 pt-2 text-[10px] leading-relaxed" style={{ color: 'var(--text-soft)' }}>
          {t('sidebarTagline')}
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        className="hidden lg:block w-60 shrink-0 border-e sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        {navContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {openMobile && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" onClick={onCloseMobile} />
          <aside
            className="relative z-10 w-64 max-w-[85vw] h-full overflow-y-auto shadow-2xl border-e"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}

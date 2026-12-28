import { Link } from 'react-router-dom';
import { Globe, Menu, Moon, Search, Sun, Sparkles } from 'lucide-react';
import type { ThemeMode } from '@/lib/storage';
import { useI18n } from '@/hooks/useI18n';
import type { LanguageCode } from '@/lib/i18n/translations';
import { ALL_TOOLS } from '@/data/tools';

interface HeaderProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onOpenMobileMenu: () => void;
}

export function Header({ theme, onToggleTheme, onOpenSearch, onOpenMobileMenu }: HeaderProps) {
  const { lang, setLang, t, languages } = useI18n();

  return (
    <header
      className="sticky top-0 z-40 h-14 border-b backdrop-blur-md flex items-center justify-between px-3 sm:px-5 gap-2 sm:gap-3"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--surface) 88%, transparent)',
        borderColor: 'var(--border)',
      }}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded-lg hover:bg-indigo-500/10 cursor-pointer"
          aria-label={t('openMenu')}
        >
          <Menu className="h-5 w-5" />
        </button>

        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-500 text-white shadow-sm">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="leading-tight hidden sm:block">
            <p className="font-bold text-sm tracking-tight">ImpToolKit</p>
            <p className="text-[10px]" style={{ color: 'var(--text-soft)' }}>{t('brandSubtitle')}</p>
          </div>
        </Link>
      </div>

      {/* Centered Command Search Trigger */}
      <button
        onClick={onOpenSearch}
        className="flex-1 max-w-md flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-xs sm:text-sm transition-colors hover:border-indigo-500/50 cursor-pointer min-w-0"
        style={{
          backgroundColor: 'var(--surface-2)',
          borderColor: 'var(--border)',
          color: 'var(--text-muted)',
        }}
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
          <span className="truncate">{t('searchPlaceholder')} ({ALL_TOOLS.length})</span>
        </span>
        <kbd
          className="hidden md:inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-mono shrink-0"
          style={{ borderColor: 'var(--border-strong)' }}
        >
          Ctrl K
        </kbd>
      </button>

      <div className="flex items-center gap-1.5 shrink-0">
        {/* Global Language Selector (18 Languages + RTL) */}
        <label className="relative flex items-center" title={t('languageLabel')}>
          <Globe className="h-3.5 w-3.5 text-indigo-400 absolute left-2 pointer-events-none" />
          <select
            aria-label={t('languageLabel')}
            value={lang}
            onChange={(e) => setLang(e.target.value as LanguageCode)}
            className="rounded-xl border pl-7 pr-2 py-1.5 text-xs font-medium cursor-pointer outline-none focus:border-indigo-500 max-w-[115px] sm:max-w-[140px]"
            style={{
              backgroundColor: 'var(--surface-2)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            {languages.map((l) => (
              <option key={l.code} value={l.code}>
                {l.nativeName}
              </option>
            ))}
          </select>
        </label>

        <Link
          to="/batch"
          className="hidden xl:inline-flex btn-secondary !py-1.5 !px-3 text-xs"
        >
          {t('batchStudio')}
        </Link>
        <button
          onClick={onToggleTheme}
          className="p-2 rounded-xl border transition-colors hover:bg-indigo-500/10 cursor-pointer"
          style={{ borderColor: 'var(--border)' }}
          aria-label={t('toggleTheme')}
          title={t('toggleTheme')}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-indigo-500" />}
        </button>
      </div>
    </header>
  );
}

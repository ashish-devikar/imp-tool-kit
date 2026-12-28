import { Link } from 'react-router-dom';
import { Menu, Moon, Search, Sun, Sparkles } from 'lucide-react';
import type { ThemeMode } from '@/lib/storage';

interface HeaderProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onOpenMobileMenu: () => void;
}

export function Header({ theme, onToggleTheme, onOpenSearch, onOpenMobileMenu }: HeaderProps) {
  return (
    <header
      className="sticky top-0 z-40 h-14 border-b backdrop-blur-md flex items-center justify-between px-3 sm:px-5 gap-3"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--surface) 88%, transparent)',
        borderColor: 'var(--border)',
      }}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded-lg hover:bg-indigo-500/10 cursor-pointer"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-500 text-white shadow-sm">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="leading-tight hidden sm:block">
            <p className="font-bold text-sm tracking-tight">ImpToolKit</p>
            <p className="text-[10px]" style={{ color: 'var(--text-soft)' }}>Local Browser Studio</p>
          </div>
        </Link>
      </div>

      {/* Centered Command Search Trigger */}
      <button
        onClick={onOpenSearch}
        className="flex-1 max-w-md flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-xs sm:text-sm transition-colors hover:border-indigo-500/50 cursor-pointer"
        style={{
          backgroundColor: 'var(--surface-2)',
          borderColor: 'var(--border)',
          color: 'var(--text-muted)',
        }}
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
          <span className="truncate">Search 134+ tools...</span>
        </span>
        <kbd
          className="hidden sm:inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-mono"
          style={{ borderColor: 'var(--border-strong)' }}
        >
          Ctrl K
        </kbd>
      </button>

      <div className="flex items-center gap-1.5 shrink-0">
        <Link
          to="/batch"
          className="hidden md:inline-flex btn-secondary !py-1.5 !px-3 text-xs"
        >
          Batch Studio
        </Link>
        <button
          onClick={onToggleTheme}
          className="p-2 rounded-xl border transition-colors hover:bg-indigo-500/10 cursor-pointer"
          style={{ borderColor: 'var(--border)' }}
          aria-label="Toggle dark/light theme"
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-indigo-500" />}
        </button>
      </div>
    </header>
  );
}

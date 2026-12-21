import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useI18n } from '../lib/i18n/index.tsx';
import { BrandLogo } from './BrandLogo.tsx';
import { ThemeToggle } from './ThemeToggle.tsx';
import type { AppView } from '../lib/routes.ts';

export type { AppView };

interface HeaderProps {
  view: AppView;
  activeCategory: string;
  bagCount: number;
  onNavigateHome: (category?: 'all' | 'stationery' | 'jewellery') => void;
  onNavigateView: (view: AppView) => void;
  onOpenBag: () => void;
}

export function Header({
  view,
  activeCategory,
  bagCount,
  onNavigateHome,
  onNavigateView,
  onOpenBag,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { t } = useI18n();

  const handleCategoryClick = (cat: 'all' | 'stationery' | 'jewellery') => {
    setMobileOpen(false);
    onNavigateHome(cat);
  };

  const handleViewClick = (target: AppView) => {
    setMobileOpen(false);
    onNavigateView(target);
  };

  const navLinkClass = (active: boolean) =>
    `text-sm font-medium whitespace-nowrap shrink-0 pb-0.5 border-b transition-colors cursor-pointer ${
      active
        ? 'text-ink border-pine-text'
        : 'text-ink-secondary border-transparent hover:text-ink hover:border-hairline-strong'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-canvas-glass backdrop-blur-sm border-b border-hairline">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand logo */}
        <button
          type="button"
          onClick={() => handleCategoryClick('all')}
          className="inline-flex items-center shrink-0 cursor-pointer"
          aria-label="MISOZA — Home"
        >
          <BrandLogo className="h-8 sm:h-10 w-auto object-contain" />
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          <button
            type="button"
            onClick={() => handleCategoryClick('all')}
            className={navLinkClass(view === 'home' && activeCategory === 'all')}
          >
            {t.nav.shop}
          </button>
          <button
            type="button"
            onClick={() => handleCategoryClick('stationery')}
            className={navLinkClass(view === 'home' && activeCategory === 'stationery')}
          >
            {t.nav.stationery}
          </button>
          <button
            type="button"
            onClick={() => handleCategoryClick('jewellery')}
            className={navLinkClass(view === 'home' && activeCategory === 'jewellery')}
          >
            {t.nav.jewellery}
          </button>
          <button
            type="button"
            onClick={() => handleViewClick('track')}
            className={navLinkClass(view === 'track')}
          >
            {t.nav.trackOrder}
          </button>
          <button
            type="button"
            onClick={() => handleViewClick('vendor')}
            className={navLinkClass(view === 'vendor')}
          >
            {t.nav.vendor}
          </button>
        </nav>

        {/* Zone 3: Theme toggle & primary action */}
        <div className="flex items-center gap-2 shrink-0">
          <ThemeToggle />
          <button
            type="button"
            onClick={onOpenBag}
            className="inline-flex items-center gap-2 px-3 sm:px-4 py-2 text-xs font-medium text-white bg-pine hover:bg-pine-hover rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span className="tabular-nums">
              {t.nav.bag} ({bagCount})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 text-ink hover:bg-surface-muted rounded-md cursor-pointer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <nav
          className="md:hidden border-t border-hairline bg-surface px-5 py-3 flex flex-col gap-1"
          aria-label="Mobile navigation"
        >
          <button
            type="button"
            onClick={() => handleCategoryClick('all')}
            className="text-left py-2.5 text-sm font-medium text-ink border-b border-surface-muted"
          >
            {t.nav.shop}
          </button>
          <button
            type="button"
            onClick={() => handleCategoryClick('stationery')}
            className="text-left py-2.5 text-sm font-medium text-ink border-b border-surface-muted"
          >
            {t.nav.stationery}
          </button>
          <button
            type="button"
            onClick={() => handleCategoryClick('jewellery')}
            className="text-left py-2.5 text-sm font-medium text-ink border-b border-surface-muted"
          >
            {t.nav.jewellery}
          </button>
          <button
            type="button"
            onClick={() => handleViewClick('track')}
            className="text-left py-2.5 text-sm font-medium text-ink border-b border-surface-muted"
          >
            {t.nav.trackOrder}
          </button>
          <button
            type="button"
            onClick={() => handleViewClick('vendor')}
            className="text-left py-2.5 text-sm font-medium text-pine-text"
          >
            {t.nav.vendor}
          </button>
        </nav>
      )}
    </header>
  );
}

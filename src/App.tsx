import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import type { CartItem, Order, Product, ProductVariant, PublicConfig } from './shared/types.ts';
import { fetchProducts, fetchPublicConfig } from './lib/api.ts';
import { formatMoneyExact } from './lib/format.ts';
import { useI18n } from './lib/i18n/index.tsx';
import { Header, type AppView } from './components/Header.tsx';
import { LanguageSelect } from './components/LanguageSelect.tsx';
import { SafeImage } from './components/SafeImage.tsx';
import { ProductDetailModal } from './components/ProductDetailModal.tsx';
import { BagDrawer } from './components/BagDrawer.tsx';
import { CheckoutView } from './components/CheckoutView.tsx';
import { OrderTrackingView } from './components/OrderTrackingView.tsx';
import { VendorDashboard } from './components/VendorDashboard.tsx';
import { BrandLogo } from './components/BrandLogo.tsx';
import { PolicyPages } from './components/PolicyPages.tsx';
import { MERCHANT_INFO } from './lib/merchant.ts';
import {
  isPolicyView,
  pathToView,
  POLICY_LINKS,
  VIEW_PATHS,
  VIEW_TITLES,
  viewToPath,
} from './lib/routes.ts';

const CART_STORAGE_KEY = 'kala_quill_bag_v2_in';

function loadSavedBag(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (i): i is CartItem =>
        i &&
        typeof i.productId === 'string' &&
        typeof i.variantId === 'string' &&
        typeof i.quantity === 'number' &&
        i.quantity > 0,
    );
  } catch {
    return [];
  }
}

export default function App() {
  const { t, localizeProduct, detectedGeo } = useI18n();
  const [view, setView] = useState<AppView>(() =>
    typeof window !== 'undefined' ? pathToView(window.location.pathname) : 'home',
  );
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'stationery' | 'jewellery'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');

  const [config, setConfig] = useState<PublicConfig>({
    razorpayConfigured: false,
    freeShippingThresholdCents: 49900,
    standardShippingCents: 6500,
    taxRate: 0.12,
  });
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);

  const [bag, setBag] = useState<CartItem[]>(() => loadSavedBag());
  const [bagOpen, setBagOpen] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [trackPrefill, setTrackPrefill] = useState<{ orderNumber: string; email: string }>({
    orderNumber: '',
    email: '',
  });

  const refreshCatalog = useCallback(async () => {
    try {
      setProductsError(null);
      const list = await fetchProducts();
      setProducts(list);
    } catch (err: unknown) {
      setProductsError(err instanceof Error ? err.message : 'Unable to load catalog.');
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();
    fetchPublicConfig()
      .then((c) => setConfig(c))
      .catch(() => {
        // default config remains in place
      });
  }, [refreshCatalog]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(bag));
    } catch {
      // ignore storage quota errors
    }
  }, [bag]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  const handleAddToBag = (product: Product, variant: ProductVariant, quantity = 1) => {
    if (variant.stockQty <= 0) return;
    setBag((prev) => {
      const idx = prev.findIndex((i) => i.productId === product.id && i.variantId === variant.id);
      if (idx >= 0) {
        const nextQty = Math.min(variant.stockQty, prev[idx].quantity + quantity);
        const clone = [...prev];
        clone[idx] = { ...clone[idx], quantity: nextQty };
        return clone;
      }
      return [...prev, { productId: product.id, variantId: variant.id, quantity: Math.min(variant.stockQty, quantity) }];
    });
    const loc = localizeProduct(product);
    showToast(`${loc.name} — ${t.collection.addedToBag}`);
  };

  const handleQuickAdd = (product: Product) => {
    const firstInStock = product.variants.find((v) => v.stockQty > 0);
    if (!firstInStock) return;
    handleAddToBag(product, firstInStock, 1);
  };

  const handleUpdateQty = (productId: string, variantId: string, quantity: number) => {
    setBag((prev) =>
      prev.map((item) =>
        item.productId === productId && item.variantId === variantId ? { ...item, quantity } : item,
      ),
    );
  };

  const handleRemoveItem = (productId: string, variantId: string) => {
    setBag((prev) => prev.filter((item) => !(item.productId === productId && item.variantId === variantId)));
  };

  const handleOrderComplete = (_order: Order) => {
    setBag([]);
    setPromoCode('');
    void refreshCatalog();
  };

  const navigateToView = useCallback((next: AppView, scrollTop = true) => {
    setView(next);
    if (typeof window !== 'undefined') {
      const nextPath = viewToPath(next);
      if (window.location.pathname !== nextPath) {
        window.history.pushState({ view: next }, '', nextPath);
      }
      if (scrollTop) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }, []);

  useEffect(() => {
    document.title = VIEW_TITLES[view];
  }, [view]);

  useEffect(() => {
    const handlePopState = () => {
      setView(pathToView(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleNavigateHome = (category?: 'all' | 'stationery' | 'jewellery') => {
    navigateToView('home', false);
    if (category) {
      setCategoryFilter(category);
      window.setTimeout(() => {
        const el = document.getElementById('collection');
        if (category !== 'all' && el) {
          el.scrollIntoView({ behavior: 'smooth' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const bagCount = useMemo(() => bag.reduce((acc, item) => acc + item.quantity, 0), [bag]);

  const visibleProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (categoryFilter !== 'all' && p.categorySlug !== categoryFilter) return false;
      if (!q) return true;
      const loc = localizeProduct(p);
      return (
        p.name.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        loc.name.toLowerCase().includes(q) ||
        loc.subtitle.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q)
      );
    });
    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.priceCents - b.priceCents);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.priceCents - a.priceCents);
    return list;
  }, [products, categoryFilter, searchQuery, sortBy, localizeProduct]);

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <Header
        view={view}
        activeCategory={categoryFilter}
        bagCount={bagCount}
        onNavigateHome={handleNavigateHome}
        onNavigateView={(next) => navigateToView(next)}
        onOpenBag={() => setBagOpen(true)}
      />

      <main className="flex-1">
        {view === 'home' && (
          <>
            {/* Section 1: Storefront Hero Split */}
            <section className="max-w-[1280px] mx-auto px-5 sm:px-8 pt-6 sm:pt-10 pb-10">
              {/* Quiet regional language strip above the hero split */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-6 mb-6 border-b border-hairline">
                <p className="text-xs font-medium text-brass">
                  {t.hero.kicker}
                  {detectedGeo?.source === 'ip' && detectedGeo.region && (
                    <span className="text-ink-muted font-normal"> · {detectedGeo.region}</span>
                  )}
                </p>
                <LanguageSelect compact />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
                <div className="lg:col-span-5 flex flex-col justify-center py-2 lg:py-6 space-y-6">
                  <h1 className="font-display text-[clamp(2.4rem,4.1vw,3.75rem)] font-medium leading-[1.12] tracking-[-0.015em] text-ink [text-wrap:balance]">
                    {t.hero.title}
                  </h1>
                  <p className="text-[15px] leading-relaxed text-ink-secondary max-w-[44ch]">
                    {t.hero.description}
                  </p>
                  <div className="flex flex-wrap items-center gap-5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-pine hover:bg-pine-hover rounded-md transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {t.hero.ctaPrimary}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateToView('track')}
                      className="text-sm font-medium text-ink border-b border-ink-faint hover:border-ink pb-0.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {t.hero.ctaSecondary}
                    </button>
                  </div>
                </div>

                {/* Editorial Diptych Pairing */}
                <div className="lg:col-span-7 grid grid-cols-12 gap-4 items-stretch">
                  <div className="col-span-7 rounded-lg overflow-hidden border border-hairline">
                    <SafeImage
                      src="/src/assets/images/prod_kundan_necklace_1797762563607.jpg"
                      alt="Antique Kundan Collar Set on pale travertine stone"
                      className="w-full h-full aspect-[4/3] lg:aspect-auto"
                    />
                  </div>
                  <div className="col-span-5 grid grid-rows-2 gap-4">
                    <div className="rounded-lg overflow-hidden border border-hairline">
                      <SafeImage
                        src="/src/assets/images/prod_brass_pen_1797762562783.jpg"
                        alt="Brushed Brass Fountain Pen with obsidian inkwell"
                        className="w-full h-full aspect-[4/3] lg:aspect-auto"
                      />
                    </div>
                    <div className="rounded-lg overflow-hidden border border-hairline">
                      <SafeImage
                        src="/src/assets/images/prod_pearl_earrings_1797762562516.jpg"
                        alt="Baroque Pearl Arc Earrings in brushed gold"
                        className="w-full h-full aspect-[4/3] lg:aspect-auto"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* 4-column studio promise strip */}
              <div className="mt-10 pt-6 border-t border-hairline grid grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
                <div>
                  <p className="text-xs text-ink-muted">{t.promises.shippingLabel}</p>
                  <p className="font-medium text-ink mt-0.5 tabular-nums">{t.promises.shippingValue}</p>
                </div>
                <div>
                  <p className="text-xs text-ink-muted">{t.promises.paperLabel}</p>
                  <p className="font-medium text-ink mt-0.5 tabular-nums">{t.promises.paperValue}</p>
                </div>
                <div>
                  <p className="text-xs text-ink-muted">{t.promises.jewelleryLabel}</p>
                  <p className="font-medium text-ink mt-0.5">{t.promises.jewelleryValue}</p>
                </div>
                <div>
                  <p className="text-xs text-ink-muted">{t.promises.paymentLabel}</p>
                  <p className="font-medium text-ink mt-0.5">{t.promises.paymentValue}</p>
                </div>
              </div>
            </section>

            {/* Section 2: Featured Collection Grid */}
            <section id="collection" className="max-w-[1280px] mx-auto px-5 sm:px-8 py-14 border-t border-hairline">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
                <div className="space-y-1.5">
                  <h2 className="font-display text-3xl sm:text-4xl font-semibold text-ink">
                    {t.collection.title}
                  </h2>
                  <p className="text-sm text-ink-muted">{t.collection.subtitle}</p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <div className="inline-flex items-center gap-1 p-1 bg-surface-muted rounded-md">
                    {(
                      [
                        { id: 'all', label: t.collection.allPieces },
                        { id: 'stationery', label: t.collection.stationery },
                        { id: 'jewellery', label: t.collection.jewellery },
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategoryFilter(cat.id)}
                        className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                          categoryFilter === cat.id
                            ? 'bg-surface text-ink shadow-xs'
                            : 'text-ink-secondary hover:text-ink'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-ink-faint absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t.collection.searchPlaceholder}
                      aria-label={t.collection.searchPlaceholder}
                      className="h-9 pl-8 pr-3 w-full sm:w-[190px] text-xs bg-surface border border-hairline rounded-md text-ink placeholder:text-ink-faint"
                    />
                  </div>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as 'featured' | 'price-asc' | 'price-desc')}
                    aria-label="Sort products"
                    className="h-9 px-3 text-xs bg-surface border border-hairline rounded-md text-ink"
                  >
                    <option value="featured">{t.collection.sortFeatured}</option>
                    <option value="price-asc">{t.collection.sortPriceAsc}</option>
                    <option value="price-desc">{t.collection.sortPriceDesc}</option>
                  </select>
                </div>
              </div>

              {loadingProducts ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                  {[0, 1, 2, 3, 4, 5].map((n) => (
                    <div key={n} className="space-y-3">
                      <div className="aspect-[4/3] bg-surface-muted rounded-lg animate-pulse" />
                      <div className="h-4 w-24 bg-surface-muted rounded animate-pulse" />
                      <div className="h-5 w-48 bg-surface-muted rounded animate-pulse" />
                    </div>
                  ))}
                </div>
              ) : productsError ? (
                <div className="text-sm text-danger bg-danger-soft border border-danger-border rounded-md px-4 py-3">
                  {productsError}
                </div>
              ) : visibleProducts.length === 0 ? (
                <div className="py-14 text-center border border-hairline bg-surface rounded-lg">
                  <p className="font-display text-2xl text-ink mb-1">{t.collection.emptyTitle}</p>
                  <p className="text-sm text-ink-muted mb-4">{t.collection.emptyDesc}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setCategoryFilter('all');
                    }}
                    className="px-4 py-2 text-xs font-medium text-ink bg-surface-muted hover:bg-hairline rounded-md cursor-pointer"
                  >
                    {t.collection.resetFilters}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-10">
                  {visibleProducts.map((product) => {
                    const localized = localizeProduct(product);
                    const totalStock = product.variants.reduce((acc, v) => acc + v.stockQty, 0);
                    const inStock = totalStock > 0;
                    return (
                      <article
                        key={product.id}
                        className="group flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
                      >
                        <div>
                          <button
                            type="button"
                            onClick={() => setSelectedProduct(product)}
                            className="block w-full text-left rounded-lg overflow-hidden border border-hairline bg-surface-muted cursor-pointer"
                          >
                            <SafeImage
                              src={product.imageUrl}
                              alt={localized.name}
                              className="w-full aspect-[4/3]"
                              imgClassName="transition-transform duration-300 group-hover:scale-[1.03]"
                            />
                          </button>

                          <div className="mt-4 space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                              <div className="flex items-center gap-1.5 min-w-0 truncate">
                                <span>{localized.categoryName}</span>
                                {localized.badgeText && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-brass">{localized.badgeText}</span>
                                  </>
                                )}
                              </div>
                              <span
                                className={`whitespace-nowrap shrink-0 tabular-nums ${
                                  inStock ? 'text-ink-muted' : 'text-danger'
                                }`}
                              >
                                {inStock ? `${totalStock} ${t.collection.inStock}` : t.collection.soldOut}
                              </span>
                            </div>

                            <div className="flex items-baseline justify-between gap-3">
                              <button
                                type="button"
                                onClick={() => setSelectedProduct(product)}
                                className="text-left text-base font-semibold text-ink hover:text-pine-text transition-colors cursor-pointer truncate"
                              >
                                {localized.name}
                              </button>
                              <div className="flex items-baseline gap-2 shrink-0">
                                {product.compareAtCents && (
                                  <span className="font-mono text-xs text-ink-faint line-through tabular-nums">
                                    {formatMoneyExact(product.compareAtCents)}
                                  </span>
                                )}
                                <span className="font-mono text-[15px] font-medium text-ink tabular-nums">
                                  {formatMoneyExact(product.priceCents)}
                                </span>
                              </div>
                            </div>

                            <p className="text-xs text-ink-muted line-clamp-1">{localized.subtitle}</p>
                          </div>
                        </div>

                        <div className="mt-4 flex items-center gap-2">
                          <button
                            type="button"
                            disabled={!inStock}
                            onClick={() => handleQuickAdd(product)}
                            className="flex-1 h-9 text-xs font-medium text-white bg-pine hover:bg-pine-hover disabled:bg-hairline disabled:text-ink-muted rounded-md transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {inStock ? t.collection.addToBag : t.collection.outOfStock}
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedProduct(product)}
                            className="h-9 px-3.5 text-xs font-medium text-ink bg-surface border border-hairline hover:bg-surface-muted rounded-md transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {t.collection.options}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Section 3: Craftsmanship & Story Split */}
            <section className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16 border-t border-hairline">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
                <div className="lg:col-span-6 grid grid-cols-2 gap-4">
                  <div className="rounded-lg overflow-hidden border border-hairline">
                    <SafeImage
                      src="/src/assets/images/prod_wax_seal_set_1797762564901.jpg"
                      alt="Botanical walnut and brass wax seal kit"
                      className="w-full h-full aspect-[4/3] lg:aspect-auto"
                    />
                  </div>
                  <div className="rounded-lg overflow-hidden border border-hairline">
                    <SafeImage
                      src="/src/assets/images/prod_gold_cuff_1797762563163.jpg"
                      alt="Hammered gold-plated cuff bracelet and stacking rings"
                      className="w-full h-full aspect-[4/3] lg:aspect-auto"
                    />
                  </div>
                </div>

                <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
                  <p className="text-xs font-medium text-brass">{t.story.kicker}</p>
                  <h2 className="font-display text-3xl sm:text-4xl font-semibold text-ink leading-tight [text-wrap:balance]">
                    {t.story.title}
                  </h2>
                  <p className="text-sm sm:text-[15px] leading-relaxed text-ink-secondary">{t.story.body}</p>
                  <div className="pt-2 flex flex-wrap gap-6 text-xs text-ink-secondary">
                    <div>
                      <span className="block font-mono text-lg font-semibold text-ink tabular-nums">120 gsm</span>
                      <span>{t.story.statPaper}</span>
                    </div>
                    <div>
                      <span className="block font-mono text-lg font-semibold text-ink tabular-nums">18k</span>
                      <span>{t.story.statGold}</span>
                    </div>
                    <div>
                      <span className="block font-mono text-lg font-semibold text-ink tabular-nums">24 hrs</span>
                      <span>{t.story.statDispatch}</span>
                    </div>
                  </div>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => handleNavigateHome('stationery')}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-pine-text hover:underline cursor-pointer"
                    >
                      {t.story.cta}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {view === 'checkout' && (
          <CheckoutView
            items={bag}
            promoCode={promoCode}
            razorpayConfigured={config.razorpayConfigured}
            onPromoCodeChange={setPromoCode}
            onBackToShop={() => handleNavigateHome('all')}
            onOrderComplete={handleOrderComplete}
            onTrackOrder={(orderNumber, email) => {
              setTrackPrefill({ orderNumber, email });
              navigateToView('track');
            }}
            onNavigatePolicy={(page) => navigateToView(page)}
          />
        )}

        {view === 'track' && (
          <OrderTrackingView initialOrderNumber={trackPrefill.orderNumber} initialEmail={trackPrefill.email} />
        )}

        {isPolicyView(view) && (
          <PolicyPages activePage={view} config={config} onNavigate={(next) => navigateToView(next)} />
        )}

        {view === 'vendor' && <VendorDashboard onCatalogMutated={() => void refreshCatalog()} />}
      </main>

      {/* Clean Footer with Payment Gateway Compliance Links */}
      {view !== 'vendor' && (
        <footer className="border-t border-hairline bg-surface">
          <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-10 flex flex-col gap-7">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
              <div>
                <BrandLogo className="h-9 w-auto object-contain" />
                <p className="text-xs text-ink-muted mt-1.5">{t.footer.tagline}</p>
              </div>
              <LanguageSelect />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-6 border-t border-surface-muted text-xs">
              <div className="space-y-2.5">
                <p className="font-semibold text-ink">Shop</p>
                <div className="flex flex-col items-start gap-2 text-ink-secondary">
                  <button type="button" onClick={() => handleNavigateHome('all')} className="hover:text-ink cursor-pointer">
                    {t.nav.shop}
                  </button>
                  <button type="button" onClick={() => handleNavigateHome('stationery')} className="hover:text-ink cursor-pointer">
                    {t.nav.stationery}
                  </button>
                  <button type="button" onClick={() => handleNavigateHome('jewellery')} className="hover:text-ink cursor-pointer">
                    {t.nav.jewellery}
                  </button>
                  <a
                    href={VIEW_PATHS.track}
                    onClick={(e) => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                      e.preventDefault();
                      navigateToView('track');
                    }}
                    className="hover:text-ink"
                  >
                    {t.nav.trackOrder}
                  </a>
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="font-semibold text-ink">Company</p>
                <div className="flex flex-col items-start gap-2 text-ink-secondary">
                  {POLICY_LINKS.filter((p) => p.view === 'about' || p.view === 'contact').map((item) => (
                    <a
                      key={item.view}
                      href={item.path}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                        e.preventDefault();
                        navigateToView(item.view);
                      }}
                      className="hover:text-ink"
                    >
                      {item.label}
                    </a>
                  ))}
                  <a
                    href={VIEW_PATHS.vendor}
                    onClick={(e) => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                      e.preventDefault();
                      navigateToView('vendor');
                    }}
                    className="hover:text-ink"
                  >
                    {t.nav.vendor}
                  </a>
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="font-semibold text-ink">Policies</p>
                <div className="flex flex-col items-start gap-2 text-ink-secondary">
                  {POLICY_LINKS.filter((p) => p.view !== 'about' && p.view !== 'contact').map((item) => (
                    <a
                      key={item.view}
                      href={item.path}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                        e.preventDefault();
                        navigateToView(item.view);
                      }}
                      className="hover:text-ink"
                    >
                      {item.label}
                    </a>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="font-semibold text-ink">Customer Support</p>
                <div className="flex flex-col gap-1.5 text-ink-secondary">
                  <a href={`mailto:${MERCHANT_INFO.supportEmail}`} className="text-pine-text hover:underline">
                    {MERCHANT_INFO.supportEmail}
                  </a>
                  <p>{MERCHANT_INFO.supportPhone}</p>
                  <p className="text-ink-muted leading-relaxed">
                    {MERCHANT_INFO.registeredAddress[1]}, {MERCHANT_INFO.registeredAddress[2]}
                  </p>
                  <p className="text-ink-muted">Secure INR payments via Razorpay</p>
                </div>
              </div>
            </div>

            <div className="pt-5 border-t border-surface-muted flex flex-wrap items-center justify-between gap-3 text-xs text-ink-faint">
              <span>
                © {new Date().getFullYear()} {MERCHANT_INFO.brandName} · Operated by {MERCHANT_INFO.legalEntityName}
              </span>
              <span>{MERCHANT_INFO.gstin}</span>
            </div>
          </div>
        </footer>
      )}

      {/* Overlays */}
      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddToBag={handleAddToBag}
      />

      <BagDrawer
        open={bagOpen}
        items={bag}
        products={products}
        freeShippingThresholdCents={config.freeShippingThresholdCents}
        promoCode={promoCode}
        onPromoCodeChange={setPromoCode}
        onClose={() => setBagOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onProceedToCheckout={() => {
          setBagOpen(false);
          navigateToView('checkout');
        }}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 text-xs font-medium text-toast-ink bg-toast rounded-md shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

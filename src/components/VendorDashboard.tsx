import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Archive,
  BarChart3,
  Database,
  Download,
  History,
  Lock,
  LogOut,
  Minus,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AuthStatus,
  InventoryLog,
  Order,
  OrderStatus,
  Product,
  VendorAnalytics,
  VendorEvent,
} from '../shared/types.ts';
import {
  adjustInventory,
  claimVendorPassword,
  createVendorProduct,
  downloadVendorFile,
  fetchVendorAnalytics,
  fetchVendorAuthStatus,
  fetchVendorInventoryLogs,
  fetchVendorOrders,
  fetchVendorProducts,
  loginVendor,
  updateVendorOrder,
  updateVendorProduct,
} from '../lib/api.ts';
import { formatDate, formatDateTime, formatMoney, formatMoneyExact, ORDER_STATUS_META } from '../lib/format.ts';
import { SafeImage } from './SafeImage.tsx';
import { BrandLogo } from './BrandLogo.tsx';

type VendorTab = 'overview' | 'inventory' | 'orders' | 'logs' | 'exports';

const PRESET_IMAGES = [
  { label: 'Linen Journal', url: '/src/assets/images/prod_linen_notebook_1797762563396.jpg' },
  { label: 'Brass Fountain Pen', url: '/src/assets/images/prod_brass_pen_1797762562783.jpg' },
  { label: 'Wax Seal Kit', url: '/src/assets/images/prod_wax_seal_set_1797762564901.jpg' },
  { label: 'Baroque Pearl Earrings', url: '/src/assets/images/prod_pearl_earrings_1797762562516.jpg' },
  { label: 'Hammered Gold Cuff', url: '/src/assets/images/prod_gold_cuff_1797762563163.jpg' },
  { label: 'Kundan Collar Set', url: '/src/assets/images/prod_kundan_necklace_1797762563607.jpg' },
];

interface VendorDashboardProps {
  onCatalogMutated: () => void;
}

export function VendorDashboard({ onCatalogMutated }: VendorDashboardProps) {
  // Token kept strictly in React memory (never persisted to localStorage / sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [tab, setTab] = useState<VendorTab>('overview');
  const [analytics, setAnalytics] = useState<VendorAnalytics | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [logs, setLogs] = useState<InventoryLog[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [liveNotice, setLiveNotice] = useState<string | null>(null);

  // Filters
  const [invSearch, setInvSearch] = useState('');
  const [invCategory, setInvCategory] = useState<'all' | 'stationery' | 'jewellery'>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');

  // Modals / Drawers
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderDraftStatus, setOrderDraftStatus] = useState<OrderStatus>('paid');
  const [orderDraftCarrier, setOrderDraftCarrier] = useState('');
  const [orderDraftTracking, setOrderDraftTracking] = useState('');
  const [orderDraftNotes, setOrderDraftNotes] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);

  const [showAddProduct, setShowAddProduct] = useState(false);
  const [newProd, setNewProd] = useState({
    name: '',
    sku: '',
    categoryId: 'cat_stationery' as 'cat_stationery' | 'cat_jewellery',
    subtitle: '',
    description: '',
    materials: '',
    dimensions: '',
    priceDollars: '42',
    imageUrl: PRESET_IMAGES[0].url,
    badgeText: '',
    variantLabel: 'Standard',
    stockQty: '15',
    lowStockThreshold: '5',
  });
  const [savingProduct, setSavingProduct] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editDraft, setEditDraft] = useState({ name: '', subtitle: '', priceDollars: '', badgeText: '', active: true });

  const noticeTimerRef = useRef<number | null>(null);

  const flashNotice = useCallback((text: string) => {
    setLiveNotice(text);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setLiveNotice(null), 4000);
  }, []);

  useEffect(() => {
    fetchVendorAuthStatus()
      .then((status) => setAuthStatus(status))
      .catch(() => setAuthStatus({ vendorConfigured: true, source: 'env' }))
      .finally(() => setAuthLoading(false));
  }, []);

  const refreshAll = useCallback(
    async (activeToken: string) => {
      setLoadingData(true);
      setDataError(null);
      try {
        const [a, p, o, l] = await Promise.all([
          fetchVendorAnalytics(activeToken),
          fetchVendorProducts(activeToken),
          fetchVendorOrders(activeToken),
          fetchVendorInventoryLogs(activeToken),
        ]);
        setAnalytics(a);
        setProducts(p);
        setOrders(o);
        setLogs(l);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unable to load dashboard data.';
        if (msg.toLowerCase().includes('session') || msg.toLowerCase().includes('authentication')) {
          setToken(null);
          setAuthError('Your session expired. Please sign in again.');
        } else {
          setDataError(msg);
        }
      } finally {
        setLoadingData(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!token) return;
    void refreshAll(token);
  }, [token, refreshAll]);

  // Authenticated SSE stream using fetch reader (never passes bearer token in URL)
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();

    async function connectStream() {
      try {
        const res = await fetch('/api/vendor/stream', {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!res.ok || !res.body) return;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!controller.signal.aborted) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';
          for (const frame of frames) {
            const line = frame.split('\n').find((l) => l.startsWith('data: '));
            if (!line) continue;
            try {
              const event = JSON.parse(line.slice(6)) as VendorEvent;
              if (event.type !== 'heartbeat') {
                if (event.summary) flashNotice(event.summary);
                void refreshAll(token!);
                if (event.type === 'product_updated' || event.type === 'inventory_updated' || event.type === 'order_created') {
                  onCatalogMutated();
                }
              }
            } catch {
              // ignore malformed keepalive chunk
            }
          }
        }
      } catch {
        // stream aborted or closed
      }
    }

    void connectStream();
    return () => controller.abort();
  }, [token, refreshAll, flashNotice, onCatalogMutated]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!authStatus?.vendorConfigured && passwordInput !== confirmPasswordInput) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const session = authStatus?.vendorConfigured
        ? await loginVendor(passwordInput)
        : await claimVendorPassword(passwordInput);
      setToken(session.token);
      setAuthStatus({ vendorConfigured: true, source: authStatus?.source === 'env' ? 'env' : 'stored' });
      setPasswordInput('');
      setConfirmPasswordInput('');
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleQuickAdjust = async (productId: string, variantId: string, deltaQty: number) => {
    if (!token) return;
    try {
      await adjustInventory(token, {
        productId,
        variantId,
        deltaQty,
        reason: deltaQty > 0 ? 'restock' : 'adjustment',
        note: deltaQty > 0 ? `Restocked +${deltaQty} units` : `Adjusted ${deltaQty} units`,
      });
      await refreshAll(token);
      onCatalogMutated();
    } catch (err: unknown) {
      flashNotice(err instanceof Error ? err.message : 'Could not update stock.');
    }
  };

  const handleOpenOrder = (order: Order) => {
    setSelectedOrder(order);
    setOrderDraftStatus(order.status);
    setOrderDraftCarrier(order.carrier || '');
    setOrderDraftTracking(order.trackingNumber || '');
    setOrderDraftNotes(order.notes || '');
  };

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedOrder) return;
    setSavingOrder(true);
    try {
      const updated = await updateVendorOrder(token, selectedOrder.id, {
        status: orderDraftStatus,
        carrier: orderDraftCarrier || null,
        trackingNumber: orderDraftTracking || null,
        notes: orderDraftNotes || null,
      });
      setSelectedOrder(updated);
      await refreshAll(token);
      onCatalogMutated();
      flashNotice(`Updated ${updated.orderNumber} to ${ORDER_STATUS_META[updated.status].label}`);
    } catch (err: unknown) {
      flashNotice(err instanceof Error ? err.message : 'Could not update order.');
    } finally {
      setSavingOrder(false);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingProduct(true);
    try {
      const priceCents = Math.round(Number(newProd.priceDollars) * 100);
      await createVendorProduct(token, {
        name: newProd.name,
        sku: newProd.sku,
        categoryId: newProd.categoryId,
        subtitle: newProd.subtitle,
        description: newProd.description,
        materials: newProd.materials,
        dimensions: newProd.dimensions,
        priceCents,
        imageUrl: newProd.imageUrl,
        badgeText: newProd.badgeText || null,
        variantLabel: newProd.variantLabel,
        stockQty: Math.max(0, Math.round(Number(newProd.stockQty))),
        lowStockThreshold: Math.max(0, Math.round(Number(newProd.lowStockThreshold))),
      });
      setShowAddProduct(false);
      setNewProd({
        name: '',
        sku: '',
        categoryId: 'cat_stationery',
        subtitle: '',
        description: '',
        materials: '',
        dimensions: '',
        priceDollars: '42',
        imageUrl: PRESET_IMAGES[0].url,
        badgeText: '',
        variantLabel: 'Standard',
        stockQty: '15',
        lowStockThreshold: '5',
      });
      await refreshAll(token);
      onCatalogMutated();
      flashNotice('New product added to catalog.');
    } catch (err: unknown) {
      flashNotice(err instanceof Error ? err.message : 'Could not create product.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleSaveEditProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !editingProduct) return;
    setSavingProduct(true);
    try {
      await updateVendorProduct(token, editingProduct.id, {
        name: editDraft.name,
        subtitle: editDraft.subtitle,
        priceCents: Math.round(Number(editDraft.priceDollars) * 100),
        badgeText: editDraft.badgeText || null,
        active: editDraft.active,
      });
      setEditingProduct(null);
      await refreshAll(token);
      onCatalogMutated();
      flashNotice('Product updated.');
    } catch (err: unknown) {
      flashNotice(err instanceof Error ? err.message : 'Could not update product.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDownload = async (url: string, filename: string) => {
    if (!token) return;
    try {
      await downloadVendorFile(token, url, filename);
      flashNotice(`Downloaded ${filename}`);
    } catch (err: unknown) {
      flashNotice(err instanceof Error ? err.message : 'Download failed.');
    }
  };

  // Auth Gate UI
  if (!token) {
    const isClaimMode = authStatus && !authStatus.vendorConfigured;
    return (
      <section className="max-w-[440px] mx-auto px-5 py-16 sm:py-24">
        <div className="bg-surface border border-hairline rounded-lg p-7 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-md bg-pine-soft text-pine-text flex items-center justify-center mb-3">
              <Lock className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <h1 className="font-display text-3xl font-semibold text-ink">
              {authLoading ? 'Loading…' : isClaimMode ? 'Set Up Vendor Access' : 'Vendor Sign In'}
            </h1>
            <p className="text-sm text-ink-muted leading-relaxed">
              {isClaimMode
                ? 'Choose a vendor password (minimum 6 characters) to unlock inventory management, order fulfillment, and real-time analytics.'
                : 'Sign in with your vendor password to manage stock, track orders, and export store records.'}
            </p>
          </div>

          {!authLoading && (
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <div>
                <label htmlFor="vendor-pass" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  {isClaimMode ? 'Create vendor password' : 'Vendor password'}
                </label>
                <input
                  id="vendor-pass"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={isClaimMode ? 'new-password' : 'current-password'}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-canvas border border-hairline rounded-md text-ink"
                  placeholder="Enter password"
                />
              </div>

              {isClaimMode && (
                <div>
                  <label htmlFor="vendor-pass-confirm" className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Confirm password
                  </label>
                  <input
                    id="vendor-pass-confirm"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmPasswordInput}
                    onChange={(e) => setConfirmPasswordInput(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-canvas border border-hairline rounded-md text-ink"
                    placeholder="Re-enter password"
                  />
                </div>
              )}

              {authError && (
                <p className="text-xs text-danger bg-danger-soft border border-danger-border rounded-md px-3 py-2">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full h-10 text-sm font-medium text-white bg-pine hover:bg-pine-hover rounded-md transition-colors cursor-pointer"
              >
                {authSubmitting
                  ? 'Verifying…'
                  : isClaimMode
                    ? 'Save Password & Open Dashboard'
                    : 'Sign In to Dashboard'}
              </button>
            </form>
          )}
        </div>
      </section>
    );
  }

  const filteredProducts = products.filter((p) => {
    if (invCategory !== 'all' && p.categorySlug !== invCategory) return false;
    if (invSearch.trim()) {
      const q = invSearch.trim().toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.variants.some((v) => v.sku.toLowerCase().includes(q) || v.label.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const filteredOrders = orders.filter((o) => {
    if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
    if (orderSearch.trim()) {
      const q = orderSearch.trim().toLowerCase();
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q) ||
        (o.trackingNumber || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const navItems: Array<{ id: VendorTab; label: string; icon: typeof BarChart3 }> = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'inventory', label: 'Inventory', icon: Package },
    { id: 'orders', label: 'Orders', icon: ShoppingBag },
    { id: 'logs', label: 'Stock Log', icon: History },
    { id: 'exports', label: 'Schema & Exports', icon: Database },
  ];

  return (
    <div className="max-w-[1440px] mx-auto flex flex-col lg:flex-row min-h-[calc(100vh-4rem)]">
      {/* Sidebar */}
      <aside className="lg:w-[240px] shrink-0 bg-surface border-b lg:border-b-0 lg:border-r border-hairline p-4 lg:p-5 flex flex-col justify-between gap-4">
        <div className="space-y-4">
          <div className="px-2 hidden lg:block space-y-1">
            <p className="text-xs text-ink-muted">Merchant Console</p>
            <h1>
              <BrandLogo className="h-9 w-auto object-contain" />
            </h1>
          </div>

          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0" aria-label="Vendor navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-pine-soft text-pine-text'
                      : 'text-ink-secondary hover:bg-surface-muted hover:text-ink'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={() => setToken(null)}
          className="hidden lg:inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-ink-secondary hover:text-ink hover:bg-surface-muted rounded-md cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 p-5 sm:p-8 space-y-6">
        {/* Context bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-hairline">
          <div>
            <p className="text-xs text-ink-muted">
              Vendor Dashboard / {navItems.find((n) => n.id === tab)?.label}
            </p>
            <h2 className="font-display text-3xl font-semibold text-ink">
              {tab === 'overview' && 'Sales & Real-Time Analytics'}
              {tab === 'inventory' && 'Inventory & Catalog'}
              {tab === 'orders' && 'Order Fulfillment & Tracking'}
              {tab === 'logs' && 'Stock Movement Ledger'}
              {tab === 'exports' && 'MySQL Schema & Data Exports'}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {liveNotice && (
              <span className="text-xs text-pine-text bg-pine-soft px-3 py-1.5 rounded-md whitespace-nowrap">
                {liveNotice}
              </span>
            )}
            <button
              type="button"
              onClick={() => void refreshAll(token)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-ink-secondary bg-surface border border-hairline hover:bg-surface-muted rounded-md cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            {tab === 'inventory' && (
              <button
                type="button"
                onClick={() => setShowAddProduct(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-pine hover:bg-pine-hover rounded-md cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Product
              </button>
            )}
          </div>
        </div>

        {dataError && (
          <div className="text-sm text-danger bg-danger-soft border border-danger-border rounded-md px-4 py-3">
            {dataError}
          </div>
        )}

        {/* OVERVIEW TAB */}
        {tab === 'overview' && analytics && (
          <div className="space-y-6">
            {/* 4 KPI Summary Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-surface border border-hairline rounded-lg p-5">
                <p className="text-xs text-ink-muted">Gross Revenue</p>
                <p className="font-mono text-2xl font-semibold text-ink tabular-nums mt-1.5">
                  {formatMoney(analytics.totalRevenueCents)}
                </p>
                <p
                  className={`text-xs mt-1 tabular-nums ${
                    analytics.revenueGrowthPercent >= 0 ? 'text-success' : 'text-danger'
                  }`}
                >
                  {analytics.revenueGrowthPercent >= 0 ? '+' : ''}
                  {analytics.revenueGrowthPercent}% vs prior 7 days
                </p>
              </div>

              <div className="bg-surface border border-hairline rounded-lg p-5">
                <p className="text-xs text-ink-muted">Completed Orders</p>
                <p className="font-mono text-2xl font-semibold text-ink tabular-nums mt-1.5">
                  {analytics.orderCount}
                </p>
                <p className="text-xs text-ink-muted mt-1 tabular-nums">
                  {analytics.totalUnitsSold} units sold
                </p>
              </div>

              <div className="bg-surface border border-hairline rounded-lg p-5">
                <p className="text-xs text-ink-muted">Avg. Order Value</p>
                <p className="font-mono text-2xl font-semibold text-ink tabular-nums mt-1.5">
                  {formatMoneyExact(analytics.averageOrderValueCents)}
                </p>
                <p className="text-xs text-ink-muted mt-1 tabular-nums">
                  {analytics.statusCounts.paid + analytics.statusCounts.processing} awaiting dispatch
                </p>
              </div>

              <div className="bg-surface border border-hairline rounded-lg p-5">
                <p className="text-xs text-ink-muted">Inventory Alerts</p>
                <p className="font-mono text-2xl font-semibold text-ink tabular-nums mt-1.5">
                  {analytics.lowStockCount + analytics.outOfStockCount}
                </p>
                <p className="text-xs text-warning mt-1 tabular-nums">
                  {analytics.lowStockCount} low · {analytics.outOfStockCount} out of stock
                </p>
              </div>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              <div className="xl:col-span-8 bg-surface border border-hairline rounded-lg p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-ink">14-Day Revenue Trend</h3>
                  <span className="text-xs text-ink-muted tabular-nums">INR · Daily</span>
                </div>
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={analytics.dailyTrend} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                      <defs>
                        <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--theme-pine-text)" stopOpacity={0.24} />
                          <stop offset="100%" stopColor="var(--theme-pine-text)" stopOpacity={0.01} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="var(--theme-surface-muted)" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--theme-ink-muted)' }} axisLine={false} tickLine={false} />
                      <YAxis
                        tickFormatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`}
                        tick={{ fontSize: 11, fill: 'var(--theme-ink-muted)' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        formatter={(value: unknown) => [`₹${Number(value).toLocaleString('en-IN')}`, 'Revenue']}
                        contentStyle={{
                          borderRadius: '6px',
                          backgroundColor: 'var(--theme-surface)',
                          border: '1px solid var(--theme-hairline)',
                          color: 'var(--theme-ink)',
                          fontSize: '12px',
                        }}
                        itemStyle={{ color: 'var(--theme-ink)' }}
                        labelStyle={{ color: 'var(--theme-ink-secondary)' }}
                      />
                      <Area
                        type="monotone"
                        dataKey="revenueDollars"
                        stroke="var(--theme-pine-text)"
                        strokeWidth={2}
                        fill="url(#revFill)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="xl:col-span-4 bg-surface border border-hairline rounded-lg p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-ink">Revenue by Category</h3>
                  <span className="text-xs text-ink-muted">Share</span>
                </div>
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.categoryBreakdown} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                      <CartesianGrid stroke="var(--theme-surface-muted)" vertical={false} />
                      <XAxis dataKey="category" tick={{ fontSize: 12, fill: 'var(--theme-ink-secondary)' }} axisLine={false} tickLine={false} />
                      <YAxis
                        tickFormatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`}
                        tick={{ fontSize: 11, fill: 'var(--theme-ink-muted)' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        formatter={(value: unknown) => [`₹${Number(value).toLocaleString('en-IN')}`, 'Revenue']}
                        contentStyle={{
                          borderRadius: '6px',
                          backgroundColor: 'var(--theme-surface)',
                          border: '1px solid var(--theme-hairline)',
                          color: 'var(--theme-ink)',
                          fontSize: '12px',
                        }}
                        itemStyle={{ color: 'var(--theme-ink)' }}
                        labelStyle={{ color: 'var(--theme-ink-secondary)' }}
                      />
                      <Bar dataKey="revenueDollars" fill="var(--theme-brass)" radius={[4, 4, 0, 0]} maxBarSize={64} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Lower row: Low Stock Alerts + Top Products */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              <div className="xl:col-span-6 bg-surface border border-hairline rounded-lg p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-ink">Low Stock Restock Queue</h3>
                  <button
                    type="button"
                    onClick={() => setTab('inventory')}
                    className="text-xs text-pine-text hover:underline cursor-pointer"
                  >
                    Manage all
                  </button>
                </div>
                {analytics.lowStockVariants.length === 0 ? (
                  <p className="text-sm text-ink-muted py-4">All variants are comfortably above threshold.</p>
                ) : (
                  <div className="divide-y divide-surface-muted">
                    {analytics.lowStockVariants.map((item) => (
                      <div key={item.variantId} className="py-3 flex items-center gap-3">
                        <SafeImage src={item.imageUrl} alt={item.productName} className="w-10 h-10 rounded shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-ink truncate">{item.productName}</p>
                          <p className="text-xs text-ink-muted">
                            {item.variantLabel} · <span className="font-mono">{item.sku}</span>
                          </p>
                        </div>
                        <span
                          className={`text-xs font-mono font-medium tabular-nums ${
                            item.stockQty === 0 ? 'text-danger' : 'text-warning'
                          }`}
                        >
                          {item.stockQty} left
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleQuickAdjust(item.productId, item.variantId, 10)}
                          className="px-2.5 py-1.5 text-xs font-medium text-pine-text bg-pine-soft hover:bg-pine-soft-hover rounded cursor-pointer whitespace-nowrap"
                        >
                          +10 Restock
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="xl:col-span-6 bg-surface border border-hairline rounded-lg p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-ink">Top Selling Pieces</h3>
                  <span className="text-xs text-ink-muted">By revenue</span>
                </div>
                <div className="divide-y divide-surface-muted">
                  {analytics.topProducts.map((tp) => (
                    <div key={tp.productId} className="py-3 flex items-center gap-3">
                      <SafeImage src={tp.imageUrl} alt={tp.name} className="w-10 h-10 rounded shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-ink truncate">{tp.name}</p>
                        <p className="text-xs text-ink-muted">
                          {tp.categoryName} · <span className="tabular-nums">{tp.unitsSold} sold</span>
                        </p>
                      </div>
                      <span className="font-mono text-sm font-medium text-ink tabular-nums">
                        {formatMoneyExact(tp.revenueCents)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Recent Orders */}
            <div className="bg-surface border border-hairline rounded-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-hairline flex items-center justify-between">
                <h3 className="text-sm font-semibold text-ink">Recent Orders</h3>
                <button
                  type="button"
                  onClick={() => setTab('orders')}
                  className="text-xs text-pine-text hover:underline cursor-pointer"
                >
                  View all orders
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-ink-muted border-b border-hairline bg-canvas">
                      <th className="py-2.5 px-6 font-medium">Order</th>
                      <th className="py-2.5 px-4 font-medium">Customer</th>
                      <th className="py-2.5 px-4 font-medium">Date</th>
                      <th className="py-2.5 px-4 font-medium">Status</th>
                      <th className="py-2.5 px-6 font-medium text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-muted">
                    {analytics.recentOrders.map((order) => (
                      <tr
                        key={order.id}
                        onClick={() => handleOpenOrder(order)}
                        className="hover:bg-canvas cursor-pointer transition-colors"
                      >
                        <td className="py-3 px-6 font-mono text-xs font-medium text-ink">{order.orderNumber}</td>
                        <td className="py-3 px-4 text-ink">{order.customerName}</td>
                        <td className="py-3 px-4 text-xs text-ink-muted whitespace-nowrap">
                          {formatDate(order.createdAt)}
                        </td>
                        <td className={`py-3 px-4 text-xs font-medium ${ORDER_STATUS_META[order.status].colorClass}`}>
                          {ORDER_STATUS_META[order.status].label}
                        </td>
                        <td className="py-3 px-6 font-mono text-xs font-medium text-ink text-right tabular-nums">
                          {formatMoneyExact(order.totalCents)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* INVENTORY TAB */}
        {tab === 'inventory' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-[340px]">
                <Search className="w-4 h-4 text-ink-faint absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={invSearch}
                  onChange={(e) => setInvSearch(e.target.value)}
                  placeholder="Search product or SKU…"
                  className="w-full h-9 pl-9 pr-3 text-sm bg-surface border border-hairline rounded-md"
                />
              </div>
              <div className="inline-flex items-center gap-1 p-1 bg-surface-muted rounded-md self-start">
                {(['all', 'stationery', 'jewellery'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setInvCategory(cat)}
                    className={`px-3 py-1 text-xs font-medium rounded capitalize cursor-pointer whitespace-nowrap ${
                      invCategory === cat ? 'bg-surface text-ink shadow-xs' : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-surface border border-hairline rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-ink-muted border-b border-hairline bg-canvas">
                      <th className="py-3 px-5 font-medium">Product / Variant</th>
                      <th className="py-3 px-4 font-medium">SKU</th>
                      <th className="py-3 px-4 font-medium">Category</th>
                      <th className="py-3 px-4 font-medium text-right">Price</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-4 font-medium text-right">Stock Control</th>
                      <th className="py-3 px-5 font-medium text-right">Edit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-muted">
                    {filteredProducts.flatMap((product) =>
                      product.variants.map((variant, idx) => {
                        const unitPrice = product.priceCents + variant.priceDeltaCents;
                        const statusLabel = !product.active
                          ? 'Archived'
                          : variant.stockQty === 0
                            ? 'Out of Stock'
                            : variant.stockQty <= variant.lowStockThreshold
                              ? 'Low Stock'
                              : 'In Stock';
                        const statusClass = !product.active
                          ? 'text-ink-muted'
                          : variant.stockQty === 0
                            ? 'text-danger'
                            : variant.stockQty <= variant.lowStockThreshold
                              ? 'text-warning'
                              : 'text-success';
                        return (
                          <tr key={variant.id} className="hover:bg-canvas">
                            <td className="py-3 px-5">
                              <div className="flex items-center gap-3">
                                <SafeImage
                                  src={product.imageUrl}
                                  alt={product.name}
                                  className="w-10 h-10 rounded shrink-0"
                                />
                                <div className="min-w-0">
                                  <p className="font-medium text-ink truncate">{product.name}</p>
                                  <p className="text-xs text-ink-muted truncate">{variant.label}</p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-ink-secondary whitespace-nowrap">
                              {variant.sku}
                            </td>
                            <td className="py-3 px-4 text-xs text-ink-secondary">{product.categoryName}</td>
                            <td className="py-3 px-4 font-mono text-xs font-medium text-ink text-right tabular-nums">
                              {formatMoneyExact(unitPrice)}
                            </td>
                            <td className={`py-3 px-4 text-xs font-medium whitespace-nowrap ${statusClass}`}>
                              {statusLabel}
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  disabled={variant.stockQty === 0}
                                  onClick={() => void handleQuickAdjust(product.id, variant.id, -1)}
                                  className="w-7 h-7 inline-flex items-center justify-center border border-hairline rounded hover:bg-surface-muted disabled:opacity-35 cursor-pointer"
                                  aria-label={`Decrease stock for ${variant.sku}`}
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="w-9 text-center font-mono text-xs font-semibold tabular-nums text-ink">
                                  {variant.stockQty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void handleQuickAdjust(product.id, variant.id, 1)}
                                  className="w-7 h-7 inline-flex items-center justify-center border border-hairline rounded hover:bg-surface-muted cursor-pointer"
                                  aria-label={`Increase stock for ${variant.sku}`}
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleQuickAdjust(product.id, variant.id, 10)}
                                  className="px-2 h-7 text-[11px] font-medium text-pine-text bg-pine-soft hover:bg-pine-soft-hover rounded cursor-pointer whitespace-nowrap"
                                >
                                  +10
                                </button>
                              </div>
                            </td>
                            <td className="py-3 px-5 text-right">
                              {idx === 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingProduct(product);
                                    setEditDraft({
                                      name: product.name,
                                      subtitle: product.subtitle,
                                      priceDollars: (product.priceCents / 100).toFixed(2),
                                      badgeText: product.badgeText || '',
                                      active: product.active,
                                    });
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-ink-secondary border border-hairline rounded hover:bg-surface-muted hover:text-ink cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                  Edit
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      }),
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ORDERS TAB */}
        {tab === 'orders' && (
          <div className="space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-[340px]">
                <Search className="w-4 h-4 text-ink-faint absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search order #, customer, tracking…"
                  className="w-full h-9 pl-9 pr-3 text-sm bg-surface border border-hairline rounded-md"
                />
              </div>

              <div className="inline-flex items-center gap-1 p-1 bg-surface-muted rounded-md overflow-x-auto max-w-full">
                {(['all', 'paid', 'processing', 'shipped', 'delivered', 'cancelled'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setOrderStatusFilter(st)}
                    className={`px-3 py-1 text-xs font-medium rounded capitalize cursor-pointer whitespace-nowrap shrink-0 ${
                      orderStatusFilter === st
                        ? 'bg-surface text-ink shadow-xs'
                        : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {st === 'paid' ? 'Placed' : st}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-surface border border-hairline rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-ink-muted border-b border-hairline bg-canvas">
                      <th className="py-3 px-5 font-medium">Order</th>
                      <th className="py-3 px-4 font-medium">Customer</th>
                      <th className="py-3 px-4 font-medium">Date</th>
                      <th className="py-3 px-4 font-medium">Items</th>
                      <th className="py-3 px-4 font-medium">Tracking</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-5 font-medium text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-muted">
                    {filteredOrders.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-sm text-ink-muted">
                          No orders match the current filter.
                        </td>
                      </tr>
                    ) : (
                      filteredOrders.map((order) => (
                        <tr
                          key={order.id}
                          onClick={() => handleOpenOrder(order)}
                          className="hover:bg-canvas cursor-pointer"
                        >
                          <td className="py-3 px-5 font-mono text-xs font-medium text-ink whitespace-nowrap">
                            {order.orderNumber}
                          </td>
                          <td className="py-3 px-4">
                            <p className="text-ink font-medium">{order.customerName}</p>
                            <p className="text-xs text-ink-muted">{order.customerEmail}</p>
                          </td>
                          <td className="py-3 px-4 text-xs text-ink-muted whitespace-nowrap">
                            {formatDate(order.createdAt)}
                          </td>
                          <td className="py-3 px-4 font-mono text-xs tabular-nums text-ink-secondary">
                            {order.items.reduce((s, i) => s + i.quantity, 0)}
                          </td>
                          <td className="py-3 px-4 text-xs text-ink-secondary font-mono">
                            {order.trackingNumber ? `${order.carrier || ''} ${order.trackingNumber}` : '—'}
                          </td>
                          <td className={`py-3 px-4 text-xs font-medium ${ORDER_STATUS_META[order.status].colorClass}`}>
                            {ORDER_STATUS_META[order.status].label}
                          </td>
                          <td className="py-3 px-5 font-mono text-xs font-medium text-ink text-right tabular-nums">
                            {formatMoneyExact(order.totalCents)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* STOCK LOG TAB */}
        {tab === 'logs' && (
          <div className="bg-surface border border-hairline rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-ink-muted border-b border-hairline bg-canvas">
                    <th className="py-3 px-5 font-medium">Timestamp</th>
                    <th className="py-3 px-4 font-medium">SKU</th>
                    <th className="py-3 px-4 font-medium">Item</th>
                    <th className="py-3 px-4 font-medium">Reason</th>
                    <th className="py-3 px-4 font-medium text-right">Change</th>
                    <th className="py-3 px-4 font-medium text-right">New Qty</th>
                    <th className="py-3 px-5 font-medium">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-muted">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-canvas">
                      <td className="py-3 px-5 text-xs text-ink-muted whitespace-nowrap">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-ink-secondary whitespace-nowrap">{log.sku}</td>
                      <td className="py-3 px-4">
                        <p className="text-xs font-medium text-ink">{log.productName}</p>
                        <p className="text-[11px] text-ink-muted">{log.variantLabel}</p>
                      </td>
                      <td className="py-3 px-4 text-xs capitalize text-ink-secondary">{log.reason}</td>
                      <td
                        className={`py-3 px-4 font-mono text-xs font-medium text-right tabular-nums ${
                          log.deltaQty >= 0 ? 'text-success' : 'text-danger'
                        }`}
                      >
                        {log.deltaQty >= 0 ? `+${log.deltaQty}` : log.deltaQty}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-ink text-right tabular-nums">
                        {log.newQty}
                      </td>
                      <td className="py-3 px-5 text-xs text-ink-muted">{log.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* EXPORTS TAB */}
        {tab === 'exports' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-surface border border-hairline rounded-lg p-6 space-y-4">
              <h3 className="text-base font-semibold text-ink">MySQL 8+ Relational Schema</h3>
              <p className="text-sm text-ink-secondary leading-relaxed">
                Download the complete InnoDB DDL schema covering categories, products, variants, promo codes, orders,
                Razorpay payment records, inventory movement logs, and vendor credentials, plus seed data.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => void handleDownload('/api/vendor/export/sql/schema', 'misoza_schema.sql')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-pine hover:bg-pine-hover rounded-md cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download schema.sql
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownload('/api/vendor/export/sql/seed', 'misoza_seed.sql')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-ink bg-surface border border-hairline hover:bg-surface-muted rounded-md cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download seed.sql
                </button>
              </div>
            </div>

            <div className="bg-surface border border-hairline rounded-lg p-6 space-y-4">
              <h3 className="text-base font-semibold text-ink">CSV Store Exports</h3>
              <p className="text-sm text-ink-secondary leading-relaxed">
                Export current orders and variant-level inventory counts for accounting, warehouse audits, or courier
                batch uploads.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => void handleDownload('/api/vendor/export/orders.csv', 'misoza_orders.csv')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-ink bg-surface border border-hairline hover:bg-surface-muted rounded-md cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Orders CSV
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownload('/api/vendor/export/inventory.csv', 'misoza_inventory.csv')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-ink bg-surface border border-hairline hover:bg-surface-muted rounded-md cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Inventory CSV
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Order Fulfillment Drawer */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="w-full max-w-[440px] h-full bg-surface border-l border-hairline flex flex-col overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-hairline flex items-center justify-between sticky top-0 bg-surface">
              <div>
                <p className="text-xs text-ink-muted">Order Fulfillment</p>
                <h3 className="font-mono text-lg font-semibold text-ink">{selectedOrder.orderNumber}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="w-9 h-9 inline-flex items-center justify-center rounded-md hover:bg-surface-muted cursor-pointer"
                aria-label="Close order drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveOrder} className="p-6 space-y-5 flex-1">
              <div className="text-xs text-ink-secondary space-y-1 pb-4 border-b border-hairline">
                <p className="font-medium text-sm text-ink">{selectedOrder.customerName}</p>
                <p>{selectedOrder.customerEmail}</p>
                <p>
                  {selectedOrder.shippingStreet}, {selectedOrder.shippingCity}, {selectedOrder.shippingState}{' '}
                  {selectedOrder.shippingPostal}
                </p>
                <p className="pt-1 font-mono text-ink">
                  Total: {formatMoneyExact(selectedOrder.totalCents)} ·{' '}
                  {selectedOrder.cardBrand || 'Card'} •••• {selectedOrder.cardLast4 || '4242'}
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-ink-secondary">Line Items</p>
                <div className="divide-y divide-surface-muted border border-hairline rounded-md px-3">
                  {selectedOrder.items.map((item) => (
                    <div key={item.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-medium text-ink truncate">{item.productName}</p>
                        <p className="text-ink-muted">
                          {item.variantLabel} · ×{item.quantity}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums text-ink">
                        {formatMoneyExact(item.lineTotalCents)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="ord-status" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Fulfillment status
                </label>
                <select
                  id="ord-status"
                  value={orderDraftStatus}
                  onChange={(e) => setOrderDraftStatus(e.target.value as OrderStatus)}
                  className="w-full h-10 px-3 text-sm bg-canvas border border-hairline rounded-md"
                >
                  <option value="paid">Order Placed (Paid)</option>
                  <option value="processing">Processing</option>
                  <option value="shipped">Shipped</option>
                  <option value="delivered">Delivered</option>
                  <option value="cancelled">Cancelled (restocks items)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ord-carrier" className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Carrier
                  </label>
                  <select
                    id="ord-carrier"
                    value={orderDraftCarrier}
                    onChange={(e) => setOrderDraftCarrier(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-canvas border border-hairline rounded-md"
                  >
                    <option value="">Select…</option>
                    <option value="Blue Dart">Blue Dart</option>
                    <option value="Delhivery">Delhivery</option>
                    <option value="DTDC">DTDC</option>
                    <option value="India Post">India Post</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="ord-track" className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Tracking code
                  </label>
                  <input
                    id="ord-track"
                    value={orderDraftTracking}
                    onChange={(e) => setOrderDraftTracking(e.target.value)}
                    placeholder="1Z999AA1..."
                    className="w-full h-10 px-3 text-xs font-mono bg-canvas border border-hairline rounded-md"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ord-notes" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Fulfillment note
                </label>
                <textarea
                  id="ord-notes"
                  rows={2}
                  value={orderDraftNotes}
                  onChange={(e) => setOrderDraftNotes(e.target.value)}
                  className="w-full p-3 text-sm bg-canvas border border-hairline rounded-md"
                  placeholder="Optional studio note…"
                />
              </div>

              <button
                type="submit"
                disabled={savingOrder}
                className="w-full h-10 text-sm font-medium text-white bg-pine hover:bg-pine-hover rounded-md cursor-pointer"
              >
                {savingOrder ? 'Saving…' : 'Save Fulfillment Update'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Add Product Modal */}
      {showAddProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowAddProduct(false)}
        >
          <div
            className="w-full max-w-[580px] max-h-[90vh] overflow-y-auto bg-surface border border-hairline rounded-lg p-6 sm:p-7 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-semibold text-ink">Add New Product</h3>
              <button
                type="button"
                onClick={() => setShowAddProduct(false)}
                className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-surface-muted cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateProduct} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-ink-secondary mb-1">Product name</label>
                <input
                  required
                  value={newProd.name}
                  onChange={(e) => setNewProd({ ...newProd, name: e.target.value })}
                  className="w-full h-9 px-3 text-sm bg-canvas border border-hairline rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">SKU</label>
                <input
                  required
                  value={newProd.sku}
                  onChange={(e) => setNewProd({ ...newProd, sku: e.target.value.toUpperCase() })}
                  placeholder="KQ-ST-004"
                  className="w-full h-9 px-3 text-sm font-mono uppercase bg-canvas border border-hairline rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Category</label>
                <select
                  value={newProd.categoryId}
                  onChange={(e) =>
                    setNewProd({ ...newProd, categoryId: e.target.value as 'cat_stationery' | 'cat_jewellery' })
                  }
                  className="w-full h-9 px-3 text-sm bg-canvas border border-hairline rounded-md"
                >
                  <option value="cat_stationery">Stationery</option>
                  <option value="cat_jewellery">Jewellery</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-ink-secondary mb-1">Short subtitle</label>
                <input
                  required
                  value={newProd.subtitle}
                  onChange={(e) => setNewProd({ ...newProd, subtitle: e.target.value })}
                  className="w-full h-9 px-3 text-sm bg-canvas border border-hairline rounded-md"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-ink-secondary mb-1">Description</label>
                <textarea
                  required
                  minLength={8}
                  rows={2}
                  value={newProd.description}
                  onChange={(e) => setNewProd({ ...newProd, description: e.target.value })}
                  className="w-full p-2.5 text-sm bg-canvas border border-hairline rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Price (INR ₹)</label>
                <input
                  required
                  type="number"
                  min="1"
                  step="0.01"
                  value={newProd.priceDollars}
                  onChange={(e) => setNewProd({ ...newProd, priceDollars: e.target.value })}
                  className="w-full h-9 px-3 text-sm font-mono bg-canvas border border-hairline rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Initial stock qty</label>
                <input
                  required
                  type="number"
                  min="0"
                  value={newProd.stockQty}
                  onChange={(e) => setNewProd({ ...newProd, stockQty: e.target.value })}
                  className="w-full h-9 px-3 text-sm font-mono bg-canvas border border-hairline rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Variant label</label>
                <input
                  required
                  value={newProd.variantLabel}
                  onChange={(e) => setNewProd({ ...newProd, variantLabel: e.target.value })}
                  className="w-full h-9 px-3 text-sm bg-canvas border border-hairline rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Studio image</label>
                <select
                  value={newProd.imageUrl}
                  onChange={(e) => setNewProd({ ...newProd, imageUrl: e.target.value })}
                  className="w-full h-9 px-3 text-sm bg-canvas border border-hairline rounded-md"
                >
                  {PRESET_IMAGES.map((img) => (
                    <option key={img.url} value={img.url}>
                      {img.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddProduct(false)}
                  className="px-4 h-9 text-xs font-medium text-ink-secondary border border-hairline rounded-md cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-5 h-9 text-xs font-medium text-white bg-pine hover:bg-pine-hover rounded-md cursor-pointer"
                >
                  {savingProduct ? 'Saving…' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Product Modal */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingProduct(null)}
        >
          <div
            className="w-full max-w-[460px] bg-surface border border-hairline rounded-lg p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-semibold text-ink">Edit Product</h3>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-surface-muted cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEditProduct} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Name</label>
                <input
                  required
                  value={editDraft.name}
                  onChange={(e) => setEditDraft({ ...editDraft, name: e.target.value })}
                  className="w-full h-9 px-3 text-sm bg-canvas border border-hairline rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Subtitle</label>
                <input
                  required
                  value={editDraft.subtitle}
                  onChange={(e) => setEditDraft({ ...editDraft, subtitle: e.target.value })}
                  className="w-full h-9 px-3 text-sm bg-canvas border border-hairline rounded-md"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">Price (INR ₹)</label>
                  <input
                    required
                    type="number"
                    min="1"
                    step="0.01"
                    value={editDraft.priceDollars}
                    onChange={(e) => setEditDraft({ ...editDraft, priceDollars: e.target.value })}
                    className="w-full h-9 px-3 text-sm font-mono bg-canvas border border-hairline rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">Label (optional)</label>
                  <input
                    value={editDraft.badgeText}
                    onChange={(e) => setEditDraft({ ...editDraft, badgeText: e.target.value })}
                    className="w-full h-9 px-3 text-sm bg-canvas border border-hairline rounded-md"
                  />
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={editDraft.active}
                  onChange={(e) => setEditDraft({ ...editDraft, active: e.target.checked })}
                />
                <Archive className="w-3.5 h-3.5" />
                Visible on storefront
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-4 h-9 text-xs font-medium text-ink-secondary border border-hairline rounded-md cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-5 h-9 text-xs font-medium text-white bg-pine hover:bg-pine-hover rounded-md cursor-pointer"
                >
                  {savingProduct ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

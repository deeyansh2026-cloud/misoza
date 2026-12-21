import { useEffect, useState } from 'react';
import { Check, Package, Search, Truck } from 'lucide-react';
import type { Order } from '../shared/types.ts';
import { trackCustomerOrder } from '../lib/api.ts';
import { formatDate, formatMoneyExact, ORDER_STATUS_META } from '../lib/format.ts';
import { useI18n } from '../lib/i18n/index.tsx';
import { SafeImage } from './SafeImage.tsx';

interface OrderTrackingViewProps {
  initialOrderNumber?: string;
  initialEmail?: string;
}


export function OrderTrackingView({ initialOrderNumber = '', initialEmail = '' }: OrderTrackingViewProps) {
  const { t } = useI18n();
  const [orderNumber, setOrderNumber] = useState(initialOrderNumber);
  const [email, setEmail] = useState(initialEmail);
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trackSteps = [
    { key: 'paid', label: t.track.stepPlaced, desc: 'Payment confirmed & reserved' },
    { key: 'processing', label: t.track.stepProcessing, desc: 'Wrapped in studio packaging' },
    { key: 'shipped', label: t.track.stepShipped, desc: 'In transit with courier' },
    { key: 'delivered', label: t.track.stepDelivered, desc: 'Arrived at destination' },
  ];

  const runLookup = async (num: string, mail: string) => {
    setError(null);
    setLoading(true);
    try {
      const found = await trackCustomerOrder(num, mail);
      setOrder(found);
    } catch (err: unknown) {
      setOrder(null);
      setError(err instanceof Error ? err.message : 'Unable to locate order.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialOrderNumber && initialEmail) {
      setOrderNumber(initialOrderNumber);
      setEmail(initialEmail);
      void runLookup(initialOrderNumber, initialEmail);
    }
  }, [initialOrderNumber, initialEmail]);

  const statusMeta = order ? ORDER_STATUS_META[order.status] : null;

  return (
    <section className="max-w-[900px] mx-auto px-5 sm:px-8 py-12 sm:py-16">
      <div className="mb-8 space-y-2">
        <h1 className="font-display text-4xl font-semibold text-ink">{t.track.title}</h1>
        <p className="text-sm text-ink-muted max-w-[540px]">{t.track.subtitle}</p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runLookup(orderNumber, email);
        }}
        className="bg-surface border border-hairline rounded-lg p-6 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
      >
        <div className="md:col-span-4">
          <label htmlFor="track-order-num" className="block text-xs font-medium text-ink-secondary mb-1.5">
            {t.track.orderNumber}
          </label>
          <input
            id="track-order-num"
            required
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
            placeholder="KQ-2026-1034"
            className="w-full h-10 px-3 text-sm font-mono uppercase bg-canvas border border-hairline rounded-md text-ink"
          />
        </div>
        <div className="md:col-span-5">
          <label htmlFor="track-email" className="block text-xs font-medium text-ink-secondary mb-1.5">
            {t.track.email}
          </label>
          <input
            id="track-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="lakshmi.menon@example.in"
            className="w-full h-10 px-3 text-sm bg-canvas border border-hairline rounded-md text-ink"
          />
        </div>
        <div className="md:col-span-3">
          <button
            type="submit"
            disabled={loading}
            className="w-full h-10 px-4 inline-flex items-center justify-center gap-2 text-sm font-medium text-white bg-pine hover:bg-pine-hover rounded-md cursor-pointer"
          >
            <Search className="w-4 h-4" />
            {loading ? t.track.loading : t.track.button}
          </button>
        </div>

        <div className="md:col-span-12 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted pt-1">
          <span>{t.track.sampleOrders}</span>
          <button
            type="button"
            onClick={() => {
              setOrderNumber('KQ-2026-1034');
              setEmail('lakshmi.menon@example.in');
              void runLookup('KQ-2026-1034', 'lakshmi.menon@example.in');
            }}
            className="font-mono text-pine-text hover:underline cursor-pointer"
          >
            KQ-2026-1034 (Kerala · Shipped)
          </button>
          <button
            type="button"
            onClick={() => {
              setOrderNumber('KQ-2026-1031');
              setEmail('ananya.nair@example.in');
              void runLookup('KQ-2026-1031', 'ananya.nair@example.in');
            }}
            className="font-mono text-pine-text hover:underline cursor-pointer"
          >
            KQ-2026-1031 (Kochi · Delivered)
          </button>
        </div>
      </form>

      {error && (
        <div className="mt-6 text-sm text-danger bg-danger-soft border border-danger-border rounded-md px-4 py-3">{error}</div>
      )}

      {order && statusMeta && (
        <div className="mt-8 bg-surface border border-hairline rounded-lg p-6 sm:p-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-hairline">
            <div>
              <div className="flex items-center gap-2 text-xs text-ink-muted mb-1">
                <span>Placed {formatDate(order.createdAt)}</span>
                <span aria-hidden="true">·</span>
                <span className={`font-medium ${statusMeta.colorClass}`}>{statusMeta.label}</span>
              </div>
              <h2 className="font-mono text-2xl font-semibold text-ink">{order.orderNumber}</h2>
            </div>

            {order.trackingNumber && (
              <div className="sm:text-right">
                <p className="text-xs text-ink-muted inline-flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5" />
                  {order.carrier || 'Carrier'} Tracking
                </p>
                <p className="font-mono text-sm font-medium text-ink mt-0.5 tabular-nums">
                  {order.trackingNumber}
                </p>
              </div>
            )}
          </div>

          {/* Progress timeline */}
          {order.status === 'cancelled' ? (
            <div className="py-4 text-sm text-danger">
              This order has been cancelled and any reserved items have been returned to inventory.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-6">
              {trackSteps.map((step, idx) => {
                const completed = statusMeta.stepIndex >= idx;
                const current = statusMeta.stepIndex === idx;
                return (
                  <div key={step.key} className="flex sm:flex-col items-start gap-3">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center border shrink-0 text-xs font-mono ${
                        completed
                          ? 'bg-pine border-pine-text text-white'
                          : 'bg-surface border-hairline-strong text-ink-faint'
                      }`}
                    >
                      {completed ? <Check className="w-4 h-4" strokeWidth={2} /> : idx + 1}
                    </div>
                    <div>
                      <p className={`text-sm font-medium ${current ? 'text-pine-text' : 'text-ink'}`}>
                        {step.label}
                      </p>
                      <p className="text-xs text-ink-muted mt-0.5">{step.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Items & Summary */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pt-6 border-t border-hairline">
            <div className="md:col-span-8 space-y-3">
              <h3 className="text-sm font-semibold text-ink inline-flex items-center gap-2">
                <Package className="w-4 h-4 text-ink-muted" strokeWidth={1.75} />
                {t.track.items} ({order.items.reduce((acc, i) => acc + i.quantity, 0)})
              </h3>
              <div className="divide-y divide-surface-muted">
                {order.items.map((item) => (
                  <div key={item.id} className="py-3 flex items-center gap-4">
                    <SafeImage src={item.imageUrl} alt={item.productName} className="w-14 h-14 rounded-md shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-ink truncate">{item.productName}</p>
                      <p className="text-xs text-ink-muted">
                        {item.variantLabel} · Qty <span className="font-mono tabular-nums">{item.quantity}</span>
                      </p>
                    </div>
                    <span className="font-mono text-sm text-ink tabular-nums">
                      {formatMoneyExact(item.lineTotalCents)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="md:col-span-4 space-y-4">
              <div>
                <h3 className="text-xs font-medium text-ink-muted mb-1">{t.track.destination}</h3>
                <p className="text-sm font-medium text-ink">{order.customerName}</p>
                <p className="text-xs text-ink-secondary mt-0.5 leading-relaxed">
                  {order.shippingStreet}
                  <br />
                  {order.shippingCity}, {order.shippingState} {order.shippingPostal}
                  <br />
                  {order.shippingCountry}
                </p>
              </div>

              <dl className="pt-3 border-t border-hairline space-y-1.5 text-xs">
                <div className="flex justify-between text-ink-secondary">
                  <dt>Subtotal</dt>
                  <dd className="font-mono tabular-nums">{formatMoneyExact(order.subtotalCents)}</dd>
                </div>
                {order.discountCents > 0 && (
                  <div className="flex justify-between text-success">
                    <dt>Discount</dt>
                    <dd className="font-mono tabular-nums">-{formatMoneyExact(order.discountCents)}</dd>
                  </div>
                )}
                <div className="flex justify-between text-ink-secondary">
                  <dt>Shipping</dt>
                  <dd className="font-mono tabular-nums">
                    {order.shippingCents === 0 ? 'Free' : formatMoneyExact(order.shippingCents)}
                  </dd>
                </div>
                <div className="flex justify-between text-ink-muted">
                  <dt>Incl. GST</dt>
                  <dd className="font-mono tabular-nums">{formatMoneyExact(order.taxCents)}</dd>
                </div>
                <div className="flex justify-between pt-2 border-t border-hairline text-sm font-semibold text-ink">
                  <dt>Total</dt>
                  <dd className="font-mono tabular-nums">{formatMoneyExact(order.totalCents)}</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

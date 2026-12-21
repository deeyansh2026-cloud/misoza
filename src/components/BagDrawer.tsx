import { useEffect, useState } from 'react';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import type { CartItem, Product } from '../shared/types.ts';
import { formatMoneyExact } from '../lib/format.ts';
import { useI18n } from '../lib/i18n/index.tsx';
import { SafeImage } from './SafeImage.tsx';

interface BagDrawerProps {
  open: boolean;
  items: CartItem[];
  products: Product[];
  freeShippingThresholdCents: number;
  promoCode: string;
  onPromoCodeChange: (code: string) => void;
  onClose: () => void;
  onUpdateQty: (productId: string, variantId: string, quantity: number) => void;
  onRemoveItem: (productId: string, variantId: string) => void;
  onProceedToCheckout: () => void;
}

export function BagDrawer({
  open,
  items,
  products,
  freeShippingThresholdCents,
  promoCode,
  onPromoCodeChange,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onProceedToCheckout,
}: BagDrawerProps) {
  const { t, localizeProduct } = useI18n();
  const [promoDraft, setPromoDraft] = useState(promoCode);

  useEffect(() => {
    setPromoDraft(promoCode);
  }, [promoCode]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const resolved = items
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      const variant = product?.variants.find((v) => v.id === item.variantId);
      if (!product || !variant) return null;
      const unitPriceCents = product.priceCents + variant.priceDeltaCents;
      return { item, product, variant, unitPriceCents, lineTotalCents: unitPriceCents * item.quantity };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const subtotalCents = resolved.reduce((acc, r) => acc + r.lineTotalCents, 0);
  const remainingForFreeShipping = Math.max(0, freeShippingThresholdCents - subtotalCents);
  const shippingProgress = Math.min(100, (subtotalCents / freeShippingThresholdCents) * 100);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[420px] h-full bg-surface border-l border-hairline flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-hairline flex items-center justify-between">
          <h2 className="font-display text-2xl font-semibold text-ink">
            {t.bag.title}
            <span className="ml-2 font-sans text-sm font-normal text-ink-muted tabular-nums">
              ({resolved.reduce((acc, r) => acc + r.item.quantity, 0)})
            </span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 inline-flex items-center justify-center rounded-md text-ink-secondary hover:bg-surface-muted hover:text-ink cursor-pointer"
            aria-label="Close shopping bag"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Free shipping indicator */}
        {resolved.length > 0 && (
          <div className="px-6 py-3 bg-canvas border-b border-hairline">
            <div className="flex items-center justify-between text-xs text-ink-secondary mb-1.5">
              {remainingForFreeShipping > 0 ? (
                <span>
                  <span className="font-mono font-medium text-ink tabular-nums">{formatMoneyExact(remainingForFreeShipping)}</span>{' '}
                  {t.bag.freeShippingProgress}
                </span>
              ) : (
                <span className="text-pine-text font-medium">{t.bag.freeShippingUnlocked}</span>
              )}
              <span className="font-mono tabular-nums text-ink-muted">{Math.round(shippingProgress)}%</span>
            </div>
            <div className="h-1 w-full bg-hairline rounded-full overflow-hidden">
              <div
                className="h-full bg-pine transition-transform duration-300 origin-left"
                style={{ transform: `scaleX(${shippingProgress / 100})` }}
              />
            </div>
          </div>
        )}

        {/* Line items */}
        <div className="flex-1 overflow-y-auto px-6 divide-y divide-surface-muted">
          {resolved.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <p className="font-display text-2xl text-ink mb-2">{t.bag.emptyTitle}</p>
              <p className="text-sm text-ink-muted max-w-[260px] mb-6">
                {t.bag.emptyDesc}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 text-sm font-medium text-white bg-pine hover:bg-pine-hover rounded-md cursor-pointer"
              >
                {t.bag.continueShopping}
              </button>
            </div>
          ) : (
            resolved.map(({ item, product, variant, unitPriceCents, lineTotalCents }) => {
              const loc = localizeProduct(product);
              return (
              <div key={`${item.productId}-${item.variantId}`} className="py-5 flex gap-4">
                <SafeImage
                  src={product.imageUrl}
                  alt={loc.name}
                  className="w-20 h-20 rounded-md shrink-0 border border-hairline"
                />
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-medium text-ink truncate">{loc.name}</h3>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.productId, item.variantId)}
                        className="text-ink-faint hover:text-danger p-0.5 cursor-pointer shrink-0"
                        aria-label={`Remove ${loc.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-ink-muted mt-0.5">
                      {variant.label} · <span className="font-mono">{variant.sku}</span>
                    </p>
                  </div>

                  <div className="flex items-center justify-between mt-3">
                    <div className="inline-flex items-center border border-hairline rounded-md">
                      <button
                        type="button"
                        onClick={() =>
                          item.quantity <= 1
                            ? onRemoveItem(item.productId, item.variantId)
                            : onUpdateQty(item.productId, item.variantId, item.quantity - 1)
                        }
                        className="w-7 h-7 inline-flex items-center justify-center text-ink-secondary hover:text-ink cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-8 text-center text-xs font-mono tabular-nums text-ink">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={item.quantity >= variant.stockQty}
                        onClick={() => onUpdateQty(item.productId, item.variantId, item.quantity + 1)}
                        className="w-7 h-7 inline-flex items-center justify-center text-ink-secondary hover:text-ink disabled:opacity-30 cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="text-right">
                      <span className="font-mono text-sm font-semibold text-ink tabular-nums">
                        {formatMoneyExact(lineTotalCents)}
                      </span>
                      {item.quantity > 1 && (
                        <div className="text-[11px] font-mono text-ink-muted tabular-nums">
                          {formatMoneyExact(unitPriceCents)} {t.bag.each}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        {resolved.length > 0 && (
          <div className="p-6 border-t border-hairline bg-canvas space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onPromoCodeChange(promoDraft.trim().toUpperCase());
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={promoDraft}
                onChange={(e) => setPromoDraft(e.target.value.toUpperCase())}
                placeholder={t.bag.promoPlaceholder}
                className="flex-1 h-9 px-3 text-xs font-mono uppercase bg-surface border border-hairline rounded-md text-ink placeholder:normal-case placeholder:font-sans placeholder:text-ink-faint"
              />
              <button
                type="submit"
                className="px-3.5 h-9 text-xs font-medium text-ink bg-surface border border-hairline hover:bg-surface-muted rounded-md cursor-pointer whitespace-nowrap"
              >
                {t.bag.apply}
              </button>
            </form>

            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-ink-secondary">
                <span>{t.bag.subtotal}</span>
                <span className="font-mono tabular-nums text-ink font-medium">
                  {formatMoneyExact(subtotalCents)}
                </span>
              </div>
              <p className="text-xs text-ink-muted">
                {t.bag.taxesNote}
              </p>
            </div>

            <button
              type="button"
              onClick={onProceedToCheckout}
              className="w-full h-11 text-sm font-medium text-white bg-pine hover:bg-pine-hover rounded-md transition-colors cursor-pointer"
            >
              {t.bag.proceedToCheckout}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

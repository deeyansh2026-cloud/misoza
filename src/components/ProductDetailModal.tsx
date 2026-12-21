import { useEffect, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import type { Product, ProductVariant } from '../shared/types.ts';
import { formatMoneyExact } from '../lib/format.ts';
import { useI18n } from '../lib/i18n/index.tsx';
import { SafeImage } from './SafeImage.tsx';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToBag: (product: Product, variant: ProductVariant, quantity: number) => void;
}

export function ProductDetailModal({ product, onClose, onAddToBag }: ProductDetailModalProps) {
  const { t, localizeProduct } = useI18n();
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!product) return;
    const firstInStock = product.variants.find((v) => v.stockQty > 0) || product.variants[0];
    setSelectedVariantId(firstInStock?.id || '');
    setQuantity(1);
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [product, onClose]);

  if (!product) return null;

  const localized = localizeProduct(product);
  const variant = product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  const unitPrice = product.priceCents + (variant?.priceDeltaCents || 0);
  const outOfStock = !variant || variant.stockQty === 0;
  const lowStock = Boolean(variant && variant.stockQty > 0 && variant.stockQty <= variant.lowStockThreshold);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[920px] max-h-[92vh] overflow-y-auto bg-surface border border-hairline rounded-lg grid grid-cols-1 md:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 z-10 w-9 h-9 inline-flex items-center justify-center bg-surface-glass hover:bg-surface border border-hairline rounded-md text-ink cursor-pointer"
          aria-label="Close product details"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Left: Product gallery image */}
        <div className="md:col-span-6 bg-surface-muted flex items-stretch">
          <SafeImage
            src={product.imageUrl}
            alt={product.name}
            className="w-full aspect-[4/3] md:aspect-auto md:h-full"
          />
        </div>

        {/* Right: Contiguous purchase module */}
        <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs text-ink-muted">
              <span>{localized.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{variant?.sku || product.sku}</span>
              {localized.badgeText && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-brass font-medium">{localized.badgeText}</span>
                </>
              )}
            </div>

            <div>
              <h2 id="pdp-title" className="font-display text-3xl font-semibold text-ink leading-tight">
                {localized.name}
              </h2>
              <p className="text-sm text-ink-muted mt-1">{localized.subtitle}</p>
            </div>

            <div className="flex items-baseline gap-3">
              <span className="font-mono text-xl font-semibold text-ink tabular-nums">
                {formatMoneyExact(unitPrice)}
              </span>
              {product.compareAtCents && product.compareAtCents > unitPrice && (
                <span className="font-mono text-sm text-ink-faint line-through tabular-nums">
                  {formatMoneyExact(product.compareAtCents)}
                </span>
              )}
            </div>

            <p className="text-sm leading-relaxed text-ink-secondary">{product.description}</p>

            {/* Variant selector */}
            <div className="pt-2 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-ink">Option</span>
                <span
                  className={
                    outOfStock
                      ? 'text-danger font-medium'
                      : lowStock
                        ? 'text-warning font-medium tabular-nums'
                        : 'text-success font-medium tabular-nums'
                  }
                >
                  {outOfStock
                    ? 'Out of stock'
                    : lowStock
                      ? `Low stock · ${variant.stockQty} remaining`
                      : `In stock · ${variant.stockQty} available`}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => {
                  const selected = v.id === variant?.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariantId(v.id);
                        setQuantity(1);
                      }}
                      className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                        selected
                          ? 'border-pine-text bg-pine-soft text-ink'
                          : 'border-hairline bg-surface text-ink-secondary hover:border-ink-faint'
                      } ${v.stockQty === 0 ? 'opacity-50' : ''}`}
                    >
                      {v.swatchHex && (
                        <span
                          className="w-3 h-3 rounded-full border border-hairline-strong shrink-0"
                          style={{ backgroundColor: v.swatchHex }}
                          aria-hidden="true"
                        />
                      )}
                      <span>{v.label}</span>
                      {v.priceDeltaCents > 0 && (
                        <span className="text-ink-muted font-mono tabular-nums">
                          +{formatMoneyExact(v.priceDeltaCents)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Quantity & Add to Bag */}
          <div className="space-y-5 pt-4 border-t border-hairline">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center border border-hairline rounded-md bg-surface">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={outOfStock || quantity <= 1}
                  className="w-10 h-10 inline-flex items-center justify-center text-ink-secondary hover:text-ink disabled:opacity-35 cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-10 text-center text-sm font-mono tabular-nums text-ink">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(variant?.stockQty || 1, q + 1))}
                  disabled={outOfStock || quantity >= (variant?.stockQty || 1)}
                  className="w-10 h-10 inline-flex items-center justify-center text-ink-secondary hover:text-ink disabled:opacity-35 cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={outOfStock}
                onClick={() => {
                  if (variant) {
                    onAddToBag(product, variant, quantity);
                    onClose();
                  }
                }}
                className="flex-1 h-10 px-5 text-sm font-medium text-white bg-pine hover:bg-pine-hover disabled:bg-hairline-strong disabled:text-ink-muted rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                {outOfStock ? t.collection.outOfStock : `${t.collection.addToBag} · ${formatMoneyExact(unitPrice * quantity)}`}
              </button>
            </div>

            <dl className="grid grid-cols-1 gap-2 text-xs text-ink-secondary">
              <div className="flex justify-between gap-4 py-1.5 border-b border-surface-muted">
                <dt className="text-ink-muted">Materials</dt>
                <dd className="text-right text-ink">{product.materials}</dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5">
                <dt className="text-ink-muted">Dimensions</dt>
                <dd className="text-right text-ink font-mono tabular-nums">{product.dimensions}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}

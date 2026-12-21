import type { OrderStatus } from '../shared/types.ts';

export function formatMoney(cents: number): string {
  const rupees = cents / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: rupees % 1 === 0 ? 0 : 2,
  }).format(rupees);
}

export function formatMoneyExact(cents: number): string {
  const rupees = cents / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: rupees % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; colorClass: string; stepIndex: number }
> = {
  pending: { label: 'Pending', colorClass: 'text-warning', stepIndex: 0 },
  paid: { label: 'Order Placed', colorClass: 'text-pine-text', stepIndex: 0 },
  processing: { label: 'Processing', colorClass: 'text-warning', stepIndex: 1 },
  shipped: { label: 'Shipped', colorClass: 'text-warning', stepIndex: 2 },
  delivered: { label: 'Delivered', colorClass: 'text-success', stepIndex: 3 },
  cancelled: { label: 'Cancelled', colorClass: 'text-danger', stepIndex: -1 },
};

export function isSafeAssetUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/src/assets/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

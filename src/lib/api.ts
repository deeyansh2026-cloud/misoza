import type {
  AuthStatus,
  CartItem,
  Category,
  InventoryLog,
  InventoryReason,
  Order,
  OrderStatus,
  PaymentMode,
  Product,
  PublicConfig,
  VendorAnalytics,
} from '../shared/types.ts';

export interface QuoteResponse {
  items: Array<{
    productId: string;
    variantId: string;
    productName: string;
    variantLabel: string;
    sku: string;
    unitPriceCents: number;
    quantity: number;
    lineTotalCents: number;
    imageUrl: string;
  }>;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  promoCode: string | null;
  promoError: string | null;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    data = {};
  }
  if (!res.ok) {
    const msg = typeof data.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

export function fetchPublicConfig(): Promise<PublicConfig> {
  return requestJson<PublicConfig>('/api/config');
}

export async function fetchCategories(): Promise<Category[]> {
  const data = await requestJson<{ categories: Category[] }>('/api/categories');
  return data.categories;
}

export async function fetchProducts(params?: { category?: string; search?: string }): Promise<Product[]> {
  const qs = new URLSearchParams();
  if (params?.category && params.category !== 'all') qs.set('category', params.category);
  if (params?.search?.trim()) qs.set('search', params.search.trim());
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const data = await requestJson<{ products: Product[] }>(`/api/products${suffix}`);
  return data.products;
}

export async function fetchCheckoutQuote(items: CartItem[], promoCode?: string | null): Promise<QuoteResponse> {
  const data = await requestJson<{ quote: QuoteResponse }>('/api/checkout/quote', {
    method: 'POST',
    body: JSON.stringify({ items, promoCode: promoCode || null }),
  });
  return data.quote;
}

export async function initRazorpayOrder(
  items: CartItem[],
  promoCode?: string | null,
): Promise<{
  razorpayOrderId: string;
  amountPaise: number;
  currency: string;
  keyId: string | null;
  mode: PaymentMode;
}> {
  return requestJson('/api/checkout/razorpay/order', {
    method: 'POST',
    body: JSON.stringify({ items, promoCode: promoCode || null }),
  });
}

export async function submitCheckout(payload: {
  items: CartItem[];
  promoCode?: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingStreet: string;
  shippingCity: string;
  shippingState: string;
  shippingPostal: string;
  shippingCountry: string;
  paymentMethod?: 'UPI' | 'Card' | 'Netbanking' | 'Wallet' | null;
  cardBrand?: string | null;
  cardLast4?: string | null;
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
  razorpaySignature?: string | null;
  notes?: string | null;
}): Promise<{ order: Order; paymentMode: PaymentMode }> {
  return requestJson('/api/checkout/complete', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function trackCustomerOrder(orderNumber: string, email: string): Promise<Order> {
  const qs = new URLSearchParams({ orderNumber: orderNumber.trim(), email: email.trim() });
  const data = await requestJson<{ order: Order }>(`/api/orders/track?${qs.toString()}`);
  return data.order;
}

// Vendor Auth & Protected API
export function fetchVendorAuthStatus(): Promise<AuthStatus> {
  return requestJson<AuthStatus>('/api/vendor/auth/status');
}

export function claimVendorPassword(password: string): Promise<{ token: string; expiresAt: string }> {
  return requestJson('/api/vendor/auth/claim', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
}

export function loginVendor(password: string): Promise<{ token: string; expiresAt: string }> {
  return requestJson('/api/vendor/auth/login', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
}

function authHeaders(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

export async function fetchVendorAnalytics(token: string): Promise<VendorAnalytics> {
  const data = await requestJson<{ analytics: VendorAnalytics }>('/api/vendor/analytics', {
    headers: authHeaders(token),
  });
  return data.analytics;
}

export async function fetchVendorProducts(token: string): Promise<Product[]> {
  const data = await requestJson<{ products: Product[] }>('/api/vendor/products', {
    headers: authHeaders(token),
  });
  return data.products;
}

export async function createVendorProduct(
  token: string,
  payload: {
    name: string;
    sku: string;
    categoryId: 'cat_stationery' | 'cat_jewellery';
    subtitle: string;
    description: string;
    materials: string;
    dimensions: string;
    priceCents: number;
    compareAtCents?: number | null;
    imageUrl: string;
    badgeText?: string | null;
    variantLabel: string;
    stockQty: number;
    lowStockThreshold: number;
  },
): Promise<Product> {
  const data = await requestJson<{ product: Product }>('/api/vendor/products', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return data.product;
}

export async function updateVendorProduct(
  token: string,
  productId: string,
  payload: Partial<{
    name: string;
    subtitle: string;
    description: string;
    materials: string;
    dimensions: string;
    priceCents: number;
    compareAtCents: number | null;
    badgeText: string | null;
    active: boolean;
  }>,
): Promise<Product> {
  const data = await requestJson<{ product: Product }>(`/api/vendor/products/${encodeURIComponent(productId)}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return data.product;
}

export async function adjustInventory(
  token: string,
  payload: {
    productId: string;
    variantId: string;
    deltaQty: number;
    reason: InventoryReason;
    note: string;
  },
): Promise<{ product: Product; log: InventoryLog }> {
  return requestJson('/api/vendor/inventory/adjust', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
}

export async function fetchVendorInventoryLogs(token: string): Promise<InventoryLog[]> {
  const data = await requestJson<{ logs: InventoryLog[] }>('/api/vendor/inventory/logs', {
    headers: authHeaders(token),
  });
  return data.logs;
}

export async function fetchVendorOrders(
  token: string,
  params?: { status?: string; search?: string },
): Promise<Order[]> {
  const qs = new URLSearchParams();
  if (params?.status && params.status !== 'all') qs.set('status', params.status);
  if (params?.search?.trim()) qs.set('search', params.search.trim());
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const data = await requestJson<{ orders: Order[] }>(`/api/vendor/orders${suffix}`, {
    headers: authHeaders(token),
  });
  return data.orders;
}

export async function updateVendorOrder(
  token: string,
  orderId: string,
  payload: { status?: OrderStatus; carrier?: string | null; trackingNumber?: string | null; notes?: string | null },
): Promise<Order> {
  const data = await requestJson<{ order: Order }>(`/api/vendor/orders/${encodeURIComponent(orderId)}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return data.order;
}

export async function downloadVendorFile(token: string, url: string, filename: string): Promise<void> {
  const res = await fetch(url, { headers: authHeaders(token) });
  if (!res.ok) {
    throw new Error('Could not download file.');
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}

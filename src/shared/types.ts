export type CategoryId = 'cat_stationery' | 'cat_jewellery';
export type OrderStatus = 'pending' | 'paid' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
export type PaymentMode = 'razorpay_live' | 'razorpay_test_preview';
export type InventoryReason = 'sale' | 'restock' | 'adjustment' | 'initial' | 'cancellation';

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  sortOrder: number;
}

export interface ProductVariant {
  id: string;
  productId: string;
  sku: string;
  label: string;
  swatchHex: string | null;
  priceDeltaCents: number;
  stockQty: number;
  lowStockThreshold: number;
}

export interface Product {
  id: string;
  sku: string;
  slug: string;
  name: string;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  subtitle: string;
  description: string;
  materials: string;
  dimensions: string;
  priceCents: number;
  compareAtCents: number | null;
  imageUrl: string;
  badgeText: string | null;
  active: boolean;
  variants: ProductVariant[];
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  productId: string;
  variantId: string;
  quantity: number;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  variantId: string;
  productName: string;
  variantLabel: string;
  sku: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
  imageUrl: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingStreet: string;
  shippingCity: string;
  shippingState: string;
  shippingPostal: string;
  shippingCountry: string;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  currency: string;
  promoCode: string | null;
  status: OrderStatus;
  paymentMode: PaymentMode;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  paymentMethod: string | null;
  cardBrand: string | null;
  cardLast4: string | null;
  carrier: string | null;
  trackingNumber: string | null;
  notes: string | null;
  items: OrderItem[];
  createdAt: string;
  updatedAt: string;
}

export interface InventoryLog {
  id: string;
  productId: string;
  variantId: string;
  sku: string;
  productName: string;
  variantLabel: string;
  deltaQty: number;
  previousQty: number;
  newQty: number;
  reason: InventoryReason;
  referenceId: string | null;
  note: string;
  createdAt: string;
}

export interface PromoCode {
  code: string;
  discountPercent: number;
  minSubtotalCents: number;
  active: boolean;
}

export interface DailyAnalyticsPoint {
  date: string;
  label: string;
  revenueDollars: number;
  orders: number;
}

export interface CategoryBreakdownPoint {
  category: string;
  revenueDollars: number;
  unitsSold: number;
}

export interface VendorAnalytics {
  totalRevenueCents: number;
  orderCount: number;
  averageOrderValueCents: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalUnitsSold: number;
  revenueGrowthPercent: number;
  statusCounts: Record<OrderStatus, number>;
  dailyTrend: DailyAnalyticsPoint[];
  categoryBreakdown: CategoryBreakdownPoint[];
  recentOrders: Order[];
  lowStockVariants: Array<{
    productId: string;
    variantId: string;
    productName: string;
    variantLabel: string;
    sku: string;
    stockQty: number;
    lowStockThreshold: number;
    imageUrl: string;
  }>;
  topProducts: Array<{
    productId: string;
    name: string;
    categoryName: string;
    imageUrl: string;
    unitsSold: number;
    revenueCents: number;
  }>;
}

export interface PublicConfig {
  razorpayConfigured: boolean;
  freeShippingThresholdCents: number;
  standardShippingCents: number;
  taxRate: number;
}

export interface AuthStatus {
  vendorConfigured: boolean;
  source: 'env' | 'stored' | 'none';
}

export interface VendorEvent {
  type: 'order_created' | 'order_updated' | 'inventory_updated' | 'product_updated' | 'heartbeat';
  timestamp: string;
  orderNumber?: string;
  summary?: string;
}

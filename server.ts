import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import {
  hasEnvVendorPassword,
  hashPassword,
  requireVendorAuth,
  signVendorToken,
  verifyEnvPassword,
  verifyPassword,
} from './server/auth.ts';
import {
  adjustVariantStock,
  claimVendorPasswordHash,
  computeVendorAnalytics,
  createOrderRecord,
  createProductRecord,
  FREE_SHIPPING_THRESHOLD_CENTS,
  getVendorPasswordHash,
  listAllOrders,
  listCategories,
  listInventoryLogs,
  listProducts,
  lookupCustomerOrder,
  quoteCart,
  STANDARD_SHIPPING_CENTS,
  TAX_RATE,
  updateOrderRecord,
  updateProductRecord,
} from './server/store.ts';
import { detectLocaleForRequest } from './server/locale.ts';
import crypto from 'node:crypto';
import {
  createRazorpayOrder,
  isRazorpayConfigured,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from './server/razorpay.ts';
import { hasOrderWithRazorpayId } from './server/store.ts';
import type { CartItem, VendorEvent } from './src/shared/types.ts';

interface PendingRazorpayCheckout {
  amountPaise: number;
  currency: string;
  items: CartItem[];
  promoCode: string | null;
  createdAt: number;
}

const PENDING_ORDER_TTL_MS = 30 * 60 * 1000;
const pendingRazorpayCheckouts = new Map<string, PendingRazorpayCheckout>();

function prunePendingRazorpayCheckouts(): void {
  const cutoff = Date.now() - PENDING_ORDER_TTL_MS;
  for (const [id, entry] of pendingRazorpayCheckouts) {
    if (entry.createdAt < cutoff) {
      pendingRazorpayCheckouts.delete(id);
    }
  }
}

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Connected SSE subscribers for live vendor dashboard updates
const vendorStreamClients = new Set<Response>();

function broadcastVendorEvent(event: VendorEvent): void {
  const payload = `data: ${JSON.stringify(event)}\n\n`;
  for (const res of vendorStreamClients) {
    try {
      res.write(payload);
    } catch {
      vendorStreamClients.delete(res);
    }
  }
}

const cartItemSchema = z.object({
  productId: z.string().min(1).max(80),
  variantId: z.string().min(1).max(80),
  quantity: z.number().int().min(1).max(50),
});

const quoteSchema = z.object({
  items: z.array(cartItemSchema).min(1).max(40),
  promoCode: z.string().max(40).optional().nullable(),
});

const checkoutSchema = z.object({
  items: z.array(cartItemSchema).min(1).max(40),
  promoCode: z.string().max(40).optional().nullable(),
  customerName: z.string().min(2).max(120),
  customerEmail: z.string().email().max(180),
  customerPhone: z.string().max(40).optional().default(''),
  shippingStreet: z.string().min(4).max(200),
  shippingCity: z.string().min(2).max(100),
  shippingState: z.string().min(2).max(100),
  shippingPostal: z.string().min(3).max(24),
  shippingCountry: z.string().min(2).max(80).default('India'),
  paymentMethod: z.enum(['UPI', 'Card', 'Netbanking', 'Wallet']).optional().nullable(),
  cardBrand: z.string().max(32).optional().nullable(),
  cardLast4: z
    .string()
    .regex(/^\d{4}$/)
    .optional()
    .nullable(),
  razorpayOrderId: z.string().min(4).max(120).optional().nullable(),
  razorpayPaymentId: z.string().min(4).max(120).optional().nullable(),
  razorpaySignature: z.string().min(16).max(200).optional().nullable(),
  notes: z.string().max(400).optional().nullable(),
});

const updateOrderSchema = z.object({
  status: z.enum(['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled']).optional(),
  carrier: z.string().max(80).optional().nullable(),
  trackingNumber: z.string().max(120).optional().nullable(),
  notes: z.string().max(400).optional().nullable(),
});

const stockAdjustSchema = z.object({
  productId: z.string().min(1).max(80),
  variantId: z.string().min(1).max(80),
  deltaQty: z.number().int().min(-1000).max(10000),
  reason: z.enum(['restock', 'adjustment']).default('restock'),
  note: z.string().max(240).optional().default(''),
});

const createProductSchema = z.object({
  name: z.string().min(2).max(160),
  sku: z.string().min(2).max(48),
  categoryId: z.enum(['cat_stationery', 'cat_jewellery']),
  subtitle: z.string().min(2).max(200),
  description: z.string().min(8).max(1500),
  materials: z.string().max(240).optional().default(''),
  dimensions: z.string().max(160).optional().default(''),
  priceCents: z.number().int().min(100).max(1000000),
  compareAtCents: z.number().int().min(100).max(1000000).optional().nullable(),
  imageUrl: z
    .string()
    .max(500)
    .refine(
      (val) =>
        val.startsWith('/src/assets/') || val.startsWith('https://') || val.startsWith('http://'),
      'Image URL must be a valid asset path or http(s) URL.',
    ),
  badgeText: z.string().max(40).optional().nullable(),
  variantLabel: z.string().min(1).max(100).default('Standard'),
  stockQty: z.number().int().min(0).max(100000),
  lowStockThreshold: z.number().int().min(0).max(1000).default(5),
});

const updateProductSchema = z.object({
  name: z.string().min(2).max(160).optional(),
  subtitle: z.string().min(2).max(200).optional(),
  description: z.string().min(8).max(1500).optional(),
  materials: z.string().max(240).optional(),
  dimensions: z.string().max(160).optional(),
  priceCents: z.number().int().min(100).max(1000000).optional(),
  compareAtCents: z.number().int().min(100).max(1000000).optional().nullable(),
  badgeText: z.string().max(40).optional().nullable(),
  active: z.boolean().optional(),
});

const passwordSchema = z.object({
  password: z.string().min(6).max(128),
});

function csvEscape(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Razorpay webhook requires raw Buffer before express.json() for HMAC-SHA256 verification
  app.post('/api/webhooks/razorpay', express.raw({ type: 'application/json' }), (req: Request, res: Response) => {
    try {
      const signature = req.headers['x-razorpay-signature'] as string | undefined;
      const event = verifyRazorpayWebhookSignature(req.body as Buffer, signature);
      if (!event) {
        res.status(400).json({ error: 'Razorpay webhook verification unavailable or invalid signature.' });
        return;
      }
      const eventName = typeof event.event === 'string' ? event.event : '';
      if (eventName === 'payment.captured' || eventName === 'order.paid') {
        broadcastVendorEvent({
          type: 'order_updated',
          timestamp: new Date().toISOString(),
          summary: 'Razorpay payment captured',
        });
      }
      res.json({ received: true });
    } catch {
      res.status(400).json({ error: 'Invalid webhook payload.' });
    }
  });

  app.use(express.json({ limit: '1mb' }));

  // Lightweight health check endpoint for Render / Railway
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      razorpayConfigured: isRazorpayConfigured(),
    });
  });

  // IP-based regional Indian language detection
  app.get('/api/locale/detect', async (req, res) => {
    const result = await detectLocaleForRequest(req);
    res.json(result);
  });

  // Public storefront config
  app.get('/api/config', (_req, res) => {
    res.json({
      razorpayConfigured: isRazorpayConfigured(),
      freeShippingThresholdCents: FREE_SHIPPING_THRESHOLD_CENTS,
      standardShippingCents: STANDARD_SHIPPING_CENTS,
      taxRate: TAX_RATE,
    });
  });

  // Categories & Products (public catalog)
  app.get('/api/categories', async (_req, res) => {
    const categories = await listCategories();
    res.json({ categories });
  });

  app.get('/api/products', async (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const products = await listProducts({ category, search });
    res.json({ products });
  });

  // Server-authoritative cart quote (never trust client-computed prices)
  app.post('/api/checkout/quote', (req, res) => {
    const parsed = quoteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid cart items.' });
      return;
    }
    const { quote, error } = quoteCart(parsed.data.items, parsed.data.promoCode);
    if (error || !quote) {
      res.status(400).json({ error: error || 'Unable to calculate order total.' });
      return;
    }
    res.json({ quote });
  });

  // Step 1 (live Razorpay mode): create server-authoritative Razorpay order and snapshot cart quote
  app.post('/api/checkout/razorpay/order', async (req, res) => {
    const parsed = quoteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid cart items.' });
      return;
    }

    const { quote, error: quoteError } = quoteCart(parsed.data.items, parsed.data.promoCode);
    if (quoteError || !quote) {
      res.status(400).json({ error: quoteError || 'Unable to calculate order total.' });
      return;
    }

    try {
      const receipt = `kq_${crypto.randomBytes(6).toString('hex')}`;
      const rzpOrder = await createRazorpayOrder({
        amountPaise: quote.totalCents,
        currency: 'INR',
        receipt,
        notes: {
          itemCount: String(quote.items.reduce((acc, i) => acc + i.quantity, 0)),
        },
      });

      prunePendingRazorpayCheckouts();
      pendingRazorpayCheckouts.set(rzpOrder.orderId, {
        amountPaise: rzpOrder.amountPaise,
        currency: rzpOrder.currency,
        items: parsed.data.items,
        promoCode: quote.promoCode,
        createdAt: Date.now(),
      });

      res.status(201).json({
        razorpayOrderId: rzpOrder.orderId,
        amountPaise: rzpOrder.amountPaise,
        currency: rzpOrder.currency,
        keyId: rzpOrder.keyId,
        mode: rzpOrder.mode,
      });
    } catch (err) {
      console.error('Razorpay order init error:', err);
      res.status(502).json({ error: 'Could not initialize Razorpay checkout. Please try again.' });
    }
  });

  // Step 2: Secure Checkout completion — verifies Razorpay HMAC signature in live mode, records order & decrements stock
  app.post('/api/checkout/complete', async (req, res) => {
    const parsed = checkoutSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all required checkout fields.' });
      return;
    }

    const data = parsed.data;
    const liveMode = isRazorpayConfigured();

    try {
      let paymentMode: 'razorpay_live' | 'razorpay_test_preview';
      let razorpayOrderId: string;
      let razorpayPaymentId: string;
      let itemsToQuote = data.items;
      let promoToQuote = data.promoCode ?? null;
      let expectedAmountPaise: number | null = null;

      if (liveMode) {
        if (!data.razorpayOrderId || !data.razorpayPaymentId || !data.razorpaySignature) {
          res.status(400).json({ error: 'Missing Razorpay payment verification details.' });
          return;
        }
        const sigValid = verifyRazorpayPaymentSignature({
          razorpayOrderId: data.razorpayOrderId,
          razorpayPaymentId: data.razorpayPaymentId,
          razorpaySignature: data.razorpaySignature,
        });
        if (!sigValid) {
          res.status(400).json({ error: 'Razorpay payment signature verification failed.' });
          return;
        }
        if (hasOrderWithRazorpayId(data.razorpayOrderId, data.razorpayPaymentId)) {
          res.status(409).json({ error: 'This Razorpay payment has already been recorded.' });
          return;
        }
        prunePendingRazorpayCheckouts();
        const pending = pendingRazorpayCheckouts.get(data.razorpayOrderId);
        if (!pending) {
          res.status(400).json({ error: 'Checkout session expired or not found. Please start checkout again.' });
          return;
        }
        itemsToQuote = pending.items;
        promoToQuote = pending.promoCode;
        expectedAmountPaise = pending.amountPaise;
        paymentMode = 'razorpay_live';
        razorpayOrderId = data.razorpayOrderId;
        razorpayPaymentId = data.razorpayPaymentId;
      } else {
        paymentMode = 'razorpay_test_preview';
        razorpayOrderId = `order_preview_${crypto.randomBytes(8).toString('hex')}`;
        razorpayPaymentId = `pay_preview_${crypto.randomBytes(8).toString('hex')}`;
      }

      const { quote, error: quoteError } = quoteCart(itemsToQuote, promoToQuote);
      if (quoteError || !quote) {
        res.status(400).json({ error: quoteError || 'Unable to process checkout.' });
        return;
      }
      if (expectedAmountPaise !== null && quote.totalCents !== expectedAmountPaise) {
        res.status(409).json({ error: 'Order pricing changed during checkout. Please retry payment.' });
        return;
      }

      const method = data.paymentMethod || (paymentMode === 'razorpay_test_preview' ? 'UPI' : 'Razorpay');
      const { order, error: orderError } = createOrderRecord({
        quote,
        customerName: data.customerName,
        customerEmail: data.customerEmail,
        customerPhone: data.customerPhone,
        shippingStreet: data.shippingStreet,
        shippingCity: data.shippingCity,
        shippingState: data.shippingState,
        shippingPostal: data.shippingPostal,
        shippingCountry: data.shippingCountry,
        paymentMode,
        razorpayOrderId,
        razorpayPaymentId,
        paymentMethod: method,
        cardBrand: data.cardBrand || method,
        cardLast4: data.cardLast4 || (method === 'Card' ? '4242' : null),
        notes: data.notes,
      });

      if (orderError || !order) {
        res.status(409).json({ error: orderError || 'Order could not be completed.' });
        return;
      }

      if (liveMode) {
        pendingRazorpayCheckouts.delete(razorpayOrderId);
      }

      broadcastVendorEvent({
        type: 'order_created',
        timestamp: order.createdAt,
        orderNumber: order.orderNumber,
        summary: `New order ${order.orderNumber} · ₹${Math.round(order.totalCents / 100).toLocaleString('en-IN')}`,
      });

      res.status(201).json({
        order,
        paymentMode,
      });
    } catch (err) {
      console.error('Checkout error:', err);
      res.status(500).json({ error: 'Payment gateway could not process the order. Please try again.' });
    }
  });

  // Customer Order Tracking (requires both orderNumber + email to protect PII)
  app.get('/api/orders/track', (req, res) => {
    const orderNumber = typeof req.query.orderNumber === 'string' ? req.query.orderNumber : '';
    const email = typeof req.query.email === 'string' ? req.query.email : '';
    if (!orderNumber.trim() || !email.trim()) {
      res.status(400).json({ error: 'Order number and email address are both required.' });
      return;
    }
    const order = lookupCustomerOrder(orderNumber, email);
    if (!order) {
      res.status(404).json({ error: 'No matching order found for that order number and email address.' });
      return;
    }
    res.json({ order });
  });

  // Vendor Auth Status
  app.get('/api/vendor/auth/status', (_req, res) => {
    if (hasEnvVendorPassword()) {
      res.json({ vendorConfigured: true, source: 'env' });
      return;
    }
    if (getVendorPasswordHash()) {
      res.json({ vendorConfigured: true, source: 'stored' });
      return;
    }
    res.json({ vendorConfigured: false, source: 'none' });
  });

  // One-time Vendor Password Setup (locks itself once claimed or when VENDOR_PASSWORD env var is set)
  app.post('/api/vendor/auth/claim', (req, res) => {
    if (hasEnvVendorPassword() || getVendorPasswordHash()) {
      res.status(409).json({ error: 'Vendor access is already configured. Please sign in.' });
      return;
    }
    const parsed = passwordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }
    const hash = hashPassword(parsed.data.password);
    const ok = claimVendorPasswordHash(hash);
    if (!ok) {
      res.status(409).json({ error: 'Vendor access was already claimed.' });
      return;
    }
    const session = signVendorToken();
    res.status(201).json(session);
  });

  // Vendor Sign In
  app.post('/api/vendor/auth/login', (req, res) => {
    const parsed = passwordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a valid password.' });
      return;
    }

    let valid = false;
    if (hasEnvVendorPassword()) {
      valid = verifyEnvPassword(parsed.data.password);
    } else {
      const storedHash = getVendorPasswordHash();
      if (!storedHash) {
        res.status(409).json({ error: 'Vendor account has not been set up yet.' });
        return;
      }
      valid = verifyPassword(parsed.data.password, storedHash);
    }

    if (!valid) {
      res.status(401).json({ error: 'Incorrect vendor password.' });
      return;
    }

    const session = signVendorToken();
    res.json(session);
  });

  // Protected Vendor SSE stream (authenticated via Authorization: Bearer header)
  app.get('/api/vendor/stream', requireVendorAuth, (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    vendorStreamClients.add(res);
    res.write(`data: ${JSON.stringify({ type: 'heartbeat', timestamp: new Date().toISOString() })}\n\n`);

    const keepAlive = setInterval(() => {
      try {
        res.write(`data: ${JSON.stringify({ type: 'heartbeat', timestamp: new Date().toISOString() })}\n\n`);
      } catch {
        clearInterval(keepAlive);
        vendorStreamClients.delete(res);
      }
    }, 25_000);

    req.on('close', () => {
      clearInterval(keepAlive);
      vendorStreamClients.delete(res);
    });
  });

  // Protected Vendor Analytics
  app.get('/api/vendor/analytics', requireVendorAuth, (_req, res) => {
    const analytics = computeVendorAnalytics();
    res.json({ analytics });
  });

  // Protected Vendor Products & Inventory
  app.get('/api/vendor/products', requireVendorAuth, async (_req, res) => {
    const products = await listProducts({ includeInactive: true });
    res.json({ products });
  });

  app.post('/api/vendor/products', requireVendorAuth, (req, res) => {
    const parsed = createProductSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid product details. Check SKU, price, and image URL.' });
      return;
    }
    const { product, error } = createProductRecord(parsed.data);
    if (error || !product) {
      res.status(400).json({ error: error || 'Unable to create product.' });
      return;
    }
    broadcastVendorEvent({
      type: 'product_updated',
      timestamp: product.createdAt,
      summary: `Added ${product.name}`,
    });
    res.status(201).json({ product });
  });

  app.patch('/api/vendor/products/:id', requireVendorAuth, (req, res) => {
    const parsed = updateProductSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid product update payload.' });
      return;
    }
    const { product, error } = updateProductRecord(String(req.params.id), parsed.data);
    if (error || !product) {
      res.status(404).json({ error: error || 'Product not found.' });
      return;
    }
    broadcastVendorEvent({
      type: 'product_updated',
      timestamp: product.updatedAt,
      summary: `Updated ${product.name}`,
    });
    res.json({ product });
  });

  app.post('/api/vendor/inventory/adjust', requireVendorAuth, (req, res) => {
    const parsed = stockAdjustSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid inventory adjustment.' });
      return;
    }
    const { product, log, error } = adjustVariantStock(parsed.data);
    if (error || !product || !log) {
      res.status(400).json({ error: error || 'Unable to adjust stock.' });
      return;
    }
    broadcastVendorEvent({
      type: 'inventory_updated',
      timestamp: log.createdAt,
      summary: `${log.sku} stock ${log.deltaQty >= 0 ? '+' : ''}${log.deltaQty} → ${log.newQty}`,
    });
    res.json({ product, log });
  });

  app.get('/api/vendor/inventory/logs', requireVendorAuth, (_req, res) => {
    res.json({ logs: listInventoryLogs(80) });
  });

  // Protected Vendor Orders
  app.get('/api/vendor/orders', requireVendorAuth, (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    res.json({ orders: listAllOrders({ status, search }) });
  });

  app.patch('/api/vendor/orders/:id', requireVendorAuth, (req, res) => {
    const parsed = updateOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid order update.' });
      return;
    }
    const { order, error } = updateOrderRecord(String(req.params.id), parsed.data);
    if (error || !order) {
      res.status(404).json({ error: error || 'Order not found.' });
      return;
    }
    broadcastVendorEvent({
      type: 'order_updated',
      timestamp: order.updatedAt,
      orderNumber: order.orderNumber,
      summary: `${order.orderNumber} marked ${order.status}`,
    });
    res.json({ order });
  });

  // Protected MySQL Schema / Seed & CSV Exports
  app.get('/api/vendor/export/sql/:file', requireVendorAuth, (req, res) => {
    const file = req.params.file === 'seed' ? 'seed.sql' : req.params.file === 'schema' ? 'schema.sql' : null;
    if (!file) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    const baseDir = path.resolve(process.cwd(), 'database');
    const resolved = path.resolve(baseDir, file);
    if (!resolved.startsWith(baseDir + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'SQL file unavailable.' });
      return;
    }
    res.setHeader('Content-Type', 'application/sql; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="misoza_${file}"`);
    res.sendFile(resolved);
  });

  app.get('/api/vendor/export/orders.csv', requireVendorAuth, (_req, res) => {
    const orders = listAllOrders();
    const header = [
      'Order Number',
      'Date',
      'Customer',
      'Email',
      'Status',
      'Items',
      'Subtotal',
      'Discount',
      'Shipping',
      'Tax',
      'Total',
      'Carrier',
      'Tracking',
    ].join(',');
    const rows = orders.map((o) =>
      [
        csvEscape(o.orderNumber),
        csvEscape(o.createdAt),
        csvEscape(o.customerName),
        csvEscape(o.customerEmail),
        csvEscape(o.status),
        csvEscape(o.items.reduce((sum, i) => sum + i.quantity, 0)),
        csvEscape((o.subtotalCents / 100).toFixed(2)),
        csvEscape((o.discountCents / 100).toFixed(2)),
        csvEscape((o.shippingCents / 100).toFixed(2)),
        csvEscape((o.taxCents / 100).toFixed(2)),
        csvEscape((o.totalCents / 100).toFixed(2)),
        csvEscape(o.carrier),
        csvEscape(o.trackingNumber),
      ].join(','),
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="misoza_orders.csv"');
    res.send([header, ...rows].join('\n'));
  });

  app.get('/api/vendor/export/inventory.csv', requireVendorAuth, async (_req, res) => {
    const products = await listProducts({ includeInactive: true });
    const header = ['SKU', 'Product', 'Category', 'Variant', 'Price INR', 'Stock Qty', 'Low Threshold', 'Active'].join(
      ',',
    );
    const rows: string[] = [];
    for (const p of products) {
      for (const v of p.variants) {
        rows.push(
          [
            csvEscape(v.sku),
            csvEscape(p.name),
            csvEscape(p.categoryName),
            csvEscape(v.label),
            csvEscape(((p.priceCents + v.priceDeltaCents) / 100).toFixed(2)),
            csvEscape(v.stockQty),
            csvEscape(v.lowStockThreshold),
            csvEscape(p.active ? 'Yes' : 'No'),
          ].join(','),
        );
      }
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="misoza_inventory.csv"');
    res.send([header, ...rows].join('\n'));
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MISOZA server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

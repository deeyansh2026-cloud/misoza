import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import mysql from 'mysql2/promise';
import type {
  CartItem,
  Category,
  DailyAnalyticsPoint,
  InventoryLog,
  InventoryReason,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMode,
  Product,
  ProductVariant,
  PromoCode,
  VendorAnalytics,
} from '../src/shared/types.ts';

export const FREE_SHIPPING_THRESHOLD_CENTS = 49900;
export const STANDARD_SHIPPING_CENTS = 6500;
export const TAX_RATE = 0.12;

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(process.cwd(), '.data');
const STORE_FILE = path.join(DATA_DIR, 'kala_quill_in_store.json');

interface StoreState {
  categories: Category[];
  products: Product[];
  promoCodes: PromoCode[];
  orders: Order[];
  inventoryLogs: InventoryLog[];
  vendorPasswordHash: string | null;
  nextOrderSeq: number;
}

function isoDaysAgo(days: number, hourOffset = 14): string {
  const d = new Date();
  d.setUTCHours(hourOffset, (days * 17) % 60, 0, 0);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString();
}

function buildSeedState(): StoreState {
  const categories: Category[] = [
    {
      id: 'cat_stationery',
      slug: 'stationery',
      name: 'Stationery',
      description: 'Archival cotton journals, machined brass pens, and heirloom correspondence tools.',
      sortOrder: 1,
    },
    {
      id: 'cat_jewellery',
      slug: 'jewellery',
      name: 'Jewellery',
      description: 'Anti-tarnish 18k gold-plated artificial jewellery and contemporary kundan heirlooms.',
      sortOrder: 2,
    },
  ];

  const now = isoDaysAgo(20, 10);
  const products: Product[] = [
    {
      id: 'prod_linen_journal',
      sku: 'KQ-ST-001',
      slug: 'archival-linen-journal',
      name: 'Archival Linen Journal',
      categoryId: 'cat_stationery',
      categorySlug: 'stationery',
      categoryName: 'Stationery',
      subtitle: 'Deckle-edge 120 gsm cotton paper',
      description:
        'Hand-bound in tightly woven bookcloth with lay-flat Smyth-sewn signatures, a woven forest silk ribbon, and fountain-pen-friendly cotton pages that resist feathering and bleed-through.',
      materials: 'European linen cloth, 120 gsm cotton rag paper, satin ribbon',
      dimensions: '14.5 × 21 cm · 192 pages (A5)',
      priceCents: 129900,
      compareAtCents: null,
      imageUrl: '/src/assets/images/prod_linen_notebook_1797762563396.jpg',
      badgeText: 'Bestseller',
      active: true,
      variants: [
        {
          id: 'var_linen_charcoal',
          productId: 'prod_linen_journal',
          sku: 'KQ-ST-001-CH',
          label: 'Charcoal Linen / Blank',
          swatchHex: '#2C3035',
          priceDeltaCents: 0,
          stockQty: 28,
          lowStockThreshold: 6,
        },
        {
          id: 'var_linen_pine',
          productId: 'prod_linen_journal',
          sku: 'KQ-ST-001-PN',
          label: 'Forest Pine / Dot Grid',
          swatchHex: '#1B4332',
          priceDeltaCents: 0,
          stockQty: 14,
          lowStockThreshold: 6,
        },
        {
          id: 'var_linen_stone',
          productId: 'prod_linen_journal',
          sku: 'KQ-ST-001-ST',
          label: 'Warm Slate / Ruled',
          swatchHex: '#6B7280',
          priceDeltaCents: 10000,
          stockQty: 4,
          lowStockThreshold: 6,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod_brass_pen',
      sku: 'KQ-ST-002',
      slug: 'brushed-brass-fountain-pen',
      name: 'Brushed Brass Fountain Pen',
      categoryId: 'cat_stationery',
      categorySlug: 'stationery',
      categoryName: 'Stationery',
      subtitle: 'Balanced solid brass with steel nib',
      description:
        'Precision-turned from solid raw brass that develops a rich personal patina over time. Paired with a smooth fine two-tone steel nib and our faceted 30 ml obsidian pigment inkwell.',
      materials: 'Solid brushed brass, stainless steel nib, flint glass bottle',
      dimensions: '13.8 cm capped · 42 g',
      priceCents: 249900,
      compareAtCents: 299900,
      imageUrl: '/src/assets/images/prod_brass_pen_1797762562783.jpg',
      badgeText: 'Gift Set',
      active: true,
      variants: [
        {
          id: 'var_pen_fine',
          productId: 'prod_brass_pen',
          sku: 'KQ-ST-002-FN',
          label: 'Fine Nib (0.4 mm)',
          swatchHex: '#9A7B3E',
          priceDeltaCents: 0,
          stockQty: 19,
          lowStockThreshold: 5,
        },
        {
          id: 'var_pen_med',
          productId: 'prod_brass_pen',
          sku: 'KQ-ST-002-MD',
          label: 'Medium Nib (0.6 mm)',
          swatchHex: '#7E632E',
          priceDeltaCents: 0,
          stockQty: 7,
          lowStockThreshold: 5,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod_wax_seal_kit',
      sku: 'KQ-ST-003',
      slug: 'botanical-wax-seal-kit',
      name: 'Botanical Wax Seal Kit',
      categoryId: 'cat_stationery',
      categorySlug: 'stationery',
      categoryName: 'Stationery',
      subtitle: 'Turned walnut handle & olive wax',
      description:
        'Bring quiet ceremony to letters, wedding suites, and gift wrapping. Includes an engraved botanical brass die, walnut-handled melting spoon, and two slow-burning sealing wax sticks.',
      materials: 'American walnut, engraved solid brass, supple resin wax',
      dimensions: '30 mm die · 18–24 seals per stick',
      priceCents: 169900,
      compareAtCents: null,
      imageUrl: '/src/assets/images/prod_wax_seal_set_1797762564901.jpg',
      badgeText: null,
      active: true,
      variants: [
        {
          id: 'var_wax_olive',
          productId: 'prod_wax_seal_kit',
          sku: 'KQ-ST-003-OL',
          label: 'Olive & Ivory Wax',
          swatchHex: '#526345',
          priceDeltaCents: 0,
          stockQty: 22,
          lowStockThreshold: 5,
        },
        {
          id: 'var_wax_charcoal',
          productId: 'prod_wax_seal_kit',
          sku: 'KQ-ST-003-CH',
          label: 'Obsidian & Gold Wax',
          swatchHex: '#27272A',
          priceDeltaCents: 15000,
          stockQty: 3,
          lowStockThreshold: 5,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod_pearl_earrings',
      sku: 'KQ-JW-001',
      slug: 'baroque-pearl-arc-earrings',
      name: 'Baroque Pearl Arc Earrings',
      categoryId: 'cat_jewellery',
      categorySlug: 'jewellery',
      categoryName: 'Jewellery',
      subtitle: 'Brushed 18k gold-plated drop silhouette',
      description:
        'Lightweight sculptural arcs finished in matte anti-tarnish 18k gold plating over hypoallergenic brass, suspending individually matched organic faux-baroque pearls with gentle lustre.',
      materials: '18k gold-plated brass, high-lustre pearl drops, nickel-free posts',
      dimensions: '3.4 cm drop · 4.8 g per earring',
      priceCents: 189900,
      compareAtCents: null,
      imageUrl: '/src/assets/images/prod_pearl_earrings_1797762562516.jpg',
      badgeText: 'New Arrival',
      active: true,
      variants: [
        {
          id: 'var_pearl_gold',
          productId: 'prod_pearl_earrings',
          sku: 'KQ-JW-001-GD',
          label: 'Brushed Gold / Ivory Pearl',
          swatchHex: '#C2A15D',
          priceDeltaCents: 0,
          stockQty: 16,
          lowStockThreshold: 5,
        },
        {
          id: 'var_pearl_rose',
          productId: 'prod_pearl_earrings',
          sku: 'KQ-JW-001-RG',
          label: 'Soft Rose / Pearl',
          swatchHex: '#C6998C',
          priceDeltaCents: 0,
          stockQty: 9,
          lowStockThreshold: 5,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod_gold_cuff',
      sku: 'KQ-JW-002',
      slug: 'hammered-gold-cuff-set',
      name: 'Hammered Cuff & Ring Trio',
      categoryId: 'cat_jewellery',
      categorySlug: 'jewellery',
      categoryName: 'Jewellery',
      subtitle: 'Open sculptural cuff with two bands',
      description:
        'Hand-textured facets catch daylight softly from every angle. Designed as an effortless daily stack with a gently adjustable open cuff and two complementary slim band rings.',
      materials: '18k gold vermeil finish over brass, anti-tarnish lacquer',
      dimensions: '6.2 cm inner diameter · adjustable',
      priceCents: 219900,
      compareAtCents: 259900,
      imageUrl: '/src/assets/images/prod_gold_cuff_1797762563163.jpg',
      badgeText: 'Limited Run',
      active: true,
      variants: [
        {
          id: 'var_cuff_sm',
          productId: 'prod_gold_cuff',
          sku: 'KQ-JW-002-SM',
          label: 'Small–Medium',
          swatchHex: '#B89548',
          priceDeltaCents: 0,
          stockQty: 11,
          lowStockThreshold: 4,
        },
        {
          id: 'var_cuff_ml',
          productId: 'prod_gold_cuff',
          sku: 'KQ-JW-002-ML',
          label: 'Medium–Large',
          swatchHex: '#B89548',
          priceDeltaCents: 0,
          stockQty: 2,
          lowStockThreshold: 4,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod_kundan_necklace',
      sku: 'KQ-JW-003',
      slug: 'antique-kundan-collar-set',
      name: 'Antique Kundan Collar Set',
      categoryId: 'cat_jewellery',
      categorySlug: 'jewellery',
      categoryName: 'Jewellery',
      subtitle: 'Seed-pearl choker with matching studs',
      description:
        'Contemporary artificial kundan glass stones framed in matte antique gold finish and edged with delicate seed pearls. Includes an extendable clasp chain and coordinating floral stud earrings.',
      materials: 'Antique gold-plated alloy, uncut-style glass kundan, seed pearls',
      dimensions: 'Adjustable 34–46 cm collar',
      priceCents: 349900,
      compareAtCents: 429900,
      imageUrl: '/src/assets/images/prod_kundan_necklace_1797762563607.jpg',
      badgeText: 'Signature',
      active: true,
      variants: [
        {
          id: 'var_kundan_pearl',
          productId: 'prod_kundan_necklace',
          sku: 'KQ-JW-003-PR',
          label: 'Antique Gold / Ivory Pearl',
          swatchHex: '#9A7B3E',
          priceDeltaCents: 0,
          stockQty: 8,
          lowStockThreshold: 3,
        },
        {
          id: 'var_kundan_emerald',
          productId: 'prod_kundan_necklace',
          sku: 'KQ-JW-003-EM',
          label: 'Antique Gold / Emerald Drop',
          swatchHex: '#1B4332',
          priceDeltaCents: 30000,
          stockQty: 0,
          lowStockThreshold: 3,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const promoCodes: PromoCode[] = [
    { code: 'KALA10', discountPercent: 10, minSubtotalCents: 150000, active: true },
    { code: 'UTSAV15', discountPercent: 15, minSubtotalCents: 400000, active: true },
  ];

  const seedOrderSpecs: Array<{
    orderNumber: string;
    daysAgo: number;
    customerName: string;
    customerEmail: string;
    city: string;
    state: string;
    status: OrderStatus;
    carrier: string | null;
    trackingNumber: string | null;
    cardLast4: string;
    lines: Array<{ productId: string; variantId: string; qty: number }>;
  }> = [
    {
      orderNumber: 'KQ-2026-1031',
      daysAgo: 12,
      customerName: 'Ananya Nair',
      customerEmail: 'ananya.nair@example.in',
      city: 'Kochi',
      state: 'Kerala',
      status: 'delivered',
      carrier: 'Blue Dart',
      trackingNumber: 'BD4492018842',
      cardLast4: '4242',
      lines: [
        { productId: 'prod_kundan_necklace', variantId: 'var_kundan_pearl', qty: 1 },
        { productId: 'prod_wax_seal_kit', variantId: 'var_wax_olive', qty: 1 },
      ],
    },
    {
      orderNumber: 'KQ-2026-1032',
      daysAgo: 10,
      customerName: 'Meera Sundaram',
      customerEmail: 'meera.s@example.in',
      city: 'Chennai',
      state: 'Tamil Nadu',
      status: 'delivered',
      carrier: 'Delhivery',
      trackingNumber: 'DLV8839201142',
      cardLast4: '1881',
      lines: [
        { productId: 'prod_brass_pen', variantId: 'var_pen_fine', qty: 1 },
        { productId: 'prod_linen_journal', variantId: 'var_linen_charcoal', qty: 2 },
      ],
    },
    {
      orderNumber: 'KQ-2026-1033',
      daysAgo: 8,
      customerName: 'Rohan Kulkarni',
      customerEmail: 'rohan.k@example.in',
      city: 'Mumbai',
      state: 'Maharashtra',
      status: 'delivered',
      carrier: 'Blue Dart',
      trackingNumber: 'BD7741298801',
      cardLast4: '8431',
      lines: [{ productId: 'prod_gold_cuff', variantId: 'var_cuff_sm', qty: 1 }],
    },
    {
      orderNumber: 'KQ-2026-1034',
      daysAgo: 6,
      customerName: 'Lakshmi Menon',
      customerEmail: 'lakshmi.menon@example.in',
      city: 'Thiruvananthapuram',
      state: 'Kerala',
      status: 'shipped',
      carrier: 'Blue Dart',
      trackingNumber: 'BD1012345689',
      cardLast4: '4242',
      lines: [
        { productId: 'prod_pearl_earrings', variantId: 'var_pearl_gold', qty: 2 },
        { productId: 'prod_linen_journal', variantId: 'var_linen_pine', qty: 1 },
      ],
    },
    {
      orderNumber: 'KQ-2026-1035',
      daysAgo: 5,
      customerName: 'Priya Reddy',
      customerEmail: 'priya.reddy@example.in',
      city: 'Hyderabad',
      state: 'Telangana',
      status: 'shipped',
      carrier: 'DTDC',
      trackingNumber: 'DTDC9012345691',
      cardLast4: '5100',
      lines: [
        { productId: 'prod_kundan_necklace', variantId: 'var_kundan_pearl', qty: 1 },
        { productId: 'prod_pearl_earrings', variantId: 'var_pearl_rose', qty: 1 },
      ],
    },
    {
      orderNumber: 'KQ-2026-1036',
      daysAgo: 4,
      customerName: 'Riya Chatterjee',
      customerEmail: 'riya.c@example.in',
      city: 'Kolkata',
      state: 'West Bengal',
      status: 'processing',
      carrier: null,
      trackingNumber: null,
      cardLast4: '0005',
      lines: [
        { productId: 'prod_brass_pen', variantId: 'var_pen_med', qty: 1 },
        { productId: 'prod_wax_seal_kit', variantId: 'var_wax_charcoal', qty: 1 },
      ],
    },
    {
      orderNumber: 'KQ-2026-1037',
      daysAgo: 2,
      customerName: 'Nadia Patel',
      customerEmail: 'nadia.patel@example.in',
      city: 'Ahmedabad',
      state: 'Gujarat',
      status: 'processing',
      carrier: null,
      trackingNumber: null,
      cardLast4: '4242',
      lines: [
        { productId: 'prod_gold_cuff', variantId: 'var_cuff_ml', qty: 1 },
        { productId: 'prod_linen_journal', variantId: 'var_linen_stone', qty: 1 },
      ],
    },
    {
      orderNumber: 'KQ-2026-1038',
      daysAgo: 1,
      customerName: 'Aarav Rao',
      customerEmail: 'aarav.rao@example.in',
      city: 'Bengaluru',
      state: 'Karnataka',
      status: 'paid',
      carrier: null,
      trackingNumber: null,
      cardLast4: '3184',
      lines: [
        { productId: 'prod_pearl_earrings', variantId: 'var_pearl_gold', qty: 1 },
        { productId: 'prod_wax_seal_kit', variantId: 'var_wax_olive', qty: 1 },
      ],
    },
    {
      orderNumber: 'KQ-2026-1039',
      daysAgo: 0,
      customerName: 'Kavya Sharma',
      customerEmail: 'kavya.sharma@example.in',
      city: 'Jaipur',
      state: 'Rajasthan',
      status: 'paid',
      carrier: null,
      trackingNumber: null,
      cardLast4: '4242',
      lines: [
        { productId: 'prod_kundan_necklace', variantId: 'var_kundan_pearl', qty: 1 },
        { productId: 'prod_brass_pen', variantId: 'var_pen_fine', qty: 1 },
      ],
    },
  ];

  const orders: Order[] = [];
  const inventoryLogs: InventoryLog[] = [];

  for (const spec of seedOrderSpecs) {
    const orderId = `ord_${spec.orderNumber.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
    const items: OrderItem[] = [];
    let subtotalCents = 0;

    for (const line of spec.lines) {
      const product = products.find((p) => p.id === line.productId);
      const variant = product?.variants.find((v) => v.id === line.variantId);
      if (!product || !variant) continue;
      const unitPriceCents = product.priceCents + variant.priceDeltaCents;
      const lineTotalCents = unitPriceCents * line.qty;
      subtotalCents += lineTotalCents;
      items.push({
        id: `oi_${crypto.randomBytes(4).toString('hex')}`,
        orderId,
        productId: product.id,
        variantId: variant.id,
        productName: product.name,
        variantLabel: variant.label,
        sku: variant.sku,
        unitPriceCents,
        quantity: line.qty,
        lineTotalCents,
        imageUrl: product.imageUrl,
      });

      inventoryLogs.push({
        id: `log_${crypto.randomBytes(5).toString('hex')}`,
        productId: product.id,
        variantId: variant.id,
        sku: variant.sku,
        productName: product.name,
        variantLabel: variant.label,
        deltaQty: -line.qty,
        previousQty: variant.stockQty + line.qty,
        newQty: variant.stockQty,
        reason: 'sale',
        referenceId: spec.orderNumber,
        note: `Order ${spec.orderNumber} fulfilled`,
        createdAt: isoDaysAgo(spec.daysAgo, 15),
      });
    }

    const shippingCents = subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : STANDARD_SHIPPING_CENTS;
    const taxCents = subtotalCents - Math.round(subtotalCents / (1 + TAX_RATE));
    const totalCents = subtotalCents + shippingCents;
    const createdAt = isoDaysAgo(spec.daysAgo, 13);

    orders.push({
      id: orderId,
      orderNumber: spec.orderNumber,
      customerName: spec.customerName,
      customerEmail: spec.customerEmail,
      customerPhone: '+91 98470 12345',
      shippingStreet: '14 Heritage Lane, MG Road',
      shippingCity: spec.city,
      shippingState: spec.state,
      shippingPostal: '682016',
      shippingCountry: 'India',
      subtotalCents,
      discountCents: 0,
      shippingCents,
      taxCents,
      totalCents,
      currency: 'INR',
      promoCode: null,
      status: spec.status,
      paymentMode: 'razorpay_test_preview',
      razorpayOrderId: `order_seed_${spec.orderNumber.slice(-4)}`,
      razorpayPaymentId: `pay_seed_${spec.orderNumber.slice(-4)}`,
      paymentMethod: spec.status === 'delivered' ? 'UPI' : 'Card',
      cardBrand: spec.status === 'delivered' ? 'UPI' : 'Visa',
      cardLast4: spec.cardLast4,
      carrier: spec.carrier,
      trackingNumber: spec.trackingNumber,
      notes: null,
      items,
      createdAt,
      updatedAt: createdAt,
    });
  }

  orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  inventoryLogs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    categories,
    products,
    promoCodes,
    orders,
    inventoryLogs,
    vendorPasswordHash: null,
    nextOrderSeq: 1040,
  };
}

let cachedState: StoreState | null = null;
let mysqlPool: mysql.Pool | null = null;

export function isMysqlConfigured(): boolean {
  return Boolean(process.env.MYSQL_HOST && process.env.MYSQL_USER && process.env.MYSQL_DATABASE);
}

function getMysqlPool(): mysql.Pool | null {
  if (!isMysqlConfigured()) return null;
  if (!mysqlPool) {
    mysqlPool = mysql.createPool({
      host: process.env.MYSQL_HOST,
      port: Number(process.env.MYSQL_PORT || 3306),
      user: process.env.MYSQL_USER,
      password: process.env.MYSQL_PASSWORD || '',
      database: process.env.MYSQL_DATABASE,
      waitForConnections: true,
      connectionLimit: 8,
    });
  }
  return mysqlPool;
}

function loadState(): StoreState {
  if (cachedState) return cachedState;
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as StoreState;
      if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.orders)) {
        // Normalize any legacy pre-Razorpay order rows cleanly
        parsed.orders = parsed.orders.map((rawOrder) => {
          const legacy = rawOrder as Order & { stripePaymentIntentId?: string | null };
          const mode = String(legacy.paymentMode || '');
          return {
            ...legacy,
            paymentMode: mode === 'razorpay_live' || mode === 'stripe_live' ? 'razorpay_live' : 'razorpay_test_preview',
            razorpayOrderId: legacy.razorpayOrderId ?? legacy.stripePaymentIntentId ?? null,
            razorpayPaymentId: legacy.razorpayPaymentId ?? null,
            paymentMethod: legacy.paymentMethod ?? legacy.cardBrand ?? 'Card',
          };
        });
        cachedState = parsed;
        return cachedState;
      }
    }
  } catch (err) {
    console.warn('Could not read existing store file; seeding fresh state:', err);
  }
  cachedState = buildSeedState();
  saveState(cachedState);
  return cachedState;
}

function saveState(state: StoreState): void {
  cachedState = state;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${STORE_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmpFile, STORE_FILE);
  } catch (err) {
    console.error('Failed to persist store file:', err);
  }
}

export function getVendorPasswordHash(): string | null {
  return loadState().vendorPasswordHash;
}

export function claimVendorPasswordHash(passwordHash: string): boolean {
  const state = loadState();
  if (state.vendorPasswordHash) return false;
  state.vendorPasswordHash = passwordHash;
  saveState(state);
  return true;
}

export async function listCategories(): Promise<Category[]> {
  return [...loadState().categories].sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function listProducts(opts?: { includeInactive?: boolean; category?: string; search?: string }): Promise<Product[]> {
  const pool = getMysqlPool();
  if (pool) {
    try {
      const params: Array<string | number> = [];
      let sql = `
        SELECT p.*, c.slug AS category_slug, c.name AS category_name
        FROM products p
        JOIN categories c ON c.id = p.category_id
        WHERE 1=1
      `;
      if (!opts?.includeInactive) {
        sql += ' AND p.active = 1';
      }
      if (opts?.category && opts.category !== 'all') {
        sql += ' AND c.slug = ?';
        params.push(opts.category);
      }
      if (opts?.search) {
        const term = `%${opts.search.trim()}%`;
        sql += ' AND (p.name LIKE ? OR p.subtitle LIKE ? OR p.sku LIKE ?)';
        params.push(term, term, term);
      }
      sql += ' ORDER BY p.created_at DESC';
      const [prodRows] = await pool.execute<mysql.RowDataPacket[]>(sql, params);
      const [varRows] = await pool.execute<mysql.RowDataPacket[]>(
        'SELECT * FROM product_variants ORDER BY sku ASC',
      );
      const variantMap = new Map<string, ProductVariant[]>();
      for (const r of varRows) {
        const list = variantMap.get(String(r.product_id)) || [];
        list.push({
          id: String(r.id),
          productId: String(r.product_id),
          sku: String(r.sku),
          label: String(r.label),
          swatchHex: r.swatch_hex ? String(r.swatch_hex) : null,
          priceDeltaCents: Number(r.price_delta_cents),
          stockQty: Number(r.stock_qty),
          lowStockThreshold: Number(r.low_stock_threshold),
        });
        variantMap.set(String(r.product_id), list);
      }
      return prodRows.map((p) => ({
        id: String(p.id),
        sku: String(p.sku),
        slug: String(p.slug),
        name: String(p.name),
        categoryId: String(p.category_id),
        categorySlug: String(p.category_slug),
        categoryName: String(p.category_name),
        subtitle: String(p.subtitle),
        description: String(p.description),
        materials: String(p.materials),
        dimensions: String(p.dimensions),
        priceCents: Number(p.price_cents),
        compareAtCents: p.compare_at_cents != null ? Number(p.compare_at_cents) : null,
        imageUrl: String(p.image_url),
        badgeText: p.badge_text ? String(p.badge_text) : null,
        active: Boolean(p.active),
        variants: variantMap.get(String(p.id)) || [],
        createdAt: new Date(p.created_at).toISOString(),
        updatedAt: new Date(p.updated_at).toISOString(),
      }));
    } catch (err) {
      console.error('MySQL listProducts failed, falling back to local store:', err);
    }
  }

  let list = [...loadState().products];
  if (!opts?.includeInactive) {
    list = list.filter((p) => p.active);
  }
  if (opts?.category && opts.category !== 'all') {
    list = list.filter((p) => p.categorySlug === opts.category);
  }
  if (opts?.search) {
    const q = opts.search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.materials.toLowerCase().includes(q),
      );
    }
  }
  return list;
}

export interface PricedQuote {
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

export function quoteCart(cartItems: CartItem[], rawPromoCode?: string | null): { quote?: PricedQuote; error?: string } {
  const state = loadState();
  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    return { error: 'Your bag is empty.' };
  }

  const aggregated = new Map<string, CartItem>();
  for (const item of cartItems) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 50) {
      return { error: 'Item quantity must be between 1 and 50.' };
    }
    const key = `${item.productId}::${item.variantId}`;
    const prev = aggregated.get(key);
    if (prev) {
      prev.quantity += item.quantity;
    } else {
      aggregated.set(key, { ...item });
    }
  }

  const pricedItems: PricedQuote['items'] = [];
  let subtotalCents = 0;

  for (const item of aggregated.values()) {
    const product = state.products.find((p) => p.id === item.productId && p.active);
    if (!product) {
      return { error: 'One or more products in your bag are no longer available.' };
    }
    const variant = product.variants.find((v) => v.id === item.variantId);
    if (!variant) {
      return { error: `Selected option for ${product.name} is unavailable.` };
    }
    if (variant.stockQty < item.quantity) {
      return {
        error:
          variant.stockQty === 0
            ? `${product.name} (${variant.label}) is currently out of stock.`
            : `Only ${variant.stockQty} left for ${product.name} (${variant.label}).`,
      };
    }
    const unitPriceCents = product.priceCents + variant.priceDeltaCents;
    const lineTotalCents = unitPriceCents * item.quantity;
    subtotalCents += lineTotalCents;
    pricedItems.push({
      productId: product.id,
      variantId: variant.id,
      productName: product.name,
      variantLabel: variant.label,
      sku: variant.sku,
      unitPriceCents,
      quantity: item.quantity,
      lineTotalCents,
      imageUrl: product.imageUrl,
    });
  }

  let discountCents = 0;
  let appliedPromo: string | null = null;
  let promoError: string | null = null;

  const cleanCode = (rawPromoCode || '').trim().toUpperCase();
  if (cleanCode) {
    const found = state.promoCodes.find((p) => p.code === cleanCode && p.active);
    if (!found) {
      promoError = 'Promo code not recognized.';
    } else if (subtotalCents < found.minSubtotalCents) {
      promoError = `Minimum order of ₹${Math.round(found.minSubtotalCents / 100).toLocaleString('en-IN')} required for ${found.code}.`;
    } else {
      discountCents = Math.round((subtotalCents * found.discountPercent) / 100);
      appliedPromo = found.code;
    }
  }

  const taxableSubtotal = Math.max(0, subtotalCents - discountCents);
  const shippingCents = taxableSubtotal >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : STANDARD_SHIPPING_CENTS;
  const taxCents = taxableSubtotal - Math.round(taxableSubtotal / (1 + TAX_RATE));
  const totalCents = taxableSubtotal + shippingCents;

  return {
    quote: {
      items: pricedItems,
      subtotalCents,
      discountCents,
      shippingCents,
      taxCents,
      totalCents,
      promoCode: appliedPromo,
      promoError,
    },
  };
}

export function createOrderRecord(params: {
  quote: PricedQuote;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingStreet: string;
  shippingCity: string;
  shippingState: string;
  shippingPostal: string;
  shippingCountry: string;
  paymentMode: PaymentMode;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  paymentMethod: string | null;
  cardBrand: string | null;
  cardLast4: string | null;
  notes?: string | null;
}): { order?: Order; error?: string } {
  const state = loadState();

  // Re-verify stock atomically inside the write step
  for (const item of params.quote.items) {
    const product = state.products.find((p) => p.id === item.productId && p.active);
    const variant = product?.variants.find((v) => v.id === item.variantId);
    if (!product || !variant) {
      return { error: `Item ${item.productName} is no longer available.` };
    }
    if (variant.stockQty < item.quantity) {
      return { error: `Insufficient stock for ${product.name} (${variant.label}).` };
    }
  }

  const now = new Date().toISOString();
  const orderNumber = `KQ-2026-${state.nextOrderSeq}`;
  state.nextOrderSeq += 1;
  const orderId = `ord_${crypto.randomBytes(6).toString('hex')}`;

  const orderItems: OrderItem[] = params.quote.items.map((item) => ({
    id: `oi_${crypto.randomBytes(5).toString('hex')}`,
    orderId,
    ...item,
  }));

  for (const item of orderItems) {
    const product = state.products.find((p) => p.id === item.productId)!;
    const variant = product.variants.find((v) => v.id === item.variantId)!;
    const previousQty = variant.stockQty;
    const newQty = previousQty - item.quantity;
    variant.stockQty = newQty;
    product.updatedAt = now;

    state.inventoryLogs.unshift({
      id: `log_${crypto.randomBytes(5).toString('hex')}`,
      productId: product.id,
      variantId: variant.id,
      sku: variant.sku,
      productName: product.name,
      variantLabel: variant.label,
      deltaQty: -item.quantity,
      previousQty,
      newQty,
      reason: 'sale',
      referenceId: orderNumber,
      note: `Purchased via checkout (${params.paymentMode === 'razorpay_live' ? 'Razorpay' : 'Test mode'})`,
      createdAt: now,
    });
  }

  const order: Order = {
    id: orderId,
    orderNumber,
    customerName: params.customerName.trim(),
    customerEmail: params.customerEmail.trim().toLowerCase(),
    customerPhone: params.customerPhone.trim(),
    shippingStreet: params.shippingStreet.trim(),
    shippingCity: params.shippingCity.trim(),
    shippingState: params.shippingState.trim(),
    shippingPostal: params.shippingPostal.trim(),
    shippingCountry: params.shippingCountry.trim() || 'India',
    subtotalCents: params.quote.subtotalCents,
    discountCents: params.quote.discountCents,
    shippingCents: params.quote.shippingCents,
    taxCents: params.quote.taxCents,
    totalCents: params.quote.totalCents,
    currency: 'INR',
    promoCode: params.quote.promoCode,
    status: 'paid',
    paymentMode: params.paymentMode,
    razorpayOrderId: params.razorpayOrderId,
    razorpayPaymentId: params.razorpayPaymentId,
    paymentMethod: params.paymentMethod,
    cardBrand: params.cardBrand,
    cardLast4: params.cardLast4,
    carrier: null,
    trackingNumber: null,
    notes: params.notes?.trim() || null,
    items: orderItems,
    createdAt: now,
    updatedAt: now,
  };

  state.orders.unshift(order);
  saveState(state);
  return { order };
}

export function hasOrderWithRazorpayId(razorpayOrderId: string, razorpayPaymentId?: string): boolean {
  const orders = loadState().orders;
  return orders.some(
    (o) =>
      (razorpayOrderId && o.razorpayOrderId === razorpayOrderId) ||
      (razorpayPaymentId && o.razorpayPaymentId === razorpayPaymentId),
  );
}

export function lookupCustomerOrder(orderNumber: string, email: string): Order | null {
  const num = orderNumber.trim().toUpperCase();
  const mail = email.trim().toLowerCase();
  if (!num || !mail) return null;
  const found = loadState().orders.find(
    (o) => o.orderNumber.toUpperCase() === num && o.customerEmail.toLowerCase() === mail,
  );
  return found ? { ...found } : null;
}

export function listAllOrders(opts?: { status?: string; search?: string }): Order[] {
  let list = [...loadState().orders];
  if (opts?.status && opts.status !== 'all') {
    list = list.filter((o) => o.status === opts.status);
  }
  if (opts?.search) {
    const q = opts.search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerEmail.toLowerCase().includes(q) ||
          (o.trackingNumber || '').toLowerCase().includes(q),
      );
    }
  }
  return list;
}

export function updateOrderRecord(
  orderId: string,
  updates: { status?: OrderStatus; carrier?: string | null; trackingNumber?: string | null; notes?: string | null },
): { order?: Order; error?: string } {
  const state = loadState();
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return { error: 'Order not found.' };

  const previousStatus = order.status;
  const now = new Date().toISOString();

  if (updates.status && updates.status !== previousStatus) {
    // Restore stock if transitioning into cancelled from non-cancelled
    if (updates.status === 'cancelled' && previousStatus !== 'cancelled') {
      for (const item of order.items) {
        const product = state.products.find((p) => p.id === item.productId);
        const variant = product?.variants.find((v) => v.id === item.variantId);
        if (product && variant) {
          const prevQty = variant.stockQty;
          variant.stockQty += item.quantity;
          state.inventoryLogs.unshift({
            id: `log_${crypto.randomBytes(5).toString('hex')}`,
            productId: product.id,
            variantId: variant.id,
            sku: variant.sku,
            productName: product.name,
            variantLabel: variant.label,
            deltaQty: item.quantity,
            previousQty: prevQty,
            newQty: variant.stockQty,
            reason: 'cancellation',
            referenceId: order.orderNumber,
            note: `Restocked from cancelled order ${order.orderNumber}`,
            createdAt: now,
          });
        }
      }
    }
    order.status = updates.status;
  }

  if (updates.carrier !== undefined) {
    order.carrier = updates.carrier ? updates.carrier.trim() : null;
  }
  if (updates.trackingNumber !== undefined) {
    order.trackingNumber = updates.trackingNumber ? updates.trackingNumber.trim() : null;
  }
  if (updates.notes !== undefined) {
    order.notes = updates.notes ? updates.notes.trim() : null;
  }
  order.updatedAt = now;

  saveState(state);
  return { order: { ...order } };
}

export function adjustVariantStock(params: {
  productId: string;
  variantId: string;
  deltaQty: number;
  reason: InventoryReason;
  note: string;
}): { product?: Product; log?: InventoryLog; error?: string } {
  const state = loadState();
  const product = state.products.find((p) => p.id === params.productId);
  if (!product) return { error: 'Product not found.' };
  const variant = product.variants.find((v) => v.id === params.variantId);
  if (!variant) return { error: 'Variant not found.' };

  const previousQty = variant.stockQty;
  const newQty = previousQty + params.deltaQty;
  if (newQty < 0) return { error: 'Stock cannot drop below zero.' };

  const now = new Date().toISOString();
  variant.stockQty = newQty;
  product.updatedAt = now;

  const log: InventoryLog = {
    id: `log_${crypto.randomBytes(5).toString('hex')}`,
    productId: product.id,
    variantId: variant.id,
    sku: variant.sku,
    productName: product.name,
    variantLabel: variant.label,
    deltaQty: params.deltaQty,
    previousQty,
    newQty,
    reason: params.reason,
    referenceId: null,
    note: params.note.trim() || (params.deltaQty >= 0 ? 'Manual restock' : 'Manual adjustment'),
    createdAt: now,
  };

  state.inventoryLogs.unshift(log);
  saveState(state);
  return { product: { ...product }, log };
}

export function createProductRecord(input: {
  name: string;
  sku: string;
  categoryId: string;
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
}): { product?: Product; error?: string } {
  const state = loadState();
  const category = state.categories.find((c) => c.id === input.categoryId);
  if (!category) return { error: 'Invalid category.' };

  const skuUpper = input.sku.trim().toUpperCase();
  if (state.products.some((p) => p.sku.toUpperCase() === skuUpper)) {
    return { error: `SKU ${skuUpper} already exists.` };
  }

  const now = new Date().toISOString();
  const productId = `prod_${crypto.randomBytes(5).toString('hex')}`;
  const slug = input.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const variantId = `var_${crypto.randomBytes(5).toString('hex')}`;
  const variantSku = `${skuUpper}-01`;

  const product: Product = {
    id: productId,
    sku: skuUpper,
    slug: `${slug}-${crypto.randomBytes(2).toString('hex')}`,
    name: input.name.trim(),
    categoryId: category.id,
    categorySlug: category.slug,
    categoryName: category.name,
    subtitle: input.subtitle.trim(),
    description: input.description.trim(),
    materials: input.materials.trim(),
    dimensions: input.dimensions.trim(),
    priceCents: input.priceCents,
    compareAtCents: input.compareAtCents ?? null,
    imageUrl: input.imageUrl.trim(),
    badgeText: input.badgeText?.trim() || null,
    active: true,
    variants: [
      {
        id: variantId,
        productId,
        sku: variantSku,
        label: input.variantLabel.trim() || 'Standard',
        swatchHex: '#1B4332',
        priceDeltaCents: 0,
        stockQty: input.stockQty,
        lowStockThreshold: input.lowStockThreshold,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  state.products.unshift(product);
  state.inventoryLogs.unshift({
    id: `log_${crypto.randomBytes(5).toString('hex')}`,
    productId,
    variantId,
    sku: variantSku,
    productName: product.name,
    variantLabel: product.variants[0].label,
    deltaQty: input.stockQty,
    previousQty: 0,
    newQty: input.stockQty,
    reason: 'initial',
    referenceId: null,
    note: 'Initial stock on product creation',
    createdAt: now,
  });

  saveState(state);
  return { product };
}

export function updateProductRecord(
  productId: string,
  updates: {
    name?: string;
    subtitle?: string;
    description?: string;
    materials?: string;
    dimensions?: string;
    priceCents?: number;
    compareAtCents?: number | null;
    badgeText?: string | null;
    active?: boolean;
  },
): { product?: Product; error?: string } {
  const state = loadState();
  const product = state.products.find((p) => p.id === productId);
  if (!product) return { error: 'Product not found.' };

  if (updates.name !== undefined) product.name = updates.name.trim();
  if (updates.subtitle !== undefined) product.subtitle = updates.subtitle.trim();
  if (updates.description !== undefined) product.description = updates.description.trim();
  if (updates.materials !== undefined) product.materials = updates.materials.trim();
  if (updates.dimensions !== undefined) product.dimensions = updates.dimensions.trim();
  if (updates.priceCents !== undefined) product.priceCents = updates.priceCents;
  if (updates.compareAtCents !== undefined) product.compareAtCents = updates.compareAtCents;
  if (updates.badgeText !== undefined) product.badgeText = updates.badgeText?.trim() || null;
  if (updates.active !== undefined) product.active = updates.active;
  product.updatedAt = new Date().toISOString();

  saveState(state);
  return { product: { ...product } };
}

export function listInventoryLogs(limit = 60): InventoryLog[] {
  return loadState().inventoryLogs.slice(0, limit);
}

export function computeVendorAnalytics(): VendorAnalytics {
  const state = loadState();
  const activeOrders = state.orders.filter((o) => o.status !== 'cancelled');

  const totalRevenueCents = activeOrders.reduce((acc, o) => acc + o.totalCents, 0);
  const orderCount = activeOrders.length;
  const averageOrderValueCents = orderCount > 0 ? Math.round(totalRevenueCents / orderCount) : 0;

  const statusCounts: Record<OrderStatus, number> = {
    pending: 0,
    paid: 0,
    processing: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
  };
  for (const o of state.orders) {
    statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;
  }

  let lowStockCount = 0;
  let outOfStockCount = 0;
  const lowStockVariants: VendorAnalytics['lowStockVariants'] = [];
  for (const product of state.products) {
    if (!product.active) continue;
    for (const v of product.variants) {
      if (v.stockQty === 0) {
        outOfStockCount += 1;
        lowStockVariants.push({
          productId: product.id,
          variantId: v.id,
          productName: product.name,
          variantLabel: v.label,
          sku: v.sku,
          stockQty: v.stockQty,
          lowStockThreshold: v.lowStockThreshold,
          imageUrl: product.imageUrl,
        });
      } else if (v.stockQty <= v.lowStockThreshold) {
        lowStockCount += 1;
        lowStockVariants.push({
          productId: product.id,
          variantId: v.id,
          productName: product.name,
          variantLabel: v.label,
          sku: v.sku,
          stockQty: v.stockQty,
          lowStockThreshold: v.lowStockThreshold,
          imageUrl: product.imageUrl,
        });
      }
    }
  }
  lowStockVariants.sort((a, b) => a.stockQty - b.stockQty);

  // Build 14-day revenue trend
  const dailyMap = new Map<string, { revenueCents: number; orders: number }>();
  const now = new Date();
  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setUTCDate(now.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    dailyMap.set(key, { revenueCents: 0, orders: 0 });
  }

  let recent7Cents = 0;
  let prior7Cents = 0;
  const sevenDaysAgoMs = now.getTime() - 7 * 86400_000;
  const fourteenDaysAgoMs = now.getTime() - 14 * 86400_000;

  const categoryTotals = new Map<string, { revenueCents: number; unitsSold: number }>();
  const productTotals = new Map<string, { name: string; categoryName: string; imageUrl: string; unitsSold: number; revenueCents: number }>();
  let totalUnitsSold = 0;

  for (const order of activeOrders) {
    const dayKey = order.createdAt.slice(0, 10);
    const bucket = dailyMap.get(dayKey);
    if (bucket) {
      bucket.revenueCents += order.totalCents;
      bucket.orders += 1;
    }

    const ts = new Date(order.createdAt).getTime();
    if (ts >= sevenDaysAgoMs) recent7Cents += order.totalCents;
    else if (ts >= fourteenDaysAgoMs) prior7Cents += order.totalCents;

    for (const item of order.items) {
      totalUnitsSold += item.quantity;
      const product = state.products.find((p) => p.id === item.productId);
      const catName = product?.categoryName || 'Other';
      const catEntry = categoryTotals.get(catName) || { revenueCents: 0, unitsSold: 0 };
      catEntry.revenueCents += item.lineTotalCents;
      catEntry.unitsSold += item.quantity;
      categoryTotals.set(catName, catEntry);

      const prodEntry = productTotals.get(item.productId) || {
        name: item.productName,
        categoryName: catName,
        imageUrl: item.imageUrl,
        unitsSold: 0,
        revenueCents: 0,
      };
      prodEntry.unitsSold += item.quantity;
      prodEntry.revenueCents += item.lineTotalCents;
      productTotals.set(item.productId, prodEntry);
    }
  }

  const dailyTrend: DailyAnalyticsPoint[] = [];
  for (const [date, val] of dailyMap.entries()) {
    const parsed = new Date(`${date}T00:00:00Z`);
    dailyTrend.push({
      date,
      label: parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
      revenueDollars: Number((val.revenueCents / 100).toFixed(2)),
      orders: val.orders,
    });
  }

  const revenueGrowthPercent =
    prior7Cents > 0 ? Math.round(((recent7Cents - prior7Cents) / prior7Cents) * 100) : recent7Cents > 0 ? 100 : 0;

  const categoryBreakdown = Array.from(categoryTotals.entries()).map(([category, val]) => ({
    category,
    revenueDollars: Number((val.revenueCents / 100).toFixed(2)),
    unitsSold: val.unitsSold,
  }));

  const topProducts = Array.from(productTotals.entries())
    .map(([productId, val]) => ({ productId, ...val }))
    .sort((a, b) => b.revenueCents - a.revenueCents)
    .slice(0, 5);

  return {
    totalRevenueCents,
    orderCount,
    averageOrderValueCents,
    lowStockCount,
    outOfStockCount,
    totalUnitsSold,
    revenueGrowthPercent,
    statusCounts,
    dailyTrend,
    categoryBreakdown,
    recentOrders: state.orders.slice(0, 8),
    lowStockVariants,
    topProducts,
  };
}

import crypto from 'node:crypto';

export interface RazorpayOrderResult {
  orderId: string;
  amountPaise: number;
  currency: string;
  keyId: string | null;
  mode: 'razorpay_live' | 'razorpay_test_preview';
}

export function isRazorpayConfigured(): boolean {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  return Boolean(keyId && keySecret && keyId.startsWith('rzp_'));
}

export function getRazorpayKeyId(): string | null {
  if (!isRazorpayConfigured()) return null;
  return process.env.RAZORPAY_KEY_ID!.trim();
}

function getRazorpayKeySecret(): string | null {
  if (!isRazorpayConfigured()) return null;
  return process.env.RAZORPAY_KEY_SECRET!.trim();
}

function timingSafeHexEqual(expectedHex: string, receivedHex: string): boolean {
  try {
    const a = Buffer.from(expectedHex.trim().toLowerCase(), 'utf8');
    const b = Buffer.from(receivedHex.trim().toLowerCase(), 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export async function createRazorpayOrder(params: {
  amountPaise: number;
  currency: string;
  receipt: string;
  notes: Record<string, string>;
}): Promise<RazorpayOrderResult> {
  const keyId = getRazorpayKeyId();
  const keySecret = getRazorpayKeySecret();

  if (keyId && keySecret) {
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: params.amountPaise,
          currency: params.currency.toUpperCase(),
          receipt: params.receipt.slice(0, 40),
          notes: params.notes,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const body = await res.text();
        console.error('Razorpay order creation failed:', res.status, body.slice(0, 300));
        throw new Error('Could not initialize Razorpay payment order.');
      }

      const data = (await res.json()) as { id: string; amount: number; currency: string };
      return {
        orderId: data.id,
        amountPaise: data.amount,
        currency: data.currency,
        keyId,
        mode: 'razorpay_live',
      };
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    orderId: `order_preview_${crypto.randomBytes(8).toString('hex')}`,
    amountPaise: params.amountPaise,
    currency: params.currency.toUpperCase(),
    keyId: null,
    mode: 'razorpay_test_preview',
  };
}

export function verifyRazorpayPaymentSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): boolean {
  const keySecret = getRazorpayKeySecret();
  if (!keySecret) return false;
  if (!params.razorpayOrderId || !params.razorpayPaymentId || !params.razorpaySignature) {
    return false;
  }
  const payload = `${params.razorpayOrderId}|${params.razorpayPaymentId}`;
  const expected = crypto.createHmac('sha256', keySecret).update(payload).digest('hex');
  return timingSafeHexEqual(expected, params.razorpaySignature);
}

export function verifyRazorpayWebhookSignature(
  rawBody: Buffer,
  signature: string | undefined,
): Record<string, unknown> | null {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!webhookSecret || !signature) return null;
  const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
  if (!timingSafeHexEqual(expected, signature)) return null;
  try {
    return JSON.parse(rawBody.toString('utf8')) as Record<string, unknown>;
  } catch {
    return null;
  }
}

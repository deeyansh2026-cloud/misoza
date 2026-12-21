import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, CreditCard, Lock, ShieldCheck, Smartphone, Landmark } from 'lucide-react';
import type { CartItem, Order } from '../shared/types.ts';
import { fetchCheckoutQuote, initRazorpayOrder, submitCheckout, type QuoteResponse } from '../lib/api.ts';
import { formatDateTime, formatMoneyExact } from '../lib/format.ts';
import { useI18n } from '../lib/i18n/index.tsx';
import { VIEW_PATHS, type PolicyView } from '../lib/routes.ts';
import { SafeImage } from './SafeImage.tsx';

interface RazorpayHandlerResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  theme?: {
    color?: string;
  };
  handler: (response: RazorpayHandlerResponse) => void;
  modal?: {
    ondismiss?: () => void;
  };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, handler: (response: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayInstance;
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

type PreviewMethod = 'UPI' | 'Card' | 'Netbanking';

interface CheckoutViewProps {
  items: CartItem[];
  promoCode: string;
  razorpayConfigured: boolean;
  onPromoCodeChange: (code: string) => void;
  onBackToShop: () => void;
  onOrderComplete: (order: Order) => void;
  onTrackOrder: (orderNumber: string, email: string) => void;
  onNavigatePolicy?: (page: PolicyView) => void;
}

export function CheckoutView({
  items,
  promoCode,
  razorpayConfigured,
  onPromoCodeChange,
  onBackToShop,
  onOrderComplete,
  onTrackOrder,
  onNavigatePolicy,
}: CheckoutViewProps) {
  const { t } = useI18n();
  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(true);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [promoInput, setPromoInput] = useState(promoCode);

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingStreet, setShippingStreet] = useState('');
  const [shippingCity, setShippingCity] = useState('');
  const [shippingState, setShippingState] = useState('');
  const [shippingPostal, setShippingPostal] = useState('');
  const [shippingCountry, setShippingCountry] = useState('India');
  const [paymentMethod, setPaymentMethod] = useState<PreviewMethod>('UPI');
  const [upiApp, setUpiApp] = useState('Google Pay / PhonePe');
  const [cardBrand, setCardBrand] = useState('RuPay');
  const [cardLast4Input, setCardLast4Input] = useState('');
  const [bankName, setBankName] = useState('HDFC Bank');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  useEffect(() => {
    setPromoInput(promoCode);
  }, [promoCode]);

  useEffect(() => {
    if (confirmedOrder) return;
    if (items.length === 0) {
      setQuote(null);
      setQuoteLoading(false);
      return;
    }
    let cancelled = false;
    setQuoteLoading(true);
    setQuoteError(null);
    fetchCheckoutQuote(items, promoCode)
      .then((q) => {
        if (!cancelled) setQuote(q);
      })
      .catch((err: unknown) => {
        if (!cancelled) setQuoteError(err instanceof Error ? err.message : 'Unable to calculate order total.');
      })
      .finally(() => {
        if (!cancelled) setQuoteLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [items, promoCode, confirmedOrder]);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitting(true);

    try {
      if (razorpayConfigured) {
        const scriptReady = await loadRazorpayScript();
        if (!scriptReady || !window.Razorpay) {
          throw new Error('Could not load Razorpay checkout. Please check your connection and try again.');
        }

        const rzpOrder = await initRazorpayOrder(items, promoCode || null);
        if (!rzpOrder.keyId || rzpOrder.mode !== 'razorpay_live') {
          throw new Error('Razorpay gateway keys are not active on the server.');
        }

        await new Promise<void>((resolve, reject) => {
          const rzp = new window.Razorpay!({
            key: rzpOrder.keyId!,
            amount: rzpOrder.amountPaise,
            currency: rzpOrder.currency,
            name: 'MISOZA',
            description: 'Fine Stationery & Artificial Jewellery',
            order_id: rzpOrder.razorpayOrderId,
            prefill: {
              name: customerName,
              email: customerEmail,
              contact: customerPhone || undefined,
            },
            theme: { color: '#1B4332' },
            handler: (response) => {
              submitCheckout({
                items,
                promoCode: promoCode || null,
                customerName,
                customerEmail,
                customerPhone,
                shippingStreet,
                shippingCity,
                shippingState,
                shippingPostal,
                shippingCountry,
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
                notes: notes || null,
              })
                .then((result) => {
                  setConfirmedOrder(result.order);
                  onOrderComplete(result.order);
                  resolve();
                })
                .catch((err: unknown) => reject(err));
            },
            modal: {
              ondismiss: () => {
                reject(new Error('Payment window was closed before completing payment.'));
              },
            },
          });

          rzp.on('payment.failed', (resp) => {
            reject(new Error(resp.error?.description || 'Payment failed in Razorpay. Please try again.'));
          });

          rzp.open();
        });
      } else {
        const cleanDigits = cardLast4Input.replace(/\D/g, '').slice(-4);
        const brandLabel =
          paymentMethod === 'UPI' ? upiApp : paymentMethod === 'Netbanking' ? bankName : cardBrand;
        const result = await submitCheckout({
          items,
          promoCode: promoCode || null,
          customerName,
          customerEmail,
          customerPhone,
          shippingStreet,
          shippingCity,
          shippingState,
          shippingPostal,
          shippingCountry,
          paymentMethod,
          cardBrand: brandLabel,
          cardLast4: paymentMethod === 'Card' ? (cleanDigits.length === 4 ? cleanDigits : '4242') : null,
          notes: notes || null,
        });
        setConfirmedOrder(result.order);
        onOrderComplete(result.order);
      }
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Checkout failed. Please review your details.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    const methodLabel = confirmedOrder.paymentMethod || confirmedOrder.cardBrand || 'Razorpay';
    return (
      <section className="max-w-[780px] mx-auto px-5 sm:px-8 py-14">
        <div className="bg-surface border border-hairline rounded-lg p-7 sm:p-10 space-y-8">
          <div className="flex items-start gap-4">
            <CheckCircle2 className="w-7 h-7 text-pine-text shrink-0 mt-0.5" strokeWidth={1.75} />
            <div className="space-y-1">
              <p className="text-xs text-pine-text font-medium">
                {t.checkout.orderConfirmed} · {formatDateTime(confirmedOrder.createdAt)}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ink">
                {t.checkout.thankYou}, {confirmedOrder.customerName.split(' ')[0]}
              </h1>
              <p className="text-sm text-ink-secondary">
                Order <span className="font-mono font-semibold text-ink">{confirmedOrder.orderNumber}</span> has
                been recorded and stock has been reserved for dispatch.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 py-5 border-y border-hairline text-sm">
            <div>
              <p className="text-xs text-ink-muted mb-1">Shipping to</p>
              <p className="text-ink font-medium">{confirmedOrder.customerName}</p>
              <p className="text-ink-secondary text-xs mt-0.5 leading-relaxed">
                {confirmedOrder.shippingStreet}
                <br />
                {confirmedOrder.shippingCity}, {confirmedOrder.shippingState} {confirmedOrder.shippingPostal}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-muted mb-1">Payment</p>
              <p className="text-ink font-medium">
                {confirmedOrder.cardBrand || methodLabel}
                {confirmedOrder.cardLast4 ? (
                  <>
                    {' '}
                    •••• <span className="font-mono tabular-nums">{confirmedOrder.cardLast4}</span>
                  </>
                ) : null}
              </p>
              <p className="text-xs text-ink-muted mt-0.5">
                {confirmedOrder.paymentMode === 'razorpay_live'
                  ? 'Razorpay verified payment'
                  : 'Razorpay sandbox preview'}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-muted mb-1">Order Total</p>
              <p className="font-mono text-lg font-semibold text-ink tabular-nums">
                {formatMoneyExact(confirmedOrder.totalCents)}
              </p>
              <p className="text-xs text-success mt-0.5">Paid · Preparing shipment</p>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-ink">Items in your order</h2>
            <div className="divide-y divide-surface-muted">
              {confirmedOrder.items.map((item) => (
                <div key={item.id} className="py-3 flex items-center gap-4">
                  <SafeImage src={item.imageUrl} alt={item.productName} className="w-14 h-14 rounded-md shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{item.productName}</p>
                    <p className="text-xs text-ink-muted">
                      {item.variantLabel} · Qty <span className="font-mono tabular-nums">{item.quantity}</span>
                    </p>
                  </div>
                  <span className="font-mono text-sm font-medium text-ink tabular-nums">
                    {formatMoneyExact(item.lineTotalCents)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() => onTrackOrder(confirmedOrder.orderNumber, confirmedOrder.customerEmail)}
              className="flex-1 h-11 px-5 text-sm font-medium text-white bg-pine hover:bg-pine-hover rounded-md cursor-pointer"
            >
              {t.checkout.trackStatus}
            </button>
            <button
              type="button"
              onClick={onBackToShop}
              className="h-11 px-5 text-sm font-medium text-ink bg-surface border border-hairline hover:bg-surface-muted rounded-md cursor-pointer"
            >
              {t.checkout.returnBoutique}
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <section className="max-w-[640px] mx-auto px-5 py-20 text-center">
        <h1 className="font-display text-3xl font-semibold text-ink mb-2">No items in your bag</h1>
        <p className="text-sm text-ink-muted mb-6">Add stationery or jewellery pieces before proceeding to checkout.</p>
        <button
          type="button"
          onClick={onBackToShop}
          className="px-5 py-2.5 text-sm font-medium text-white bg-pine hover:bg-pine-hover rounded-md cursor-pointer"
        >
          Browse Collection
        </button>
      </section>
    );
  }

  const inputClass =
    'w-full h-10 px-3 text-sm bg-surface border border-hairline rounded-md text-ink placeholder:text-ink-faint focus:border-pine-text transition-colors';

  return (
    <section className="max-w-[1160px] mx-auto px-5 sm:px-8 py-10">
      <button
        type="button"
        onClick={onBackToShop}
        className="inline-flex items-center gap-1.5 text-sm text-ink-secondary hover:text-ink mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        {t.checkout.backToShop}
      </button>

      <div className="mb-8">
        <h1 className="font-display text-4xl font-semibold text-ink">{t.checkout.title}</h1>
        <p className="text-sm text-ink-muted mt-1">{t.checkout.subtitle}</p>
      </div>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Shipping & Payment Form */}
        <div className="lg:col-span-7 space-y-6">
          {/* Contact & Shipping */}
          <div className="bg-surface border border-hairline rounded-lg p-6 space-y-5">
            <h2 className="text-base font-semibold text-ink">{t.checkout.stepContact}</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="chk-name" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  {t.checkout.fullName}
                </label>
                <input
                  id="chk-name"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Meera Nair"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="chk-email" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  {t.checkout.email}
                </label>
                <input
                  id="chk-email"
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="meera.nair@example.in"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="chk-phone" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  {t.checkout.phone}
                </label>
                <input
                  id="chk-phone"
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+91 98470 12345"
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="chk-street" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  {t.checkout.street}
                </label>
                <input
                  id="chk-street"
                  required
                  value={shippingStreet}
                  onChange={(e) => setShippingStreet(e.target.value)}
                  placeholder="14 Marine Drive, Panampilly Nagar"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="chk-city" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  {t.checkout.city}
                </label>
                <input
                  id="chk-city"
                  required
                  value={shippingCity}
                  onChange={(e) => setShippingCity(e.target.value)}
                  placeholder="Kochi"
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="chk-state" className="block text-xs font-medium text-ink-secondary mb-1.5">
                    {t.checkout.state}
                  </label>
                  <input
                    id="chk-state"
                    required
                    value={shippingState}
                    onChange={(e) => setShippingState(e.target.value)}
                    placeholder="Kerala"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="chk-postal" className="block text-xs font-medium text-ink-secondary mb-1.5">
                    {t.checkout.pinCode}
                  </label>
                  <input
                    id="chk-postal"
                    required
                    value={shippingPostal}
                    onChange={(e) => setShippingPostal(e.target.value)}
                    placeholder="682036"
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="chk-country" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  {t.checkout.country}
                </label>
                <input
                  id="chk-country"
                  required
                  value={shippingCountry}
                  onChange={(e) => setShippingCountry(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="chk-notes" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  {t.checkout.giftNote}
                </label>
                <input
                  id="chk-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Include handwritten gift card"
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* Razorpay Payment */}
          <div className="bg-surface border border-hairline rounded-lg p-6 space-y-5">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <h2 className="text-base font-semibold text-ink inline-flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-pine-text" strokeWidth={1.75} />
                {t.checkout.stepPayment}
              </h2>
              <span className="text-xs text-ink-muted inline-flex items-center gap-1">
                <Lock className="w-3.5 h-3.5" />
                {razorpayConfigured ? t.checkout.liveGateway : t.checkout.previewCheckout}
              </span>
            </div>

            {razorpayConfigured ? (
              <p className="text-xs text-ink-secondary bg-canvas border border-hairline rounded-md px-3.5 py-3 leading-relaxed">
                You will be prompted with Razorpay&apos;s secure payment sheet to complete your INR payment via UPI,
                RuPay/Visa/Mastercard cards, Netbanking, or Wallets. Your payment signature is verified on our server
                before your order is confirmed.
              </p>
            ) : (
              <>
                <p className="text-xs text-ink-secondary bg-canvas border border-hairline rounded-md px-3.5 py-2.5 leading-relaxed">
                  {t.checkout.previewBanner}
                </p>

                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      { id: 'UPI', label: 'UPI', icon: Smartphone },
                      { id: 'Card', label: 'Card', icon: CreditCard },
                      { id: 'Netbanking', label: 'Netbanking', icon: Landmark },
                    ] as const
                  ).map(({ id, label, icon: Icon }) => {
                    const active = paymentMethod === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setPaymentMethod(id)}
                        className={`h-11 px-3 rounded-md border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                          active
                            ? 'border-pine-text bg-pine-soft text-pine-text'
                            : 'border-hairline bg-surface text-ink-secondary hover:bg-canvas'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                        {label}
                      </button>
                    );
                  })}
                </div>

                {paymentMethod === 'UPI' && (
                  <div>
                    <label htmlFor="chk-upi-app" className="block text-xs font-medium text-ink-secondary mb-1.5">
                      Preferred UPI app (preview)
                    </label>
                    <select
                      id="chk-upi-app"
                      value={upiApp}
                      onChange={(e) => setUpiApp(e.target.value)}
                      className={inputClass}
                    >
                      <option value="Google Pay / PhonePe">Google Pay / PhonePe</option>
                      <option value="BHIM UPI">BHIM UPI</option>
                      <option value="Paytm UPI">Paytm UPI</option>
                      <option value="Amazon Pay UPI">Amazon Pay UPI</option>
                    </select>
                  </div>
                )}

                {paymentMethod === 'Card' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="chk-brand" className="block text-xs font-medium text-ink-secondary mb-1.5">
                        {t.checkout.cardNetwork}
                      </label>
                      <select
                        id="chk-brand"
                        value={cardBrand}
                        onChange={(e) => setCardBrand(e.target.value)}
                        className={inputClass}
                      >
                        <option value="RuPay">RuPay</option>
                        <option value="Visa">Visa</option>
                        <option value="Mastercard">Mastercard</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="chk-last4" className="block text-xs font-medium text-ink-secondary mb-1.5">
                        Last 4 test digits (optional)
                      </label>
                      <input
                        id="chk-last4"
                        inputMode="numeric"
                        maxLength={4}
                        value={cardLast4Input}
                        onChange={(e) => setCardLast4Input(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="4242"
                        className={`${inputClass} font-mono tabular-nums`}
                      />
                    </div>
                  </div>
                )}

                {paymentMethod === 'Netbanking' && (
                  <div>
                    <label htmlFor="chk-bank" className="block text-xs font-medium text-ink-secondary mb-1.5">
                      Select bank (preview)
                    </label>
                    <select
                      id="chk-bank"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      className={inputClass}
                    >
                      <option value="HDFC Bank">HDFC Bank</option>
                      <option value="ICICI Bank">ICICI Bank</option>
                      <option value="State Bank of India">State Bank of India</option>
                      <option value="Axis Bank">Axis Bank</option>
                      <option value="Federal Bank">Federal Bank</option>
                    </select>
                  </div>
                )}
              </>
            )}
          </div>

          {submitError && (
            <div className="text-sm text-danger bg-danger-soft border border-danger-border rounded-md px-4 py-3">
              {submitError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || quoteLoading || !quote}
            className="w-full h-12 text-sm font-medium text-white bg-pine hover:bg-pine-hover disabled:bg-hairline-strong rounded-md transition-colors cursor-pointer"
          >
            {submitting
              ? t.checkout.processing
              : quote
                ? `${t.checkout.payNow} · ${formatMoneyExact(quote.totalCents)}`
                : 'Calculating…'}
          </button>

          <p className="text-xs text-ink-muted flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-pine-text" />
            {t.checkout.securityNote}
          </p>

          <p className="text-[11px] text-ink-muted text-center leading-relaxed">
            By placing your order, you agree to our{' '}
            {(
              [
                { view: 'terms', label: 'Terms & Conditions' },
                { view: 'privacy', label: 'Privacy Policy' },
                { view: 'shipping', label: 'Shipping Policy' },
                { view: 'refund', label: 'Refund & Cancellation Policy' },
              ] as const
            ).map((item, idx, arr) => (
              <span key={item.view}>
                <a
                  href={VIEW_PATHS[item.view]}
                  onClick={(e) => {
                    if (!onNavigatePolicy || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    onNavigatePolicy(item.view);
                  }}
                  className="text-pine-text hover:underline"
                >
                  {item.label}
                </a>
                {idx < arr.length - 2 ? ', ' : idx === arr.length - 2 ? ', and ' : '.'}
              </span>
            ))}
          </p>
        </div>

        {/* Right: Authoritative Order Summary */}
        <aside className="lg:col-span-5 bg-surface border border-hairline rounded-lg p-6 lg:sticky lg:top-24 space-y-5">
          <h2 className="text-base font-semibold text-ink">{t.checkout.orderSummary}</h2>

          {quoteLoading ? (
            <div className="space-y-3 py-4">
              <div className="h-14 bg-surface-muted rounded animate-pulse" />
              <div className="h-14 bg-surface-muted rounded animate-pulse" />
            </div>
          ) : quoteError ? (
            <div className="text-sm text-danger bg-danger-soft border border-danger-border rounded-md px-3.5 py-3">
              {quoteError}
            </div>
          ) : quote ? (
            <>
              <div className="divide-y divide-surface-muted">
                {quote.items.map((item) => (
                  <div key={`${item.productId}-${item.variantId}`} className="py-3 flex items-center gap-3">
                    <SafeImage src={item.imageUrl} alt={item.productName} className="w-14 h-14 rounded-md shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-ink truncate">{item.productName}</p>
                      <p className="text-xs text-ink-muted">
                        {item.variantLabel} · ×<span className="font-mono tabular-nums">{item.quantity}</span>
                      </p>
                    </div>
                    <span className="font-mono text-sm text-ink tabular-nums">
                      {formatMoneyExact(item.lineTotalCents)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-hairline flex gap-2">
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                  placeholder={t.bag.promoPlaceholder}
                  className="flex-1 h-9 px-3 text-xs font-mono uppercase bg-canvas border border-hairline rounded-md"
                />
                <button
                  type="button"
                  onClick={() => onPromoCodeChange(promoInput.trim().toUpperCase())}
                  className="px-3.5 h-9 text-xs font-medium text-ink bg-surface border border-hairline hover:bg-surface-muted rounded-md cursor-pointer"
                >
                  {t.bag.apply}
                </button>
              </div>
              {quote.promoError && <p className="text-xs text-danger">{quote.promoError}</p>}
              {quote.promoCode && (
                <p className="text-xs text-success">
                  Promo <span className="font-mono font-medium">{quote.promoCode}</span> applied.
                </p>
              )}

              <dl className="space-y-2 pt-3 border-t border-hairline text-sm">
                <div className="flex justify-between text-ink-secondary">
                  <dt>{t.checkout.subtotal}</dt>
                  <dd className="font-mono tabular-nums text-ink">{formatMoneyExact(quote.subtotalCents)}</dd>
                </div>
                {quote.discountCents > 0 && (
                  <div className="flex justify-between text-success">
                    <dt>{t.checkout.discount} ({quote.promoCode})</dt>
                    <dd className="font-mono tabular-nums">-{formatMoneyExact(quote.discountCents)}</dd>
                  </div>
                )}
                <div className="flex justify-between text-ink-secondary">
                  <dt>{t.checkout.shipping}</dt>
                  <dd className="font-mono tabular-nums text-ink">
                    {quote.shippingCents === 0 ? t.checkout.free : formatMoneyExact(quote.shippingCents)}
                  </dd>
                </div>
                <div className="flex justify-between text-xs text-ink-muted">
                  <dt>{t.checkout.gst}</dt>
                  <dd className="font-mono tabular-nums">{formatMoneyExact(quote.taxCents)}</dd>
                </div>
                <div className="flex justify-between pt-3 border-t border-hairline text-base font-semibold text-ink">
                  <dt>{t.checkout.total}</dt>
                  <dd className="font-mono tabular-nums">{formatMoneyExact(quote.totalCents)}</dd>
                </div>
              </dl>
            </>
          ) : null}
        </aside>
      </form>
    </section>
  );
}

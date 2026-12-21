import { useState, type FormEvent, type MouseEvent, type ReactNode } from 'react';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Mail,
  MapPin,
  Phone,
  RotateCcw,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import type { PublicConfig } from '../shared/types.ts';
import { formatMoney } from '../lib/format.ts';
import { MERCHANT_INFO } from '../lib/merchant.ts';
import { POLICY_LINKS, VIEW_PATHS, type AppView, type PolicyView } from '../lib/routes.ts';

interface PolicyPagesProps {
  activePage: PolicyView;
  config: PublicConfig;
  onNavigate: (view: AppView) => void;
}

const PAGE_ICONS: Record<PolicyView, typeof FileText> = {
  about: Building2,
  contact: Mail,
  privacy: ShieldCheck,
  terms: FileText,
  shipping: Truck,
  refund: RotateCcw,
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 pt-6 border-t border-hairline first:pt-0 first:border-t-0">
      <h2 className="font-display text-2xl font-semibold text-ink">{title}</h2>
      <div className="space-y-3 text-sm leading-relaxed text-ink-secondary">{children}</div>
    </section>
  );
}

function BulletList({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc pl-5 space-y-1.5 text-sm leading-relaxed text-ink-secondary">
      {items.map((item, idx) => (
        <li key={idx}>{item}</li>
      ))}
    </ul>
  );
}

function ContactForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [topic, setTopic] = useState('Order & Shipping');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);

  const summaryText = [
    `Name: ${name.trim()}`,
    `Email: ${email.trim()}`,
    orderNumber.trim() ? `Order Number: ${orderNumber.trim()}` : null,
    `Topic: ${topic}`,
    '',
    message.trim(),
  ]
    .filter((line): line is string => line !== null)
    .join('\n');

  const mailtoHref = `mailto:${MERCHANT_INFO.supportEmail}?subject=${encodeURIComponent(
    `[${topic}] ${orderNumber.trim() ? `Order ${orderNumber.trim()} - ` : ''}${name.trim() || 'Customer Inquiry'}`,
  )}&body=${encodeURIComponent(summaryText)}`;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSubmitted(true);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  const inputClass =
    'w-full h-10 px-3 text-sm bg-canvas border border-hairline rounded-md text-ink placeholder:text-ink-faint focus:border-pine-text transition-colors';

  if (submitted) {
    return (
      <div className="bg-pine-soft border border-pine-text/30 rounded-lg p-6 space-y-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-pine-text shrink-0 mt-0.5" strokeWidth={1.75} />
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-ink">Message ready to send</h3>
            <p className="text-xs text-ink-secondary leading-relaxed">
              This storefront does not send contact forms directly through the browser. Click below to open your email
              app pre-filled to <span className="font-medium text-ink">{MERCHANT_INFO.supportEmail}</span>, or copy
              your message summary.
            </p>
          </div>
        </div>

        <pre className="text-xs bg-surface border border-hairline rounded-md p-3.5 text-ink-secondary whitespace-pre-wrap font-mono overflow-x-auto">
          {summaryText}
        </pre>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={mailtoHref}
            className="inline-flex items-center gap-2 px-4 h-10 text-xs font-medium text-white bg-pine hover:bg-pine-hover rounded-md transition-colors"
          >
            <Mail className="w-3.5 h-3.5" />
            Open in Email App
          </a>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 px-4 h-10 text-xs font-medium text-ink bg-surface border border-hairline hover:bg-surface-muted rounded-md transition-colors cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            {copied ? 'Copied!' : 'Copy Message'}
          </button>
          <button
            type="button"
            onClick={() => setSubmitted(false)}
            className="text-xs font-medium text-ink-muted hover:text-ink underline cursor-pointer"
          >
            Edit message
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="contact-name" className="text-xs font-medium text-ink-secondary">
            Full name
          </label>
          <input
            id="contact-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Aarav Sharma"
            className={inputClass}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="contact-email" className="text-xs font-medium text-ink-secondary">
            Email address
          </label>
          <input
            id="contact-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className={inputClass}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="contact-topic" className="text-xs font-medium text-ink-secondary">
            Topic
          </label>
          <select
            id="contact-topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className={inputClass}
          >
            <option>Order &amp; Shipping</option>
            <option>Cancellation / Return / Refund</option>
            <option>Payment Issue (Razorpay / UPI / Card)</option>
            <option>Product &amp; Care Inquiry</option>
            <option>Grievance / Compliance</option>
            <option>Bulk / Corporate Gifting</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="contact-order" className="text-xs font-medium text-ink-secondary">
            Order number (optional)
          </label>
          <input
            id="contact-order"
            type="text"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="e.g. KQ-1001"
            className={inputClass}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="contact-message" className="text-xs font-medium text-ink-secondary">
          Message
        </label>
        <textarea
          id="contact-message"
          rows={4}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Tell us how we can help you with your order, payment, or product question."
          className="w-full p-3 text-sm bg-canvas border border-hairline rounded-md text-ink placeholder:text-ink-faint focus:border-pine-text transition-colors resize-y"
        />
      </div>

      <button
        type="submit"
        className="inline-flex items-center justify-center gap-2 px-5 h-10 text-sm font-medium text-white bg-pine hover:bg-pine-hover rounded-md transition-colors cursor-pointer"
      >
        <Mail className="w-4 h-4" />
        Prepare Support Email
      </button>
    </form>
  );
}

export function PolicyPages({ activePage, config, onNavigate }: PolicyPagesProps) {
  const ActiveIcon = PAGE_ICONS[activePage];
  const activeMeta = POLICY_LINKS.find((p) => p.view === activePage)!;
  const freeThreshold = formatMoney(config.freeShippingThresholdCents);
  const standardShipping = formatMoney(config.standardShippingCents);
  const gstPercent = Math.round(config.taxRate * 100);

  const handleLinkClick = (e: MouseEvent<HTMLAnchorElement>, view: AppView) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(view);
  };

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-10 sm:py-14">
      <div className="mb-8">
        <a
          href={VIEW_PATHS.home}
          onClick={(e) => handleLinkClick(e, 'home')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Storefront
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Sidebar policy index */}
        <aside className="lg:col-span-3 lg:sticky lg:top-24 space-y-4">
          <div className="bg-surface border border-hairline rounded-lg p-4 space-y-3">
            <p className="text-xs font-semibold text-ink-muted uppercase tracking-wider px-2">
              Store &amp; Legal Policies
            </p>
            <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0" aria-label="Policy pages">
              {POLICY_LINKS.map((item) => {
                const Icon = PAGE_ICONS[item.view];
                const isActive = item.view === activePage;
                return (
                  <a
                    key={item.view}
                    href={item.path}
                    onClick={(e) => handleLinkClick(e, item.view)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`inline-flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-pine-soft text-pine-text'
                        : 'text-ink-secondary hover:bg-surface-muted hover:text-ink'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                    <span>{item.label}</span>
                  </a>
                );
              })}
            </nav>
          </div>

          <div className="hidden lg:block bg-surface border border-hairline rounded-lg p-4 space-y-2 text-xs text-ink-secondary">
            <p className="font-semibold text-ink">Need help with an order?</p>
            <p>
              Email:{' '}
              <a href={`mailto:${MERCHANT_INFO.supportEmail}`} className="text-pine-text hover:underline">
                {MERCHANT_INFO.supportEmail}
              </a>
            </p>
            <p>Phone: {MERCHANT_INFO.supportPhone}</p>
            <p className="text-ink-muted">{MERCHANT_INFO.businessHours}</p>
          </div>
        </aside>

        {/* Main policy document */}
        <article className="lg:col-span-9 bg-surface border border-hairline rounded-lg p-6 sm:p-10 space-y-8">
          <header className="space-y-3 pb-6 border-b border-hairline">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-brass">
              <ActiveIcon className="w-4 h-4" strokeWidth={1.75} />
              <span>Customer Care &amp; Compliance</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ink leading-tight">
              {activeMeta.label}
            </h1>
            <p className="text-xs text-ink-muted">
              Last updated: {MERCHANT_INFO.lastUpdated} · Operated by {MERCHANT_INFO.legalEntityName}
            </p>
          </header>

          {activePage === 'about' && (
            <div className="space-y-6">
              <Section title={`Welcome to ${MERCHANT_INFO.brandName}`}>
                <p>
                  {MERCHANT_INFO.brandName} ({MERCHANT_INFO.legalEntityName}) is an Indian online retail boutique
                  offering thoughtfully crafted fine stationery and sculpted artificial jewellery. Our collection
                  includes archival cotton journals, machined brass writing instruments, wax seal sets, and
                  anti-tarnish 18k gold-plated jewellery designed for everyday use and gifting across India.
                </p>
                <p>
                  Every product listing on our website displays accurate photographs, materials, dimensions, live
                  stock availability, and transparent pricing in Indian Rupees (INR).
                </p>
              </Section>

              <Section title="What We Offer">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div className="bg-canvas border border-hairline rounded-md p-4 space-y-1.5">
                    <h3 className="text-sm font-semibold text-ink">Fine Stationery</h3>
                    <p className="text-xs text-ink-secondary leading-relaxed">
                      Smyth-sewn 120 gsm cotton paper journals, solid brass fountain pens, inkwells, and botanical wax
                      seal kits curated for smooth, feather-free writing.
                    </p>
                  </div>
                  <div className="bg-canvas border border-hairline rounded-md p-4 space-y-1.5">
                    <h3 className="text-sm font-semibold text-ink">Artificial Jewellery</h3>
                    <p className="text-xs text-ink-secondary leading-relaxed">
                      Hypoallergenic brass bases finished with sealed 18k gold plating, baroque pearl accents, and
                      contemporary kundan designs built for lasting wear.
                    </p>
                  </div>
                </div>
              </Section>

              <Section title="Pricing, Shipping & Secure Payments">
                <BulletList
                  items={[
                    <>
                      All prices are listed in <strong>INR (₹)</strong> and are <strong>inclusive of GST ({gstPercent}%)</strong>.
                      Shipping charges are clearly itemized before payment confirmation.
                    </>,
                    <>
                      Complimentary express shipping is available on orders of <strong>{freeThreshold}</strong> and
                      above. Standard shipping is <strong>{standardShipping}</strong> for smaller orders.
                    </>,
                    <>
                      Orders are processed and dispatched within <strong>{MERCHANT_INFO.dispatchWindowHours}</strong>{' '}
                      with real-time status tracking available on our{' '}
                      <a
                        href={VIEW_PATHS.track}
                        onClick={(e) => handleLinkClick(e, 'track')}
                        className="text-pine-text hover:underline font-medium"
                      >
                        Track Order
                      </a>{' '}
                      page.
                    </>,
                    <>
                      Online payments are processed securely through <strong>Razorpay</strong> supporting UPI,
                      credit/debit cards, netbanking, and supported wallets. We never store your card numbers, CVVs, or
                      UPI PINs on our servers.
                    </>,
                  ]}
                />
              </Section>

              <Section title="Business Details">
                <div className="bg-canvas border border-hairline rounded-md p-4 space-y-1.5 text-xs text-ink-secondary">
                  <p>
                    <strong className="text-ink">Brand Name:</strong> {MERCHANT_INFO.brandName}
                  </p>
                  <p>
                    <strong className="text-ink">Legal / Merchant Name:</strong> {MERCHANT_INFO.legalEntityName}
                  </p>
                  <p>
                    <strong className="text-ink">Website:</strong>{' '}
                    <a href={MERCHANT_INFO.websiteUrl} className="text-pine-text hover:underline">
                      {MERCHANT_INFO.websiteUrl}
                    </a>
                  </p>
                  <p>
                    <strong className="text-ink">Registered Office:</strong> {MERCHANT_INFO.registeredAddress.join(', ')}
                  </p>
                  <p>
                    <strong className="text-ink">Tax Registration:</strong> {MERCHANT_INFO.gstin}
                  </p>
                  <p>
                    <strong className="text-ink">Support Email:</strong>{' '}
                    <a href={`mailto:${MERCHANT_INFO.supportEmail}`} className="text-pine-text hover:underline">
                      {MERCHANT_INFO.supportEmail}
                    </a>
                  </p>
                  <p>
                    <strong className="text-ink">Support Phone:</strong> {MERCHANT_INFO.supportPhone}
                  </p>
                </div>
              </Section>
            </div>
          )}

          {activePage === 'contact' && (
            <div className="space-y-6">
              <Section title="Get in Touch">
                <p>
                  Have a question about an order, Razorpay payment, shipping status, return, or product specification?
                  Reach our customer support team using the details below. We aim to respond to all emails within 1
                  business day.
                </p>
              </Section>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-canvas border border-hairline rounded-md p-4 flex items-start gap-3">
                  <Mail className="w-4 h-4 text-pine-text shrink-0 mt-0.5" strokeWidth={1.75} />
                  <div className="space-y-1 text-xs">
                    <p className="font-semibold text-ink">Customer Support Email</p>
                    <a href={`mailto:${MERCHANT_INFO.supportEmail}`} className="text-pine-text hover:underline block">
                      {MERCHANT_INFO.supportEmail}
                    </a>
                  </div>
                </div>

                <div className="bg-canvas border border-hairline rounded-md p-4 flex items-start gap-3">
                  <Phone className="w-4 h-4 text-pine-text shrink-0 mt-0.5" strokeWidth={1.75} />
                  <div className="space-y-1 text-xs">
                    <p className="font-semibold text-ink">Phone / Helpline</p>
                    <a
                      href={`tel:${MERCHANT_INFO.supportPhone.replace(/[^+\d]/g, '')}`}
                      className="text-pine-text hover:underline block"
                    >
                      {MERCHANT_INFO.supportPhone}
                    </a>
                  </div>
                </div>

                <div className="bg-canvas border border-hairline rounded-md p-4 flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-pine-text shrink-0 mt-0.5" strokeWidth={1.75} />
                  <div className="space-y-1 text-xs text-ink-secondary">
                    <p className="font-semibold text-ink">Operating &amp; Registered Address</p>
                    <p className="font-medium text-ink">
                      {MERCHANT_INFO.brandName} (Proprietor: {MERCHANT_INFO.legalEntityName})
                    </p>
                    {MERCHANT_INFO.registeredAddress.map((line) => (
                      <p key={line}>{line}</p>
                    ))}
                    <p className="pt-1 text-ink-muted">{MERCHANT_INFO.gstin}</p>
                  </div>
                </div>

                <div className="bg-canvas border border-hairline rounded-md p-4 flex items-start gap-3">
                  <Clock className="w-4 h-4 text-pine-text shrink-0 mt-0.5" strokeWidth={1.75} />
                  <div className="space-y-1 text-xs text-ink-secondary">
                    <p className="font-semibold text-ink">Working Hours</p>
                    <p>{MERCHANT_INFO.businessHours}</p>
                    <p className="text-ink-muted pt-1">
                      For instant order status, visit our{' '}
                      <a
                        href={VIEW_PATHS.track}
                        onClick={(e) => handleLinkClick(e, 'track')}
                        className="text-pine-text hover:underline"
                      >
                        Track Order
                      </a>{' '}
                      page.
                    </p>
                  </div>
                </div>
              </div>

              <Section title="Send Us a Message">
                <ContactForm />
              </Section>

              <Section title="Grievance Officer (India E-Commerce Rules)">
                <p>
                  In accordance with the Consumer Protection (E-Commerce) Rules, 2020 and the Information Technology
                  Act, 2000, the name and contact details of the Grievance Officer are provided below:
                </p>
                <div className="bg-canvas border border-hairline rounded-md p-4 text-xs text-ink-secondary space-y-1">
                  <p>
                    <strong className="text-ink">Officer:</strong> {MERCHANT_INFO.grievanceOfficer.name} (
                    {MERCHANT_INFO.grievanceOfficer.designation})
                  </p>
                  <p>
                    <strong className="text-ink">Email:</strong>{' '}
                    <a href={`mailto:${MERCHANT_INFO.grievanceEmail}`} className="text-pine-text hover:underline">
                      {MERCHANT_INFO.grievanceEmail}
                    </a>
                  </p>
                  <p>
                    <strong className="text-ink">Address:</strong> {MERCHANT_INFO.registeredAddress.join(', ')}
                  </p>
                  <p>
                    <strong className="text-ink">Response Timeline:</strong> {MERCHANT_INFO.grievanceOfficer.responseSla}
                  </p>
                </div>
              </Section>
            </div>
          )}

          {activePage === 'privacy' && (
            <div className="space-y-6">
              <Section title="1. Overview">
                <p>
                  This Privacy Policy explains how {MERCHANT_INFO.legalEntityName} (operating{' '}
                  <strong>{MERCHANT_INFO.brandName}</strong> at {MERCHANT_INFO.websiteUrl}) collects, uses, stores, and
                  protects your personal information when you browse our website, place an order, or contact customer
                  support. We handle personal data in compliance with applicable Indian laws, including the Information
                  Technology Act, 2000 and the Digital Personal Data Protection Act, 2023.
                </p>
              </Section>

              <Section title="2. Information We Collect">
                <BulletList
                  items={[
                    <>
                      <strong>Contact &amp; Delivery Details:</strong> Your full name, email address, phone number,
                      shipping street address, city, state, PIN code, country, and optional gift notes provided during
                      checkout.
                    </>,
                    <>
                      <strong>Order &amp; Transaction Records:</strong> Products purchased, quantities, promo codes,
                      order totals, GST/tax breakdown, payment method category (e.g., UPI, Card, Netbanking), Razorpay
                      order/payment reference IDs, and masked last 4 digits of a card when applicable.
                    </>,
                    <>
                      <strong>Technical &amp; Preference Data:</strong> Approximate region derived from your IP address
                      to suggest an appropriate Indian regional language, plus browser storage preferences for your
                      shopping bag, selected language, and dark/light theme.
                    </>,
                    <>
                      <strong>Support Communications:</strong> Information you voluntarily share when emailing or
                      calling our customer care team.
                    </>,
                  ]}
                />
              </Section>

              <Section title="3. Payment Security (Razorpay)">
                <p>
                  All online payments are processed securely by <strong>Razorpay Software Private Limited</strong>, a
                  PCI-DSS compliant payment gateway. We <strong>do not collect, process, or store</strong> your full
                  credit/debit card numbers, CVV/CVC codes, netbanking passwords, or UPI PINs on our servers. Payment
                  verification is performed server-side using cryptographic signature checks.
                </p>
              </Section>

              <Section title="4. How We Use Your Information">
                <BulletList
                  items={[
                    'Process, confirm, pack, and deliver your orders accurately.',
                    'Verify payments, prevent fraud, and maintain statutory tax/GST invoices and accounting records.',
                    'Provide order tracking updates, respond to inquiries, and process cancellations or refunds.',
                    'Remember your shopping bag, preferred language, and theme settings.',
                    'Comply with legal, regulatory, and law enforcement obligations.',
                  ]}
                />
              </Section>

              <Section title="5. Cookies & Local Storage">
                <p>
                  We use essential browser{' '}
                  <code className="font-mono text-xs px-1 py-0.5 rounded bg-surface-muted text-ink">localStorage</code>{' '}
                  entries to preserve your shopping bag, selected regional language, and theme preference (dark/light).
                  We do not sell your personal information to data brokers or third-party advertisers.
                </p>
              </Section>

              <Section title="6. Information Sharing & Disclosure">
                <p>We share your personal data only as necessary with trusted service providers:</p>
                <BulletList
                  items={[
                    'Payment gateway partner (Razorpay) to authorize, capture, verify, and refund transactions.',
                    'Logistics and courier partners to deliver your orders and provide shipment tracking.',
                    'Government, tax, or regulatory authorities when required by applicable law or valid legal process.',
                  ]}
                />
              </Section>

              <Section title="7. Data Retention & Security">
                <p>
                  We retain order and invoicing records for as long as required under Indian tax and accounting laws,
                  and apply reasonable technical and organizational safeguards including HTTPS/TLS encryption, hashed
                  credentials, and restricted access to merchant administration tools.
                </p>
              </Section>

              <Section title="8. Your Rights">
                <p>
                  You may request access to, correction of, or deletion of your personal information (subject to legal
                  retention obligations) by emailing{' '}
                  <a href={`mailto:${MERCHANT_INFO.supportEmail}`} className="text-pine-text hover:underline">
                    {MERCHANT_INFO.supportEmail}
                  </a>
                  .
                </p>
              </Section>

              <Section title="9. Updates & Grievance Officer">
                <p>
                  We may update this Privacy Policy periodically to reflect operational or legal changes. For privacy
                  complaints or data requests, contact our Grievance Officer at{' '}
                  <a href={`mailto:${MERCHANT_INFO.grievanceEmail}`} className="text-pine-text hover:underline">
                    {MERCHANT_INFO.grievanceEmail}
                  </a>
                  . {MERCHANT_INFO.grievanceOfficer.responseSla}
                </p>
              </Section>
            </div>
          )}

          {activePage === 'terms' && (
            <div className="space-y-6">
              <Section title="1. Acceptance of Terms">
                <p>
                  By accessing or purchasing from <strong>{MERCHANT_INFO.brandName}</strong> ({MERCHANT_INFO.websiteUrl}
                  ), operated by {MERCHANT_INFO.legalEntityName}, you agree to be bound by these Terms &amp; Conditions
                  along with our{' '}
                  <a
                    href={VIEW_PATHS.privacy}
                    onClick={(e) => handleLinkClick(e, 'privacy')}
                    className="text-pine-text hover:underline"
                  >
                    Privacy Policy
                  </a>
                  ,{' '}
                  <a
                    href={VIEW_PATHS.shipping}
                    onClick={(e) => handleLinkClick(e, 'shipping')}
                    className="text-pine-text hover:underline"
                  >
                    Shipping &amp; Delivery Policy
                  </a>
                  , and{' '}
                  <a
                    href={VIEW_PATHS.refund}
                    onClick={(e) => handleLinkClick(e, 'refund')}
                    className="text-pine-text hover:underline"
                  >
                    Cancellation &amp; Refund Policy
                  </a>
                  .
                </p>
              </Section>

              <Section title="2. Eligibility">
                <p>
                  You must be at least 18 years old and legally competent to enter into a binding contract under the
                  Indian Contract Act, 1872 to place an order on our website.
                </p>
              </Section>

              <Section title="3. Products, Pricing & GST">
                <BulletList
                  items={[
                    'We strive to display product descriptions, dimensions, materials, and colours as accurately as possible. Minor variations may occur due to artisanal finishing and display calibration.',
                    <>
                      All prices are denominated in <strong>Indian Rupees (INR)</strong> and are{' '}
                      <strong>inclusive of applicable GST ({gstPercent}%)</strong>. Promotional discounts and shipping
                      fees ({freeThreshold}+ free; otherwise {standardShipping}) are calculated and verified on our
                      server before you confirm payment.
                    </>,
                    'We reserve the right to update prices, discontinue products, or correct typographical or pricing errors at any time prior to order acceptance.',
                  ]}
                />
              </Section>

              <Section title="4. Orders & Payments">
                <BulletList
                  items={[
                    'Placing an order constitutes an offer to purchase. Order acceptance occurs once payment is successfully verified via Razorpay and an order confirmation number is issued.',
                    'All online payments are processed via Razorpay (UPI, Credit/Debit Cards, Netbanking, and supported Wallets).',
                    'If an order cannot be fulfilled due to stock unavailability, suspected fraud, or an unserviceable address, we will notify you promptly and issue a full refund to the original payment method.',
                  ]}
                />
              </Section>

              <Section title="5. Intellectual Property">
                <p>
                  All logos, trademarks (including <strong>{MERCHANT_INFO.brandName}</strong>), product photography,
                  editorial copy, and website code are the intellectual property of {MERCHANT_INFO.legalEntityName} or
                  its licensors. You may not copy, reproduce, resell, or redistribute any content without written
                  permission.
                </p>
              </Section>

              <Section title="6. Prohibited Conduct">
                <p>
                  You agree not to misuse the website, submit fraudulent orders or payment disputes, attempt unauthorized
                  access to our systems or merchant console, or interfere with site availability.
                </p>
              </Section>

              <Section title="7. Limitation of Liability">
                <p>
                  To the fullest extent permitted by Indian law, {MERCHANT_INFO.legalEntityName} shall not be liable for
                  indirect, incidental, or consequential damages arising from your use of the website or delayed
                  deliveries caused by events outside our reasonable control (such as weather, strikes, or courier
                  disruptions). Our total aggregate liability for any claim related to an order shall not exceed the
                  amount actually paid by you for that order.
                </p>
              </Section>

              <Section title="8. Governing Law & Jurisdiction">
                <p>
                  These Terms &amp; Conditions are governed by the laws of India. Any disputes arising out of or relating
                  to these terms or your purchase shall be subject to the exclusive jurisdiction of the competent courts
                  in <strong>{MERCHANT_INFO.jurisdictionCity}</strong>.
                </p>
              </Section>

              <Section title="9. Contact Information">
                <p>
                  Questions about these Terms &amp; Conditions can be sent to{' '}
                  <a href={`mailto:${MERCHANT_INFO.supportEmail}`} className="text-pine-text hover:underline">
                    {MERCHANT_INFO.supportEmail}
                  </a>{' '}
                  or by phone at {MERCHANT_INFO.supportPhone}.
                </p>
              </Section>
            </div>
          )}

          {activePage === 'shipping' && (
            <div className="space-y-6">
              <Section title="1. Serviceable Locations">
                <p>
                  We ship across India via trusted courier partners to all serviceable PIN codes. At this time, we do
                  not offer international shipping outside India.
                </p>
              </Section>

              <Section title="2. Shipping Rates">
                <div className="overflow-x-auto border border-hairline rounded-md">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-canvas text-ink-muted border-b border-hairline">
                      <tr>
                        <th className="px-4 py-3 font-medium">Order Value</th>
                        <th className="px-4 py-3 font-medium">Shipping Method</th>
                        <th className="px-4 py-3 font-medium">Charge (INR)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline text-ink-secondary">
                      <tr>
                        <td className="px-4 py-3 tabular-nums">Under {freeThreshold}</td>
                        <td className="px-4 py-3">Express Domestic Courier</td>
                        <td className="px-4 py-3 font-mono text-ink tabular-nums">{standardShipping}</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 tabular-nums">{freeThreshold} and above</td>
                        <td className="px-4 py-3">Express Domestic Courier</td>
                        <td className="px-4 py-3 font-medium text-success">Free</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </Section>

              <Section title="3. Processing & Dispatch Timeline">
                <p>
                  In-stock orders placed before 2:00 PM IST on business days (Monday – Saturday) are processed and
                  dispatched within <strong>{MERCHANT_INFO.dispatchWindowHours}</strong>. Orders placed on Sundays or
                  public holidays are dispatched on the next business day.
                </p>
              </Section>

              <Section title="4. Estimated Delivery Timelines">
                <BulletList
                  items={[
                    <>
                      <strong>Metro Cities:</strong> {MERCHANT_INFO.metroDeliveryDays} after dispatch.
                    </>,
                    <>
                      <strong>Rest of India / Remote PIN codes:</strong> {MERCHANT_INFO.nonMetroDeliveryDays} after
                      dispatch.
                    </>,
                    'Delivery timelines are estimates and may be affected by public holidays, severe weather, regional restrictions, or courier operational delays.',
                  ]}
                />
              </Section>

              <Section title="5. Order Tracking">
                <p>
                  Once your order is shipped, courier name and tracking details are attached to your order. You can check
                  real-time fulfillment status anytime on our{' '}
                  <a
                    href={VIEW_PATHS.track}
                    onClick={(e) => handleLinkClick(e, 'track')}
                    className="text-pine-text hover:underline font-medium"
                  >
                    Track Order
                  </a>{' '}
                  page using your order number and checkout email address.
                </p>
              </Section>

              <Section title="6. Packaging & Damaged Shipments">
                <p>
                  Stationery and jewellery orders are packed with protective cushioning to prevent transit damage. If
                  your parcel arrives visibly tampered with or damaged, please capture clear photos/unboxing video and
                  contact us within <strong>48 hours of delivery</strong> at{' '}
                  <a href={`mailto:${MERCHANT_INFO.supportEmail}`} className="text-pine-text hover:underline">
                    {MERCHANT_INFO.supportEmail}
                  </a>{' '}
                  so we can arrange a prompt replacement or refund.
                </p>
              </Section>

              <Section title="7. Incorrect Address or Undelivered Packages">
                <p>
                  Please verify your street address, PIN code, and phone number carefully before completing payment. If a
                  shipment is returned to us due to an incorrect address or repeated failed delivery attempts, we will
                  contact you to arrange re-shipping (additional courier fees may apply) or a refund less actual
                  two-way shipping charges.
                </p>
              </Section>
            </div>
          )}

          {activePage === 'refund' && (
            <div className="space-y-6">
              <Section title="1. Order Cancellation Policy">
                <BulletList
                  items={[
                    <>
                      <strong>Before Dispatch:</strong> You may cancel your order for a full refund at any time before
                      it is handed over to the courier (typically within {MERCHANT_INFO.dispatchWindowHours} of order
                      placement) by emailing{' '}
                      <a href={`mailto:${MERCHANT_INFO.supportEmail}`} className="text-pine-text hover:underline">
                        {MERCHANT_INFO.supportEmail}
                      </a>{' '}
                      or calling {MERCHANT_INFO.supportPhone} with your order number.
                    </>,
                    <>
                      <strong>After Dispatch:</strong> Once shipped, orders cannot be cancelled in transit. You may
                      request an eligible return after delivery as described below.
                    </>,
                    <>
                      <strong>Merchant Cancellations:</strong> If we must cancel an order due to unforeseen stock or
                      fulfillment issues, 100% of the paid amount will be refunded automatically.
                    </>,
                  ]}
                />
              </Section>

              <Section title="2. Returns & Replacements Eligibility">
                <p>
                  We accept return or replacement requests within{' '}
                  <strong>{MERCHANT_INFO.returnWindowDays} days of delivery</strong> for orders that meet the following
                  conditions:
                </p>
                <BulletList
                  items={[
                    'You received a damaged, defective, or incorrect item.',
                    'The item is unused, unworn, unwashed, and returned in its original packaging with all tags, seals, and accessories intact.',
                    'For transit damage or missing-item claims, please notify us within 48 hours of delivery along with photographs (and an unboxing video if available).',
                  ]}
                />
              </Section>

              <Section title="3. Non-Returnable Items">
                <BulletList
                  items={[
                    'Pierced earrings once unsealed or worn, for hygiene and safety reasons (unless received damaged or defective).',
                    'Stationery items (journals, notebooks, wax seals, ink) that have been written in, opened from protective shrink wrap, or used.',
                    'Customized, monogrammed, or personalized products.',
                    'Items returned without original packaging or requested after the 7-day window.',
                  ]}
                />
              </Section>

              <Section title="4. How to Request a Return or Cancellation">
                <BulletList
                  items={[
                    <>
                      Email{' '}
                      <a href={`mailto:${MERCHANT_INFO.supportEmail}`} className="text-pine-text hover:underline">
                        {MERCHANT_INFO.supportEmail}
                      </a>{' '}
                      with your <strong>Order Number</strong>, registered email address, reason for return/cancellation,
                      and photos if the item is damaged or incorrect.
                    </>,
                    'Our support team will confirm eligibility and share reverse pickup or return instructions within 1–2 business days.',
                    'Once the returned item reaches our studio and passes quality inspection, your replacement or refund will be initiated.',
                  ]}
                />
              </Section>

              <Section title="5. Refund Timeline & Method">
                <BulletList
                  items={[
                    <>
                      All approved refunds (including pre-dispatch cancellations) are processed back to your{' '}
                      <strong>original payment method</strong> (UPI, Card, Netbanking, or Wallet) via{' '}
                      <strong>Razorpay</strong>.
                    </>,
                    <>
                      Refunds are initiated within 1–2 business days of cancellation or return inspection approval and
                      typically reflect in your bank/card/UPI account within{' '}
                      <strong>{MERCHANT_INFO.refundTimelineDays}</strong>, depending on your issuing bank or payment
                      provider.
                    </>,
                    'If your refund has not appeared after 7 business days from confirmation, please check with your bank/UPI app first and then reach out to us with your Razorpay Payment ID so we can share the ARN/RRN tracking reference.',
                  ]}
                />
              </Section>

              <Section title="6. Support & Escalation">
                <p>
                  For any cancellation, return, or refund query, contact{' '}
                  <a href={`mailto:${MERCHANT_INFO.supportEmail}`} className="text-pine-text hover:underline">
                    {MERCHANT_INFO.supportEmail}
                  </a>{' '}
                  or call {MERCHANT_INFO.supportPhone} ({MERCHANT_INFO.businessHours}).
                </p>
              </Section>
            </div>
          )}
        </article>
      </div>
    </div>
  );
}

export type PolicyView = 'about' | 'contact' | 'privacy' | 'terms' | 'shipping' | 'refund';

export type AppView = 'home' | 'checkout' | 'track' | 'vendor' | PolicyView;

export const VIEW_PATHS: Record<AppView, string> = {
  home: '/',
  checkout: '/checkout',
  track: '/track',
  vendor: '/vendor',
  about: '/about',
  contact: '/contact',
  privacy: '/privacy-policy',
  terms: '/terms-and-conditions',
  shipping: '/shipping-policy',
  refund: '/refund-policy',
};

export const POLICY_LINKS: Array<{ view: PolicyView; label: string; shortLabel: string; path: string }> = [
  { view: 'about', label: 'About Us', shortLabel: 'About Us', path: VIEW_PATHS.about },
  { view: 'contact', label: 'Contact Us', shortLabel: 'Contact Us', path: VIEW_PATHS.contact },
  { view: 'privacy', label: 'Privacy Policy', shortLabel: 'Privacy Policy', path: VIEW_PATHS.privacy },
  { view: 'terms', label: 'Terms & Conditions', shortLabel: 'Terms & Conditions', path: VIEW_PATHS.terms },
  { view: 'shipping', label: 'Shipping & Delivery Policy', shortLabel: 'Shipping Policy', path: VIEW_PATHS.shipping },
  { view: 'refund', label: 'Cancellation & Refund Policy', shortLabel: 'Refund Policy', path: VIEW_PATHS.refund },
];

export const VIEW_TITLES: Record<AppView, string> = {
  home: 'MISOZA — Fine Stationery & Artificial Jewellery',
  checkout: 'Secure Checkout — MISOZA',
  track: 'Track Order — MISOZA',
  vendor: 'Merchant Console — MISOZA',
  about: 'About Us — MISOZA',
  contact: 'Contact Us — MISOZA',
  privacy: 'Privacy Policy — MISOZA',
  terms: 'Terms & Conditions — MISOZA',
  shipping: 'Shipping & Delivery Policy — MISOZA',
  refund: 'Cancellation & Refund Policy — MISOZA',
};

export function isPolicyView(view: AppView): view is PolicyView {
  return (
    view === 'about' ||
    view === 'contact' ||
    view === 'privacy' ||
    view === 'terms' ||
    view === 'shipping' ||
    view === 'refund'
  );
}

export function pathToView(pathname: string): AppView {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  const aliases: Record<string, AppView> = {
    '/': 'home',
    '/checkout': 'checkout',
    '/track': 'track',
    '/track-order': 'track',
    '/vendor': 'vendor',
    '/about': 'about',
    '/about-us': 'about',
    '/contact': 'contact',
    '/contact-us': 'contact',
    '/privacy': 'privacy',
    '/privacy-policy': 'privacy',
    '/terms': 'terms',
    '/terms-and-conditions': 'terms',
    '/shipping': 'shipping',
    '/shipping-policy': 'shipping',
    '/shipping-and-delivery': 'shipping',
    '/refund': 'refund',
    '/refund-policy': 'refund',
    '/cancellation-and-refund': 'refund',
    '/returns': 'refund',
  };
  return aliases[normalized.toLowerCase()] ?? 'home';
}

export function viewToPath(view: AppView): string {
  return VIEW_PATHS[view];
}

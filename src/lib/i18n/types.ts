export type LanguageCode =
  | 'en'
  | 'hi'
  | 'ml'
  | 'ta'
  | 'te'
  | 'kn'
  | 'bn'
  | 'mr'
  | 'gu'
  | 'pa'
  | 'or'
  | 'as'
  | 'ur';

export interface LanguageMeta {
  code: LanguageCode;
  nativeName: string;
  englishName: string;
  regionLabel: string;
  dir: 'ltr' | 'rtl';
}

export interface ProductTranslation {
  name: string;
  subtitle: string;
  description?: string;
}

export interface TranslationDict {
  nav: {
    shop: string;
    stationery: string;
    jewellery: string;
    trackOrder: string;
    vendor: string;
    bag: string;
  };
  hero: {
    kicker: string;
    title: string;
    description: string;
    ctaPrimary: string;
    ctaSecondary: string;
  };
  promises: {
    shippingLabel: string;
    shippingValue: string;
    paperLabel: string;
    paperValue: string;
    jewelleryLabel: string;
    jewelleryValue: string;
    paymentLabel: string;
    paymentValue: string;
  };
  collection: {
    title: string;
    subtitle: string;
    allPieces: string;
    stationery: string;
    jewellery: string;
    searchPlaceholder: string;
    sortFeatured: string;
    sortPriceAsc: string;
    sortPriceDesc: string;
    inStock: string;
    soldOut: string;
    addToBag: string;
    outOfStock: string;
    options: string;
    emptyTitle: string;
    emptyDesc: string;
    resetFilters: string;
    addedToBag: string;
  };
  story: {
    kicker: string;
    title: string;
    body: string;
    statPaper: string;
    statGold: string;
    statDispatch: string;
    cta: string;
  };
  bag: {
    title: string;
    emptyTitle: string;
    emptyDesc: string;
    continueShopping: string;
    freeShippingProgress: string;
    freeShippingUnlocked: string;
    promoPlaceholder: string;
    apply: string;
    subtotal: string;
    taxesNote: string;
    proceedToCheckout: string;
    each: string;
  };
  checkout: {
    backToShop: string;
    title: string;
    subtitle: string;
    stepContact: string;
    fullName: string;
    email: string;
    phone: string;
    street: string;
    city: string;
    state: string;
    pinCode: string;
    country: string;
    giftNote: string;
    stepPayment: string;
    previewBanner: string;
    liveGateway: string;
    previewCheckout: string;
    cardNetwork: string;
    cardNumber: string;
    expiry: string;
    cvc: string;
    payNow: string;
    processing: string;
    securityNote: string;
    orderSummary: string;
    subtotal: string;
    discount: string;
    shipping: string;
    free: string;
    gst: string;
    total: string;
    thankYou: string;
    orderConfirmed: string;
    trackStatus: string;
    returnBoutique: string;
  };
  track: {
    title: string;
    subtitle: string;
    orderNumber: string;
    email: string;
    button: string;
    loading: string;
    sampleOrders: string;
    stepPlaced: string;
    stepProcessing: string;
    stepShipped: string;
    stepDelivered: string;
    destination: string;
    items: string;
  };
  footer: {
    tagline: string;
    languageLabel: string;
  };
  categories: {
    stationery: string;
    jewellery: string;
  };
  badges: Record<string, string>;
  products: Record<string, ProductTranslation>;
}

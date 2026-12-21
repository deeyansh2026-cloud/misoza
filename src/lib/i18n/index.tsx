import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Product } from '../../shared/types.ts';
import type { LanguageCode, LanguageMeta, TranslationDict } from './types.ts';
import { INDIAN_LANGUAGES, LANGUAGE_MAP } from './languages.ts';
import { EN, HI, ML, TA } from './translations_en_hi_ml_ta.ts';
import { BN, KN, MR, TE } from './translations_te_kn_bn_mr.ts';
import { AS, GU, OR, PA, UR } from './translations_gu_pa_or_as_ur.ts';

const LANG_STORAGE_KEY = 'kala_quill_lang_v1';

const DICTIONARIES: Record<LanguageCode, TranslationDict> = {
  en: EN,
  hi: HI,
  ml: ML,
  ta: TA,
  te: TE,
  kn: KN,
  bn: BN,
  mr: MR,
  gu: GU,
  pa: PA,
  or: OR,
  as: AS,
  ur: UR,
};

interface DetectedGeo {
  region: string | null;
  city: string | null;
  country: string | null;
  source: 'ip' | 'accept-language' | 'default' | 'manual';
}

interface I18nContextValue {
  lang: LanguageCode;
  meta: LanguageMeta;
  t: TranslationDict;
  detectedGeo: DetectedGeo | null;
  languages: LanguageMeta[];
  setLanguage: (code: LanguageCode) => void;
  localizeProduct: (product: Product) => { name: string; subtitle: string; categoryName: string; badgeText: string | null };
}

const I18nContext = createContext<I18nContextValue | null>(null);

function readSavedLanguage(): LanguageCode | null {
  try {
    const raw = localStorage.getItem(LANG_STORAGE_KEY);
    if (raw && raw in DICTIONARIES) return raw as LanguageCode;
  } catch {
    // ignore storage access issues
  }
  return null;
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<LanguageCode>(() => readSavedLanguage() || 'en');
  const [detectedGeo, setDetectedGeo] = useState<DetectedGeo | null>(() =>
    readSavedLanguage() ? { region: null, city: null, country: 'India', source: 'manual' } : null,
  );

  // Auto-detect regional Indian language from visitor IP on first visit (when no manual override is saved)
  useEffect(() => {
    if (readSavedLanguage()) return;
    let cancelled = false;

    fetch('/api/locale/detect')
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            language?: LanguageCode;
            region?: string | null;
            city?: string | null;
            country?: string | null;
            source?: 'ip' | 'accept-language' | 'default';
          } | null,
        ) => {
          if (cancelled || !data) return;
          if (data.language && data.language in DICTIONARIES) {
            setLangState(data.language);
          }
          setDetectedGeo({
            region: data.region || null,
            city: data.city || null,
            country: data.country || null,
            source: data.source || 'default',
          });
        },
      )
      .catch(() => {
        // Keep English fallback quietly on network errors
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Keep <html lang> and <html dir> synchronized (supports RTL Urdu)
  useEffect(() => {
    const meta = LANGUAGE_MAP[lang] || LANGUAGE_MAP.en;
    document.documentElement.lang = lang;
    document.documentElement.dir = meta.dir;
  }, [lang]);

  const setLanguage = useCallback((code: LanguageCode) => {
    setLangState(code);
    setDetectedGeo((prev) => ({
      region: prev?.region || null,
      city: prev?.city || null,
      country: prev?.country || 'India',
      source: 'manual',
    }));
    try {
      localStorage.setItem(LANG_STORAGE_KEY, code);
    } catch {
      // ignore
    }
  }, []);

  const t = DICTIONARIES[lang] || EN;
  const meta = LANGUAGE_MAP[lang] || LANGUAGE_MAP.en;

  const localizeProduct = useCallback(
    (product: Product) => {
      const override = t.products[product.id];
      const catName =
        product.categorySlug === 'stationery'
          ? t.categories.stationery
          : product.categorySlug === 'jewellery'
            ? t.categories.jewellery
            : product.categoryName;
      const badgeText = product.badgeText ? t.badges[product.badgeText] || product.badgeText : null;
      return {
        name: override?.name || product.name,
        subtitle: override?.subtitle || product.subtitle,
        categoryName: catName,
        badgeText,
      };
    },
    [t],
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      meta,
      t,
      detectedGeo,
      languages: INDIAN_LANGUAGES,
      setLanguage,
      localizeProduct,
    }),
    [lang, meta, t, detectedGeo, setLanguage, localizeProduct],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within I18nProvider');
  return ctx;
}

import net from 'node:net';
import type { Request } from 'express';

export type SupportedLang =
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

export interface LocaleDetectionResult {
  language: SupportedLang;
  region: string | null;
  city: string | null;
  country: string | null;
  source: 'ip' | 'accept-language' | 'default';
}

const REGION_TO_LANG: Record<string, SupportedLang> = {
  // Malayalam
  kerala: 'ml',
  kl: 'ml',
  lakshadweep: 'ml',
  ld: 'ml',

  // Tamil
  'tamil nadu': 'ta',
  tn: 'ta',
  puducherry: 'ta',
  pondicherry: 'ta',
  py: 'ta',

  // Telugu
  telangana: 'te',
  ts: 'te',
  tg: 'te',
  'andhra pradesh': 'te',
  ap: 'te',

  // Kannada
  karnataka: 'kn',
  ka: 'kn',

  // Marathi
  maharashtra: 'mr',
  mh: 'mr',
  goa: 'mr',
  ga: 'mr',

  // Gujarati
  gujarat: 'gu',
  gj: 'gu',
  'dadra and nagar haveli and daman and diu': 'gu',
  'daman and diu': 'gu',
  dn: 'gu',
  dd: 'gu',

  // Bengali
  'west bengal': 'bn',
  wb: 'bn',
  tripura: 'bn',
  tr: 'bn',

  // Punjabi
  punjab: 'pa',
  pb: 'pa',
  chandigarh: 'pa',
  ch: 'pa',

  // Odia
  odisha: 'or',
  orissa: 'or',
  or: 'or',
  od: 'or',

  // Assamese
  assam: 'as',
  as: 'as',

  // Urdu
  'jammu and kashmir': 'ur',
  jk: 'ur',

  // Hindi belt
  delhi: 'hi',
  'national capital territory of delhi': 'hi',
  dl: 'hi',
  'uttar pradesh': 'hi',
  up: 'hi',
  bihar: 'hi',
  br: 'hi',
  'madhya pradesh': 'hi',
  mp: 'hi',
  rajasthan: 'hi',
  rj: 'hi',
  haryana: 'hi',
  hr: 'hi',
  uttarakhand: 'hi',
  uk: 'hi',
  ut: 'hi',
  'himachal pradesh': 'hi',
  hp: 'hi',
  jharkhand: 'hi',
  jh: 'hi',
  chhattisgarh: 'hi',
  ct: 'hi',
  cg: 'hi',
};

const SUPPORTED_SET = new Set<string>([
  'en',
  'hi',
  'ml',
  'ta',
  'te',
  'kn',
  'bn',
  'mr',
  'gu',
  'pa',
  'or',
  'as',
  'ur',
]);

const ipCache = new Map<string, { expiresAt: number; result: LocaleDetectionResult }>();
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

function normalizeIp(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('::ffff:')) {
    return trimmed.slice('::ffff:'.length);
  }
  return trimmed;
}

function isPrivateOrLocalIp(ip: string): boolean {
  if (!ip) return true;
  if (ip === '::1' || ip === 'localhost' || ip.startsWith('127.')) return true;
  if (ip.startsWith('10.') || ip.startsWith('192.168.') || ip.startsWith('169.254.')) return true;
  const parts = ip.split('.');
  if (parts.length === 4 && parts[0] === '172') {
    const second = Number(parts[1]);
    if (second >= 16 && second <= 31) return true;
  }
  if (ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80:')) return true;
  return false;
}

export function extractClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    const first = normalizeIp(forwarded.split(',')[0] || '');
    if (net.isIP(first) !== 0) return first;
  }
  const socketIp = normalizeIp(req.socket.remoteAddress || '');
  return net.isIP(socketIp) !== 0 ? socketIp : '';
}

function mapRegionToLang(region: string | null, regionCode: string | null): SupportedLang {
  if (region) {
    const exact = REGION_TO_LANG[region.trim().toLowerCase()];
    if (exact) return exact;
  }
  if (regionCode) {
    const byCode = REGION_TO_LANG[regionCode.trim().toLowerCase()];
    if (byCode) return byCode;
  }
  return 'en';
}

function parseAcceptLanguage(header: string | undefined): SupportedLang | null {
  if (!header) return null;
  const candidates = header.split(',').map((part) => part.split(';')[0]?.trim().toLowerCase() || '');
  for (const cand of candidates) {
    const base = cand.split('-')[0] || '';
    if (base && SUPPORTED_SET.has(base)) {
      return base as SupportedLang;
    }
  }
  return null;
}

export async function detectLocaleForRequest(req: Request): Promise<LocaleDetectionResult> {
  const ip = extractClientIp(req);

  if (ip && !isPrivateOrLocalIp(ip)) {
    const cached = ipCache.get(ip);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.result;
    }

    try {
      // Fixed hardcoded HTTPS geolocation host with strict IP validation
      const url = `https://ipapi.co/${encodeURIComponent(ip)}/json/`;
      const res = await fetch(url, {
        signal: AbortSignal.timeout(2500),
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const data = (await res.json()) as {
          country_code?: string;
          country_name?: string;
          region?: string;
          region_code?: string;
          city?: string;
          error?: boolean;
        };
        if (!data.error) {
          const isIndia = (data.country_code || '').toUpperCase() === 'IN';
          const language = isIndia ? mapRegionToLang(data.region || null, data.region_code || null) : 'en';
          const result: LocaleDetectionResult = {
            language,
            region: data.region || null,
            city: data.city || null,
            country: data.country_name || null,
            source: 'ip',
          };
          if (ipCache.size > 500) {
            ipCache.clear();
          }
          ipCache.set(ip, { expiresAt: Date.now() + CACHE_TTL_MS, result });
          return result;
        }
      }
    } catch {
      // Timeout or network issue — gracefully fall back to Accept-Language / English
    }
  }

  const fromHeader = parseAcceptLanguage(
    typeof req.headers['accept-language'] === 'string' ? req.headers['accept-language'] : undefined,
  );
  if (fromHeader) {
    return {
      language: fromHeader,
      region: null,
      city: null,
      country: null,
      source: 'accept-language',
    };
  }

  return {
    language: 'en',
    region: null,
    city: null,
    country: 'India',
    source: 'default',
  };
}

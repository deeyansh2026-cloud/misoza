import type { LanguageCode, LanguageMeta } from './types.ts';

export const INDIAN_LANGUAGES: LanguageMeta[] = [
  { code: 'en', nativeName: 'English', englishName: 'English', regionLabel: 'Pan-India', dir: 'ltr' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', regionLabel: 'North & Central India', dir: 'ltr' },
  { code: 'ml', nativeName: 'മലയാളം', englishName: 'Malayalam', regionLabel: 'Kerala', dir: 'ltr' },
  { code: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil', regionLabel: 'Tamil Nadu', dir: 'ltr' },
  { code: 'te', nativeName: 'తెలుగు', englishName: 'Telugu', regionLabel: 'Telangana & AP', dir: 'ltr' },
  { code: 'kn', nativeName: 'ಕನ್ನಡ', englishName: 'Kannada', regionLabel: 'Karnataka', dir: 'ltr' },
  { code: 'bn', nativeName: 'বাংলা', englishName: 'Bengali', regionLabel: 'West Bengal', dir: 'ltr' },
  { code: 'mr', nativeName: 'मराठी', englishName: 'Marathi', regionLabel: 'Maharashtra & Goa', dir: 'ltr' },
  { code: 'gu', nativeName: 'ગુજરાતી', englishName: 'Gujarati', regionLabel: 'Gujarat', dir: 'ltr' },
  { code: 'pa', nativeName: 'ਪੰਜਾਬੀ', englishName: 'Punjabi', regionLabel: 'Punjab', dir: 'ltr' },
  { code: 'or', nativeName: 'ଓଡ଼ିଆ', englishName: 'Odia', regionLabel: 'Odisha', dir: 'ltr' },
  { code: 'as', nativeName: 'অসমীয়া', englishName: 'Assamese', regionLabel: 'Assam', dir: 'ltr' },
  { code: 'ur', nativeName: 'اردو', englishName: 'Urdu', regionLabel: 'Jammu & Kashmir', dir: 'rtl' },
];

export const LANGUAGE_MAP: Record<LanguageCode, LanguageMeta> = INDIAN_LANGUAGES.reduce(
  (acc, item) => {
    acc[item.code] = item;
    return acc;
  },
  {} as Record<LanguageCode, LanguageMeta>,
);

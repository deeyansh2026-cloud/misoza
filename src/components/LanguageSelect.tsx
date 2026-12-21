import { Globe } from 'lucide-react';
import { useI18n } from '../lib/i18n/index.tsx';
import type { LanguageCode } from '../lib/i18n/types.ts';

interface LanguageSelectProps {
  compact?: boolean;
}

export function LanguageSelect({ compact = false }: LanguageSelectProps) {
  const { lang, languages, setLanguage, detectedGeo } = useI18n();

  return (
    <div className="inline-flex items-center gap-2">
      <Globe className="w-3.5 h-3.5 text-ink-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <label htmlFor={compact ? 'lang-select-compact' : 'lang-select-footer'} className="sr-only">
        Select regional language
      </label>
      <select
        id={compact ? 'lang-select-compact' : 'lang-select-footer'}
        value={lang}
        onChange={(e) => setLanguage(e.target.value as LanguageCode)}
        className="h-8 pl-2 pr-7 text-xs font-medium text-ink bg-surface border border-hairline rounded-md hover:border-ink-faint cursor-pointer"
      >
        {languages.map((item) => (
          <option key={item.code} value={item.code}>
            {item.nativeName} · {item.englishName} ({item.regionLabel})
          </option>
        ))}
      </select>
      {!compact && detectedGeo?.source === 'ip' && detectedGeo.region && (
        <span className="text-[11px] text-ink-muted whitespace-nowrap">
          Detected: {detectedGeo.region}
        </span>
      )}
    </div>
  );
}

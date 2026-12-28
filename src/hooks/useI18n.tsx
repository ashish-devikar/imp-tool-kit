import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  LANGUAGE_MAP,
  SUPPORTED_LANGUAGES,
  TRANSLATIONS,
  type LanguageCode,
  type LanguageMeta,
  type TranslationKey,
} from '@/lib/i18n/translations';

const STORAGE_KEY = 'imptoolkit:lang';

interface I18nContextValue {
  lang: LanguageCode;
  meta: LanguageMeta;
  isRtl: boolean;
  setLang: (code: LanguageCode) => void;
  t: (key: TranslationKey) => string;
  languages: LanguageMeta[];
}

const I18nContext = createContext<I18nContextValue | null>(null);

function detectInitialLang(): LanguageCode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as LanguageCode | null;
    if (saved && saved in LANGUAGE_MAP) return saved;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<LanguageCode>(detectInitialLang);

  const setLang = useCallback((code: LanguageCode) => {
    if (!(code in LANGUAGE_MAP)) return;
    setLangState(code);
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {
      // ignore storage errors
    }
  }, []);

  const meta = LANGUAGE_MAP[lang];
  const isRtl = meta.dir === 'rtl';

  useEffect(() => {
    document.documentElement.lang = meta.code;
    document.documentElement.dir = meta.dir;
  }, [meta]);

  const t = useCallback(
    (key: TranslationKey) => TRANSLATIONS[lang][key] ?? TRANSLATIONS.en[key] ?? key,
    [lang]
  );

  const value = useMemo<I18nContextValue>(
    () => ({ lang, meta, isRtl, setLang, t, languages: SUPPORTED_LANGUAGES }),
    [lang, meta, isRtl, setLang, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}

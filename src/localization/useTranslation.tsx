import React, { createContext, useContext, useMemo, useState } from 'react';
import type { AppLanguage } from '@/domain/models/types';
import { TRANSLATIONS, type TranslationDictionary } from './translations';

interface LocalizationContextValue {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: TranslationDictionary;
}

const LocalizationContext = createContext<LocalizationContextValue | null>(null);

const LANG_STORAGE_KEY = 'tunga2_language';

export const LocalizationProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [language, setLanguageState] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'kn' || saved === 'en' || saved === 'hi') return saved;
    } catch {
      // ignore storage access issues
    }
    return 'kn'; // Kannada Default/Primary per specification
  });

  const setLanguage = (lang: AppLanguage) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
      document.documentElement.lang = lang;
    } catch {
      // ignore
    }
  };

  const value = useMemo<LocalizationContextValue>(
    () => ({
      language,
      setLanguage,
      t: TRANSLATIONS[language],
    }),
    [language],
  );

  return (
    <LocalizationContext.Provider value={value}>
      {children}
    </LocalizationContext.Provider>
  );
};

export function useTranslation(): LocalizationContextValue {
  const ctx = useContext(LocalizationContext);
  if (!ctx) {
    return {
      language: 'kn',
      setLanguage: () => {},
      t: TRANSLATIONS.kn,
    };
  }
  return ctx;
}

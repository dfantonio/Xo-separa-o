import i18next from 'i18next';
import { initReactI18next, useTranslation as useI18nextTranslation } from 'react-i18next';
import en from '../catalogs/en.json';
import ptBR from '../catalogs/pt-BR.json';

export const supportedLocales = ['en', 'pt-BR'] as const;
export type Locale = (typeof supportedLocales)[number];

const STORAGE_KEY = 'duotidy.locale';

function isLocale(value: string | null | undefined): value is Locale {
  return value === 'en' || value === 'pt-BR';
}

export function getStoredLocale(): Locale | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return isLocale(stored) ? stored : null;
  } catch {
    return null;
  }
}

export function detectLocale(): Locale {
  const stored = getStoredLocale();
  if (stored) return stored;
  if (typeof navigator !== 'undefined' && navigator.language.startsWith('pt')) {
    return 'pt-BR';
  }
  return 'en';
}

function applyDocumentLang(locale: Locale) {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale;
  }
}

export function initI18n(locale: Locale = detectLocale()) {
  if (!i18next.isInitialized) {
    void i18next.use(initReactI18next).init({
      lng: locale,
      fallbackLng: 'en',
      resources: {
        en: { translation: en },
        'pt-BR': { translation: ptBR },
      },
      interpolation: { escapeValue: false },
    });
  }
  applyDocumentLang(locale);
  return i18next;
}

export function getLocale(): Locale {
  const current = i18next.language;
  return isLocale(current) ? current : 'en';
}

export async function changeLocale(locale: Locale) {
  await i18next.changeLanguage(locale);
  applyDocumentLang(locale);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      // storage unavailable (private mode) — language still applies for the session
    }
  }
}

export function useTranslation() {
  const { t } = useI18nextTranslation();
  return t;
}

export { flattenCatalog, validateCatalogs } from './validate';
export type { Catalog } from './validate';

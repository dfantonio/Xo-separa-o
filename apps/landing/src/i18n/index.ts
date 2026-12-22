import en from './en.json';
import ptBR from './pt-BR.json';

export const locales = ['en', 'pt-BR'] as const;
export type Locale = (typeof locales)[number];

export type PageKey =
  | 'home'
  | 'howItWorks'
  | 'features'
  | 'faq'
  | 'plans'
  | 'privacy'
  | 'terms'
  | 'guides'
  | 'guideSchedule'
  | 'guideFair';

export const pagePaths: Record<PageKey, string> = {
  home: '',
  howItWorks: 'how-it-works',
  features: 'features',
  faq: 'faq',
  plans: 'plans',
  privacy: 'privacy',
  terms: 'terms',
  guides: 'guides',
  guideSchedule: 'guides/weekly-chore-schedule',
  guideFair: 'guides/fair-division',
};

const catalogs = { en, 'pt-BR': ptBR } as const;

export function localePath(locale: Locale, page: PageKey): string {
  const slug = pagePaths[page];
  const prefix = locale === 'pt-BR' ? '/pt' : '';
  if (!slug) return prefix ? `${prefix}/` : '/';
  return `${prefix}/${slug}/`;
}

export function lookup(locale: Locale, key: string): string {
  const parts = key.split('.');
  let current: unknown = catalogs[locale];
  for (const part of parts) {
    if (typeof current !== 'object' || current === null || !(part in current)) {
      throw new Error(`Missing landing i18n key "${key}" for locale "${locale}"`);
    }
    current = (current as Record<string, unknown>)[part];
  }
  if (typeof current !== 'string') {
    throw new Error(`Landing i18n key "${key}" is not a string`);
  }
  return current;
}

export function translator(locale: Locale) {
  return (key: string) => lookup(locale, key);
}

export function alternateLocale(locale: Locale): Locale {
  return locale === 'en' ? 'pt-BR' : 'en';
}

import { describe, expect, it } from 'vitest';
import { flattenCatalog, validateCatalogs } from '@duotidy/i18n';
import en from './en.json';
import ptBR from './pt-BR.json';
import { localePath, lookup, pagePaths } from './index';
import type { Catalog } from '@duotidy/i18n';

describe('landing i18n', () => {
  it('passes parity, empty and placeholder validation', () => {
    expect(validateCatalogs({ en, 'pt-BR': ptBR }, ['en', 'pt-BR'])).toEqual([]);
  });

  it('has metadata and title for every page in both locales', () => {
    const keys = flattenCatalog(en);
    for (const page of Object.keys(pagePaths)) {
      expect(keys.has(`meta.${page}.title`)).toBe(true);
      expect(keys.has(`meta.${page}.description`)).toBe(true);
      expect(lookup('en', `meta.${page}.title`)).not.toBe('');
      expect(lookup('pt-BR', `meta.${page}.description`)).not.toBe('');
    }
  });

  it('resolves locale paths with trailing slash', () => {
    expect(localePath('en', 'home')).toBe('/');
    expect(localePath('pt-BR', 'home')).toBe('/pt/');
    expect(localePath('en', 'faq')).toBe('/faq/');
    expect(localePath('pt-BR', 'guideFair')).toBe('/pt/guides/fair-division/');
  });

  it('keeps both catalogs structurally identical', () => {
    const enKeys = [...flattenCatalog(en as Catalog).keys()].sort();
    const ptKeys = [...flattenCatalog(ptBR as Catalog).keys()].sort();
    expect(enKeys).toEqual(ptKeys);
  });
});

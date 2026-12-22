import { describe, expect, it } from 'vitest';
import en from '../catalogs/en.json';
import ptBR from '../catalogs/pt-BR.json';
import { flattenCatalog, validateCatalogs } from './validate';
import type { Catalog } from './validate';

describe('i18n catalogs', () => {
  it('has the same top-level keys in both locales', () => {
    expect(Object.keys(en)).toEqual(Object.keys(ptBR));
  });

  it('passes parity, empty-value and placeholder validation', () => {
    expect(validateCatalogs({ en, 'pt-BR': ptBR }, ['en', 'pt-BR'])).toEqual([]);
  });

  it('reports a missing key', () => {
    const errors = validateCatalogs(
      { en: { ok: 'Ok' }, 'pt-BR': {} },
      ['en', 'pt-BR'],
    );
    expect(errors).toContain('pt-BR: missing key "ok"');
  });

  it('reports an empty value', () => {
    const errors = validateCatalogs(
      { en: { ok: 'Ok' }, 'pt-BR': { ok: '   ' } },
      ['en', 'pt-BR'],
    );
    expect(errors).toContain('pt-BR: empty value for "ok"');
  });

  it('reports a placeholder mismatch', () => {
    const errors = validateCatalogs(
      { en: { hello: 'Hello {{name}}' }, 'pt-BR': { hello: 'Ola {{nome}}' } },
      ['en', 'pt-BR'],
    );
    expect(errors).toContain('pt-BR: placeholder mismatch for "hello"');
  });

  it('flattens nested catalogs', () => {
    const catalog: Catalog = { a: 'one', nested: { b: 'two' } };
    expect([...flattenCatalog(catalog).entries()]).toEqual([
      ['a', 'one'],
      ['nested.b', 'two'],
    ]);
  });
});

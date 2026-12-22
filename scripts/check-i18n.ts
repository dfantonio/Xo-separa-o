import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { flattenCatalog, validateCatalogs } from '../packages/i18n/src/validate';
import type { Catalog } from '../packages/i18n/src/validate';

const root = process.cwd();
const locales = ['en', 'pt-BR'] as const;
const catalogs = Object.fromEntries(
  locales.map((locale) => [
    locale,
    JSON.parse(readFileSync(resolve(root, `packages/i18n/catalogs/${locale}.json`), 'utf8')) as Catalog,
  ]),
);

const landingCatalogs = Object.fromEntries(
  locales.map((locale) => [
    locale,
    JSON.parse(readFileSync(resolve(root, `apps/landing/src/i18n/${locale}.json`), 'utf8')) as Catalog,
  ]),
);

const errors = [
  ...validateCatalogs(catalogs, locales).map((error) => `[app] ${error}`),
  ...validateCatalogs(landingCatalogs, locales).map((error) => `[landing] ${error}`),
];
if (errors.length > 0) {
  console.error(errors.join('\n'));
  process.exit(1);
}

const appKeys = flattenCatalog(catalogs.en).size;
const landingKeys = flattenCatalog(landingCatalogs.en).size;
console.log(`i18n OK: app ${appKeys} keys, landing ${landingKeys} keys in ${locales.join(', ')}`);

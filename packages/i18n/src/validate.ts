export interface Catalog {
  [key: string]: string | Catalog;
}

export function flattenCatalog(catalog: Catalog, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(catalog)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') {
      out.set(fullKey, value);
    } else {
      for (const [childKey, childValue] of flattenCatalog(value, fullKey)) {
        out.set(childKey, childValue);
      }
    }
  }
  return out;
}

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? '').sort();
}

export function validateCatalogs(
  catalogs: Record<string, Catalog>,
  locales: readonly string[],
): string[] {
  const errors: string[] = [];
  const flat = Object.fromEntries(
    locales.map((locale) => [locale, flattenCatalog(catalogs[locale] ?? {})]),
  ) as Record<string, Map<string, string>>;

  const allKeys = new Set<string>();
  for (const map of Object.values(flat)) {
    for (const key of map.keys()) allKeys.add(key);
  }

  const referenceLocale = locales[0] ?? 'en';
  for (const key of allKeys) {
    for (const locale of locales) {
      const value = flat[locale]?.get(key);
      if (value === undefined) {
        errors.push(`${locale}: missing key "${key}"`);
        continue;
      }
      if (value.trim() === '') {
        errors.push(`${locale}: empty value for "${key}"`);
        continue;
      }
      const reference = flat[referenceLocale]?.get(key) ?? '';
      if (placeholders(value).join(',') !== placeholders(reference).join(',')) {
        errors.push(`${locale}: placeholder mismatch for "${key}"`);
      }
    }
  }
  return errors;
}

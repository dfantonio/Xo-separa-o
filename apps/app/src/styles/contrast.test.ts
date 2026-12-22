import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

function luminance(hex: string): number {
  const value = hex.replace('#', '');
  const channels = [0, 2, 4].map((offset) => {
    const channel = parseInt(value.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const [r, g, b] = channels;
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

function contrast(a: string, b: string): number {
  const light = Math.max(luminance(a), luminance(b));
  const dark = Math.min(luminance(a), luminance(b));
  return (light + 0.05) / (dark + 0.05);
}

const css = readFileSync(resolve(import.meta.dirname, '../styles/tokens.css'), 'utf8');
const tokens = Object.fromEntries(
  [...css.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})/g)].map((match) => [
    match[1],
    match[2],
  ]),
) as Record<string, string>;

const fgTokens = [
  'brand',
  'brand-strong',
  'partner',
  'partner-strong',
  'shared',
  'shared-strong',
  'success',
  'danger',
  'warning',
  'text',
  'muted',
  'subtle',
];

describe('design tokens contrast', () => {
  it('every text/foreground token meets AA on white', () => {
    for (const token of fgTokens) {
      const hex = tokens[token];
      expect(hex, `missing token ${token}`).toBeDefined();
      expect(contrast(hex ?? '#000000', '#ffffff'), token).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('muted and subtle text meet AA on surface', () => {
    for (const token of ['muted', 'subtle']) {
      const hex = tokens[token];
      expect(hex, `missing token ${token}`).toBeDefined();
      expect(contrast(hex ?? '#000000', tokens.surface ?? '#ffffff'), token).toBeGreaterThanOrEqual(
        4.5,
      );
    }
  });
});

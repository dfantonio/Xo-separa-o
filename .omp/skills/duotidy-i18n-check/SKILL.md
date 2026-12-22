---
name: duotidy-i18n-check
description: Multi-language validation for DuoTidy (en + pt-BR) — adding a copy string, fixing untranslated keys, and running the CI parity gate. Use when touching UI text, metadata, emails, aria-labels, tooltips or any user-facing string.
---

# DuoTidy i18n check

Supported locales: `en` and `pt-BR`. Nothing else at MVP.

## The rule
Every user-facing string lives in a catalog key. Applies to: UI labels, buttons, placeholders, errors, tooltips, aria-labels, metadata, titles/descriptions/canonical, emails/templates, empty/loading states.

## Adding a string
1. Add key to `packages/i18n` `en` catalog.
2. Add the same key to `pt-BR`.
3. Use via `t('...')` / typed key helper — never a literal in JSX.
4. Run `pnpm i18n:check`.

## CI gate (`check-i18n.ts`)
Must fail when any locale has:
- missing key present in the other locale,
- empty/whitespace-only value,
- placeholder mismatch (`{name}`, `{count}` sets differ),
- key parity mismatch in number of entries.

Also enable a lint rule that rejects hardcoded text in JSX (`react/jsx-no-literals` style, scoped to translatable components / allowlist for symbols/digits).

## Runtime
- Detect from browser; persist chosen locale; update `<html lang>`.
- Dates/numbers via `Intl`; plural via i18next plurals.
- Week/month math uses group timezone, not device timezone.

## Do not
- Do not add a locale without extending the gate.
- Do not bypass with literals "just for now" — the gate treats it as a defect.

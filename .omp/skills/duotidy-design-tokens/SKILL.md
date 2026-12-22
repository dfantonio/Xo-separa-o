---
name: duotidy-design-tokens
description: DuoTidy visual identity — accessible color tokens, typography, contrast, and icon/favicon rules. Use when styling any screen, landing section, button, badge, member color, or PWA icon.
---

# DuoTidy design tokens

## Tokens (AA-validated on white)

| Token | Hex | Contrast | Use |
|---|---|---|---|
| `--brand` | `#BE123C` | 6.29:1 | primary actions, white text |
| `--brand-strong` | `#9F1239` | 8.02:1 | hover/focus, emphasis |
| `--partner` | `#1D4ED8` | 6.70:1 | member B, links |
| `--partner-strong` | `#1E3A8A` | 10.36:1 | hover/focus |
| `--shared` | `#6D28D9` | 7.10:1 | "both" tasks |
| `--shared-strong` | `#5B21B6` | 8.98:1 | hover/focus |
| `--success` | `#15803D` | 5.02:1 | success |
| `--danger` | `#B91C1C` | 6.47:1 | error/delete |
| `--warning` | `#B45309` | 5.02:1 | warning |
| `--text` | `#222222` | 15.91:1 | body text |
| `--muted` | `#4B5563` | 7.56:1 | labels, secondary |
| `--subtle` | `#6B7280` | 4.83:1 | hint/placeholder (floor) |

## Rules
- `#E94560`, `#3A86FF`, `#888888`, `#27AE60` fail AA for normal text — use only as decorative/large icon fills, never small text.
- Color is never the only status signal; pair with icon/text (color blindness).
- Keep "me = rosa, partner = azul, both = roxo" semantics.
- No hardcoded hex in components: reference tokens.
- Focus visible, touch targets >= 44 px, responsive at 320/375/768/1280, no horizontal overflow.
- Icon must read at 48x48, favicon, maskable icon, and clear light/dark backgrounds.
- Validate with axe/Lighthouse and a contrast check in CI.

## Brand
- Name: DuoTidy. Taglines: EN "Home, together." PT-BR "A casa em dia, a dois."
- Reference: `PLAN.md` §4.2, `BRAND_LOGO.md` (legacy palette context).

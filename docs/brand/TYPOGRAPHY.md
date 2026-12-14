# Nodbusiness — Typography and Radius Tokens

> Last reviewed: 2026-12-05
> **Status:** Current. Source of truth: `frontend-next/app/globals.css`. When this page and
> BRAND_BOOK.md or BRAND_GUIDELINES.md disagree, the code and this page win.

The two brand documents described different font stacks (Inter + Fira Code in BRAND_BOOK,
Plus Jakarta Sans + JetBrains Mono in BRAND_GUIDELINES) and different radius scales.
Neither matches what the app ships. This page records what the code uses.

## Fonts

| Token / class | Value in `globals.css` | Used for |
|---|---|---|
| `--font-body` | `Inter, ui-sans-serif, system-ui, -apple-system, sans-serif` | All body and UI text |
| `--font-display` (`.font-display`) | `Georgia, 'Times New Roman', serif` | Display headings that opt in with `.font-display` |
| Mono | Tailwind's default `font-mono` stack (no custom token) | Code, IDs |

No web font is loaded for Plus Jakarta Sans, Fira Code or JetBrains Mono.

## Border radius

`--radius` is `0.875rem` (14px). The Tailwind radius tokens derive from it:

| Token | Formula | Value |
|---|---|---|
| `--radius-lg` (`rounded-lg`) | `var(--radius)` | 14px |
| `--radius-md` (`rounded-md`) | `calc(var(--radius) - 2px)` | 12px |
| `--radius-sm` (`rounded-sm`) | `calc(var(--radius) - 4px)` | 10px |
| `rounded-full` | `9999px` | Pills, avatars |

## Changing a token

Change `globals.css` first, then update this table in the same pull request. Colour tokens
are documented in [COLOR_SYSTEM.md](COLOR_SYSTEM.md).

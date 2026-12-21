# Amharic Translation — Audit

> **Historical planning note (August 2026). Do not build from it.** Part of this already exists, part was dropped.
> The code says what exists; the [roadmap](../../../product/ROADMAP.md) and [decisions](../../../../project-brain/DECISIONS.md) say what comes next.
> Ideas from these plans that are still open: [OPEN_IDEAS.md](../../../strategy/OPEN_IDEAS.md).
>
> Last reviewed: 2026-12-21 (this banner only; the text below was not re-checked)


> **Corrected 2026-12-05:** translations live in single flat files
> `frontend-next/locales/{en,am,fr,sw}.json`, not per-namespace folders. `am.json` covers
> about 610 of 2,377 English keys with approved Amharic (≈26%, counted 2026-12-05); drafts for the rest are in `language/amharic.xlsx`. The folder trees below are the
> August 2026 plan, not the repository layout.

## Current State

- i18next installed and configured ✅
- `frontend-next/locales/` directory exists ✅
- English translations: `locales/en/` ✅
- Amharic translations: unknown — likely empty or partial

## Translation Scope

Every user-facing string in the app needs an Amharic equivalent.
This is NOT just navigation labels — it's every button, error message, tooltip, placeholder, and empty state.

## High-Priority Strings (Phase 1)

These are the strings users see most often:

### Navigation
- Feed → ፊድ
- Marketplace → ገበያ
- Tasks → ተግባሮች
- Messages → መልዕክቶች
- Notifications → ማሳወቂያዎች
- Profile → መገለጫ
- Search → ፈልግ
- Nearby → አካባቢ

### Common Actions
- Post → ፍጠር
- Like → ወደድ
- Comment → አስተያየት
- Share → አጋራ
- Save → አስቀምጥ
- Follow → ተከተል
- Unfollow → አቁም
- Message → መልዕክት
- Buy Now → አሁን ግዛ
- Add to Cart → ወደ ቅርጫት ጨምር

### Common States
- Loading... → በመጫን ላይ...
- No results found → ምንም ውጤት አልተገኘም
- Something went wrong → ችግር ተፈጥሯል
- Try again → እንደገና ሞክር

## Translation File Structure
```text
frontend-next/locales/
  en/
    common.json      ← buttons, labels, states
    feed.json        ← feed-specific strings
    marketplace.json ← marketplace strings
    auth.json        ← login/register strings
    ...
  am/
    common.json      ← Amharic equivalents
    feed.json
    marketplace.json
    auth.json
    ...
```

## Issues to Investigate
- [ ] Are translation files organized by feature or all in one file?
- [ ] Is the language detection working (browser → user preference → default)?
- [ ] Are there any hardcoded English strings in components (not using `t()`)?
- [ ] Is there a language preference saved to user profile?

# lib/ai.ts - Multi-Provider AI Client

## 1. What is this?

**Shared frontend library.** Text generation via OpenAI / Gemini / Anthropic selected by AI_PROVIDER with per-provider key checks.

## 2. Why does it exist?

Text generation via OpenAI / Gemini / Anthropic selected by AI_PROVIDER with per-provider key checks. Powers product-description generation and AI chat behind flags ai_description_gen / ai_chat. Missing keys degrade to clean 503-style errors.

## 3. What does it do?

Text generation via OpenAI / Gemini / Anthropic selected by AI_PROVIDER with per-provider key checks. Powers product-description generation and AI chat behind flags ai_description_gen / ai_chat. Missing keys degrade to clean 503-style errors.

**Backup provider** (`AI_FALLBACK_PROVIDER`): when the main provider is busy,
overloaded, unreachable or too slow (HTTP 408, 429, 5xx, 529, no connection),
the backup answers and the switch is reported to Sentry. Since 22 Dec 2026 this
also covers a used-up spend limit (Anthropic 429 `enforced_spend_limit_reached`)
and used-up prepaid credit (402 `billing_error`). A bad or missing key or a bad
request never hands over, so a broken setup is not hidden. Production plan
(DECISIONS 2026-12-22, "AI assistant provider"): `AI_PROVIDER=anthropic`
(Claude Haiku 5.5) with `AI_FALLBACK_PROVIDER=gemini`.

## 4. What does it touch?

Inline references only — nothing external.

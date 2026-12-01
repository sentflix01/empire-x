# Put the AI assistant behind a gateway with spend caps and streaming

| Field | Value |
|---|---|
| ID | REC-05-IMPROVEMENT-3 |
| Type | improvement |
| Priority | P1 — within 90 days of launch |
| Relates to | [05 Backend platform](../../../real/05-backend-platform/README.md) |
| Evidence | [backend/lib/ai.ts](../../../../backend/lib/ai.ts); [Research note 05 AI providers](../../../../note/2026-12-01-production-infrastructure-research/05-africa-global-performance-payments.md); [Research note 00 Other picks](../../../../note/2026-12-01-production-infrastructure-research/00-canonical-decisions.md) |
| Status | Proposed |

## Summary

The backend calls OpenAI, Gemini or Anthropic directly with per-user hourly limits. No AI provider has an African region.

## Why it matters

At launch scale the assistant can become the costliest feature overnight, and a provider outage takes it down. Residency may also require in-region models.

## Recommended action

1. Route calls through an AI gateway (Vercel AI Gateway or self-hosted LiteLLM) with failover, caching and a hard monthly budget.
2. Use AWS Bedrock in the primary region where residency matters.
3. Stream responses; keep a feature flag to switch the assistant off under load (see 18).

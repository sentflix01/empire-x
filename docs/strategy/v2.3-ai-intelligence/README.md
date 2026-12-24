# v2.3 — AI & Intelligence

> **Historical planning note (August 2026). Do not build from it.** Part of this already exists, part was dropped.
> The code says what exists; the [roadmap](../../product/ROADMAP.md) and [decisions](../../../project-brain/DECISIONS.md) say what comes next.
> Ideas from these plans that are still open: [OPEN_IDEAS.md](../../strategy/OPEN_IDEAS.md).
>
> Last reviewed: 2026-12-21 (this banner only; the text below was not re-checked)


> **Theme:** Smart Features
> **Goal:** AI makes every part of Nodbusiness smarter — helping sellers write better listings, surfacing the most relevant content in the feed, and giving users a genuinely useful assistant.

---

## Scope

| Section | File |
|---------|------|
| AI assistant | audit.md (not written) · tasks.md (not written) |
| AI product descriptions | audit.md (not written) · tasks.md (not written) |
| Feed relevance ranking | audit.md (not written) · tasks.md (not written) |
| Smart search | audit.md (not written) · tasks.md (not written) |
| Content moderation AI | audit.md (not written) · tasks.md (not written) |
| Business insights AI | audit.md (not written) · tasks.md (not written) |

---

## Success Criteria

**AI Assistant**
- [ ] Floating chat button on all app pages
- [ ] Answers questions about the app, features, how-tos instantly (offline rules engine)
- [ ] Falls back to OpenAI/Gemini/Claude for complex questions
- [ ] Remembers conversation context within a session
- [ ] Responds in the user's language (Amharic or English detected automatically)
- [ ] Suggested prompts shown when chat is empty

**AI Product Descriptions**
- [ ] "Generate with AI" button on product creation form
- [ ] Uses product title + category to generate compelling description
- [ ] User can regenerate or edit the result
- [ ] Response in < 3 seconds

**Feed Ranking (Feature-Flagged)**
- [ ] Personalized feed based on: follows, likes, engagement history, location
- [ ] Relevance score calculation is deterministic and logged
- [ ] A/B testable via feature flag percentage rollout
- [ ] Chronological feed always available as fallback toggle

**Smart Search**
- [ ] Typo tolerance (fuzzy matching)
- [ ] Semantic understanding ("cheap phones" → electronics category)
- [ ] Auto-complete based on popular searches

**Business Insights**
- [ ] "AI Insights" card on seller analytics: "Your top performing product is X"
- [ ] Suggestions: "Consider lowering this price — similar items sell faster at Y ETB"

---

## Dependencies

- Backend: `backend/lib/ai.ts` abstraction layer (exists, supports OpenAI/Gemini/Anthropic)
- Backend: feed ranking endpoint (feature-flagged, needs implementation)
- Frontend: AI chat component (exists), needs session memory

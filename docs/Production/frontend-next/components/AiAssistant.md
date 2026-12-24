# frontend-next/components/AiAssistant

<!-- AUTO-STUB  2026-08-23 — curate narrative below -->

## 1. What is this?

**React component.** Newly added module — narrative pending curation.

Size: roughly 407 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~407
- API references:
  - `/api/client`
  - `/api/ai/chat`

## 4. What does it touch?

**Source:** `frontend-next/components/AiAssistant.tsx`

**Accessibility (audit NB-073, 2026-12-20):** the AI and page-guide launcher coins flip once (4.8 s; the page guide starts half-way) instead of for ever, and reduced motion stops them (WCAG 2.2.2). The AI launcher is named `ai.launcherLabel` ("Nodbusiness AI Assistant"), which contains the coin's visible words (WCAG 2.5.3). The signed-in axe scan (`e2e/signed-in-a11y.spec.ts`) now includes both launchers.

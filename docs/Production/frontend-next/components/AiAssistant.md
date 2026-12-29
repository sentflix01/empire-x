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

**Floating buttons (26 Dec 2026, DECISIONS 2026-12-26, "Floating help and assistant buttons say the words they show"):**
- **Page guide** (`aria-label="Page guide"`) and the **assistant** (`aria-label` = `ai.launcher`, "AI Assistant";
  Amharic "AI Assistant (የAI ረዳት)") are named with the words their coins show (WCAG 2.5.3). The coin faces keep a
  `{' '}` between "Page"/"Guide" and "AI"/"Assistant", which sit in separate elements.
- The assistant button keeps its name when open and sets `aria-expanded` and `aria-controls="ai-assistant-panel"`
  (the chat panel's `id`). Its tooltip is still `ai.title` ("Nodbusiness AI (drag to move)").

**Phones (29 Dec 2026, DECISIONS 2026-12-29, "On phones, help lives in the More menu instead of floating over the page"):**
- Below 768 px, on pages with the bottom bar, `app/globals.css` hides both floating buttons. The More menu sends
  `nodbusiness:open-page-guide` and `nodbusiness:open-assistant`; the chat opens above the bar.
- From 768 px the two buttons sit 8 px apart (they overlapped before).

## 4. What does it touch?

**Source:** `frontend-next/components/AiAssistant.tsx`

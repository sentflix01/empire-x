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
  Amharic "AI Assistant (የAI ረዳት)") are named with the words they show (WCAG 2.5.3). The words keep a
  `{' '}` between "Page"/"Guide" and "AI"/"Assistant", which sit in separate elements.
- The assistant button keeps its name when open and sets `aria-expanded` and `aria-controls="ai-assistant-panel"`
  (the chat panel's `id`). Its tooltip is still `ai.title` ("Nodbusiness AI (drag to move)").

**Still, words only (29 Dec 2026, DECISIONS 2026-12-29, "The floating help buttons stay, stand still and show only their words"):**
- `LauncherWords` draws each button's two words, always in view. There is no flip, no "?" and no logo on the buttons. The
  background is the app's plain `primary` blue.
- Both can be dragged together; the place is remembered (`nodbusiness_ai_pos`). From 768 px they sit 8 px apart.

**Tucked while scrolling down (29 Dec 2026, DECISIONS 2026-12-29, "On phones the landing page's floating buttons tuck aside while you scroll down"):**
- Landing page, below 768 px, only from the starting place (a dragged button stays put). `useTuckedWhileScrollingDown`
  shows both whole when they appear, tucks them after 160 px down (8 px later on) and brings them back after 8 px up.
  When the page gets shorter above the reader, the browser moves it up by as much; that is not counted as scrolling up.
- `TUCKED_CLASS` leaves 18 px in view, inside the page's 20 px margin, with a 24 px tap area. The first tap only brings
  the buttons back; keyboard focus shows a button whole and Enter opens it at once. `data-tucked` marks the state.

**Quick actions (30 Dec 2026, DECISIONS 2026-12-30, "Quick actions button"):** for signed-in people the upper button is
`QuickActions` (see `QuickActions.md`), at the same place and dragged together with the assistant. Guests, the landing
page, Studio and the `quick_actions` flag off keep the Page guide button.

## 4. What does it touch?

**Source:** `frontend-next/components/AiAssistant.tsx`

**Language:** the Page guide button's two words, name and hover text follow the app's language (`tours.launcher…`). "AI Assistant" stays in English, as a name.

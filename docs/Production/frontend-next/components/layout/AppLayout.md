# frontend-next/components/layout/AppLayout

<!-- AUTO-STUB  2026-08-23 — curate narrative below -->

## 1. What is this?

**React component.** Newly added module — narrative pending curation.

Size: roughly 976 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~976
- API references:
  - `/api/entities`
  - `/api/client`
  - `/api/trending/warm`
  - `/api/trending`
  - `/api/posts`
  - `/api/profiles`
  - `/api/notifications`
  - `/api/notifications/mark-read`

**25 Dec 2026 (DECISIONS 2026-12-25, "Stories on profile pictures; a demo button for guests; Showrooms in the bottom bar"):**
- Guest top bar: **"Try the demo"** (`TryDemoButton`, label `shell.tryDemo`) where Join was; "Join free" stays in the
  guest banner. Below 360 px the button hides its icon and the guest icon hides, so the bar fits at 320 px.
- Phone bottom bar: the last tab is **Showrooms** (`/showrooms`, label `nav.showrooms`) wherever it was Friends
  (guests, and `my_business` off; also the earlier layout with `navigation_v2` off). Owners with My business keep
  it. Friends stays in More and the sidebar.

**29 Dec 2026 (DECISIONS 2026-12-29, "On phones, help lives in the More menu instead of floating over the page"):** the
phone More menu has a Help row, always in view above Settings and Log out: **Page guide** and **AI Assistant**.

## 4. What does it touch?

**Integrations:** AuthContext, Socket.IO

**Source:** `frontend-next/components/layout/AppLayout.tsx`

**Live notifications (26 Dec 2026):** the effect that connects the socket runs when the signed-in user changes. The toast's
"View" label is read through `useEffectEvent` (`viewLabel`) when a notification arrives, so it is always in the current
language and a language change does not reconnect the socket.

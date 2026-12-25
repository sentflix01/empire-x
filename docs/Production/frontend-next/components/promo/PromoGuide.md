# frontend-next/components/promo/PromoGuide

<!-- AUTO-STUB  2026-11-23 — curate narrative below -->

## 1. What is this?

**React component.** Newly added module — narrative pending curation.

Size: roughly 155 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

A button that opens one promo video in a phone-shaped dialog with the
browser's controls; nothing loads until it is pressed. `video="guide"`
("Watch how it works", Get started), `"builder"` ("For business owners") or
`"story"` ("For customers"), or the feature clips `"selling"` ("Selling tools", 22 Dec 2026) `"try"` ("Try it first", 22 Dec 2026), `"safe"` ("Safe and private", 24 Dec 2026), `"kinds"` ("More kinds of business", 24 Dec 2026) and `"track"` ("Track an order", 24 Dec 2026), each with its own title and description
(`promo.*` in `locales/en.json`). The video carries an English subtitle track
and, where the clip has one, an Amharic track ("አማርኛ"). The Amharic track is
on by default when the app language is Amharic, and its cues sit at the top of
the picture (`line:3%`) so they never cover the English words drawn at the
bottom; otherwise it is offered in the
CC menu.

Looks (`variant`): `card` and `row` (the landing page's video list), and
`link` (21 Dec 2026): a compact white-on-dark button with a play icon, the
label and an optional length (`meta`, "Watch how it works · 3 min"). The
landing page puts a `link` under "Or explore as a guest" on phones and
tablets only (`lg:hidden`), so the video is reachable above the fold there;
not on a screen 500 px tall or less (a phone held sideways), where the hero
has no room for another row.
Since 21 Dec 2026 (DECISIONS "Landing hero on phones: a phone with the real
app peeks from the bottom") the `link` also steps aside on phones and tablets
at least 600 px tall, where the hero shows a large phone with the real app and
a `pill` "Watch how it works" (with `cta`) on it; the `link` remains on short
phones (500–599 px tall).

`cta` (21 Dec 2026, landing page only; the feed banner is for signed-in
people and leaves it off): a "Start free" link to `/register` sits under the
player, and when the video ends an end panel shows "Ready to try it?" with
"Start free" and "Watch again" (back to the start and play). The panel goes
away when the video plays again or the dialog closes. New words:
`promo.endTitle`, `promo.watchAgain`; "Start free" reuses `landing.startFree`.
See `project-brain/DECISIONS.md` (2026-12-21, Landing videos v2).

Extracted facts (auto):
- Lines: ~155

## 4. What does it touch?

**Source:** `frontend-next/components/promo/PromoGuide.tsx`

Since 22 Dec 2026 (DECISIONS "Landing hero: a video slider with four real-app
previews") the landing page uses `variant="pill"` with `video` as the title of
its video slider (on the phone's screen on phones, under the phone on desktop),
`row` only in the short-phone list, and `link` only on short phones. It passes
no `meta`: the owner asked that no video length is shown, because a length can
put people off.

Since 25 Dec 2026 (DECISIONS 2026-12-25, the landing hero in the logo blue) the `link` variant's text and its
`meta` are solid white (were `text-white/85` and `/70`), which failed contrast on the blue. The landing page
gives the desktop slider's `pill` no fill (`bg-transparent ring-white`) for the same reason.

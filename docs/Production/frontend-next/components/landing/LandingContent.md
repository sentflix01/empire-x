# frontend-next/components/landing/LandingContent

<!-- AUTO-STUB  2026-11-23 — curate narrative below -->

## 1. What is this?

**React component.** Newly added module — narrative pending curation.

Size: roughly 386 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

**More features** (22 Dec 2026): a section under the hero (and under the
phone and tablet video section) with short feature clips, one group of
features each, opened with `PromoGuide variant="row"`. The first is
"Selling tools" (`video="selling"`, 1 min). The section is outside the hero,
so the hero stays exactly one screen tall. See `project-brain/DECISIONS.md`,
2026-12-22 "Feature clips". Since 22 Dec 2026 it holds only the clips the hero
slider does not carry: "Try it first" (`video="try"`: as a guest, in Amharic,
with the Page guide) and, since 24 Dec 2026, "Safe and private" (`video="safe"`:
report, appeal, two-factor sign-in, your data) and "More kinds of business"
(`video="kinds"`: tours, classes, rentals, gift cards, quotes, jobs) and
"Track an order" (`video="track"`: a tracking number, and a guest's private
order link). Selling tools moved into the slider and is not repeated.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~386

The landing page: a dark hero one screen tall (logo, headline, lead, Start
free, Try demo, Or explore as a guest), then Built for, How it works, the
platform's modules, trust, a closing call to action and the footer.

The hero on phones and tablets at least 600 px tall (21 Dec 2026, DECISIONS
"Landing hero on phones: a phone with the real app peeks from the bottom"):
the content sits at the top and `HeroShot`, a large phone with a still of the
real Business feed (`HERO_SHOT`), rises from the hero's bottom edge, with
"Watch how it works" on it. Shorter phones keep the content centred with the
small Watch link; desktop shows the phone video beside the text. The videos
and the "Watch" rows also sit in the section under the hero on phones and
tablets.

Since 22 Dec 2026 (DECISIONS "Landing hero: a video slider with four real-app
previews", Accepted; this replaces the `HeroShot` paragraph above) the hero has
a video slider, `VideoSlider`, with four videos in order: Watch how it works,
For business owners, For customers, Selling tools. Each slide plays a silent
18 s preview of the real app (`HERO_PREVIEWS`) and its title opens the full
video with sound and the "Start free" panel. ◀ ▶ arrows are active only where
there is a video in that direction (a dimmed arrow is `aria-disabled`, so it
keeps keyboard focus); on phones a swipe does the same (only when it moves more
sideways than up or down, so a page scroll never changes the video); dots show
the position; nothing changes by itself. On phones and tablets at least 600 px
tall the slider sits under the actions with the title on the phone's screen,
and the hero grows to hold it (no phone is cut off). On desktop it replaces the
phone video and the "Watch" list beside the text, with the title under the
phone, and the hero still fits one screen. Short phones (under 600 px tall)
keep the small Watch link and, under the hero, the 59 s animation with the
four videos as a list. "More features" was hidden while Selling tools, then its
only clip, was in the slider; it shows again with "Try it first". No video length is shown anywhere on the page.

## 4. What does it touch?

**Source:** `frontend-next/components/landing/LandingContent.tsx`

Since 24 Dec 2026 (DECISIONS "Landing hero: the line under the headline says
two everyday skills are enough", Accepted) the line under the headline reads,
in bold white: "If you can post photos and write something, you can build your
business website, update or edit it anytime and run it." (`landing.heroSkills`).
It replaces the earlier lead ("Share your moments…", `landing.heroLead`, kept in
the locale files) and, like it, is hidden only on screens under 420 px tall.

## Since 25 Dec 2026: the page as it is now

DECISIONS 2026-12-25, "Landing page: \"Post a photo. Get a website.\", for everyone, in the logo blue"
(Accepted). This replaces the descriptions above where they differ; they are kept as history.

- **Colours:** the hero and the closing section are the flat logo blue (`bg-brand-blue`) in both themes;
  the header is the footer's `bg-inverse`. All text on blue is solid white; the main button is white with
  blue text (`PRIMARY_COLORS`); outline buttons (`OUTLINE`, `ON_BLUE_OUTLINE`) have no fill and darken on
  hover.
- **Hero:** label "Social business network" (`heroEyebrowNet`), headline "Post a photo. Get a website."
  (`heroPostPhoto`, `heroGetWebsite`), the line `heroLineC` in `HeroLine`, three steps (`heroSteps.*`,
  hidden under 700 px tall), "Try it free" (`tryFree`, `/register`), "Discover near you"
  (`discoverNear`, `/nearby`), "Free to start · Paid straight to you", "See a demo account"
  (`seeDemoAccount`, `TryDemoButton`) and "Or explore as a guest". The video slider is unchanged.
- **Sections, in order:** Everything in one app (`FEATURES`, eight cards, `data-testid="landing-features"`),
  One app, two feeds (`landing-feeds`, stills of the real feeds), demo websites (`DEMOS`: café, guesthouse,
  salon; `landing-demos`) with "Looking for something?" (`BUY_LINKS`), For every kind (`AUDIENCES`), trust
  with the example dashboard, the proof placeholders (preview builds only, `SHOW_PROOF_PLACEHOLDERS`),
  questions (`FAQ`, `landing-faq`), the closing call to action and the footer. "Selling in chats?", How it
  works (`STEPS`) and "In every account" (`MODULES`) were removed from the page; their translations stay.
- **Clips in their sections:** Try it first by the demo websites, Track an order (added on main on
  24 Dec 2026 to the old "More features" list) under "Looking for something?", More kinds of business under
  For every kind, Safe and private in trust.
- **No other names:** no other platform, payment provider, bank or photo site is named; the demo photo
  credit names the photographers (`DEMO_PHOTO_CREDITS`).

## Since 25 Dec 2026 (later): the real feeds in "One app, two feeds"

DECISIONS 2026-12-25, "Guests open the feed; the landing shows the real feeds; one blue, sticky feed switch".
The two phone screens are now screens of the app (`/landing/feed-social-*.webp`,
`/landing/feed-business-*.webp`, 360 × 844 and 576 × 1350), each with the Social | Business switch on top
and its own tab selected. The Social screen has a post's "…" menu open on Personal Profile / Business Profile;
the line under both screens is `feeds.toggleNote` (`data-testid="landing-feeds-toggle"`). The alt texts are
`feeds.personal.alt3` and `feeds.business.alt3`. The old stills and `feeds.*.alt` / `alt2` texts stay unused.
The left caption reads "Social feed" (`feeds.personal.label2`), matching the Social tab; the right one stays
"Business feed" (`feeds.business.label`).


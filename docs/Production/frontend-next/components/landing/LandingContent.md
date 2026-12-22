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
2026-12-22 "Feature clips".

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

## 4. What does it touch?

**Source:** `frontend-next/components/landing/LandingContent.tsx`

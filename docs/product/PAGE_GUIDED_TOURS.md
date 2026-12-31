# Page Guided Tours

> Last reviewed: 2026-12-31

## Purpose

Page Guided Tours are short, in-page walkthroughs that explain the controls a person can see on the current Nodbusiness page. They are separate from the AI assistant and do not send user input to an AI service.

## Experience

- Signed-in people find **Page guide** inside the round **+** button (quick actions, 30 Dec 2026); guests, the landing page and Studio have it as a floating button.
- **Page guide** starts the current page's guide at any time and shows a small card beside a highlighted page area.
- When `page_guided_tours` is on, the guide also opens by itself on a person's first visit to a page in that browser, except on the pages named below.
- The guide lists only controls that are on the page at that moment, numbers them accordingly ("1 / 4") and looks again
  every quarter second, so parts that load later join in and parts that go away drop out (29 Dec 2026). On a page whose
  own steps are not there it shows the general steps (top bar, menu, page heading); with none of those it shows one
  card, "No guide here yet". It never darkens the screen without a card.
- When it opens by itself it first waits, unseen, until the page has something to point at (at most 10 seconds).
- It does not open by itself over an open menu or dialog, such as the **+** menu or checkout; it waits until that is closed (31 Dec 2026).
- **Next** advances to the next highlighted area; **Back**, **Skip guide**, **Finish**, and Escape let the person control or close the tour.
- A persistent **Page guide** button lets people replay the current page's guide.
- Almost every page has its own guide (30 Dec 2026): each step rings one field, button or heading, and its text says what that one thing does, with the name written on the button. The last step of a form points at the button that saves it. Pages without a guide of their own (such as Service agreement) show the general steps.
- The guide never opens by itself on the sign-in, password and choose-account pages, the landing page, a business's own website, the Studio, Track a delivery, the rules pages and the payment result pages. People come there for one thing, or the page has hints of its own.
- The layout adapts to narrow viewports, uses touch-sized controls, and respects reduced-motion preferences. Guide text is provided in English and Amharic; an English text that changed shows in English until its new Amharic is approved (`language/README.md`).
- Completion state is stored in local browser storage. It is not synchronized between devices or accounts.

## Availability and rollout

The **Page guide** button always works. `page_guided_tours` in `backend/lib/featureFlags.ts` only controls whether the guide opens by itself, and is off by default (owner decision, 6 Nov 2026, audit F-031). Enable it using `FF_PAGE_GUIDED_TOURS=true` or the existing feature flag Redis mechanism. The frontend checks only `GET /api/flags/page-guided-tours`; this public response exposes the effective boolean for this one flag and does not return the registry.

## Scope

The guide explains the currently visible interface. It does not perform actions for the user, block the page while closed, or replace onboarding inside the AI assistant. The browser/device-local completion behavior means a first visit on another browser or device can show the tour again.

## Adding or changing a step

1. Put `data-page-guide="name"` on the exact field, button or heading in the page, never on the page's outer container: the guide rings that element and puts its card beside it. For a component that takes no extra attributes, hand the name on as a property (`guide="…"` in `views/Explore.tsx` and `views/PrivacyAndSecurity.tsx`).
2. A list may carry the marker itself if its name is in `LISTS` in `components/PageGuide.tsx`; the guide then rings the first item.
3. Add the step to the page's list in `buildSteps`, in the order the page reads from top to bottom, and its title and text to `tours.steps` in `locales/en.json`. Say only what the control really does.
4. A new page needs its own case in `getTourId` and `buildSteps`. Give the empty page a step too (nothing in the list yet, no business yet).
5. A screen that shows only a message (not found, sign in first, taken down, could not load) gets `page-notice` on the message and `page-notice-action` on its button; the guide then explains it on any page.
6. A form that opens inside a page (not a dialog) gets `page-form` on its first field and `page-form-save` on its save or send button; while it is open, the guide starts with those two.
7. `test/PageGuide.markers.test.ts` fails when a step has no marker in any page or no text, and when a page has no guide of its own.

Texts in `tours.steps` that no step uses any more (for example `scorecardStreak`, `exploreCategories`) describe features the app does not have. They are kept but never shown, and need no translation.

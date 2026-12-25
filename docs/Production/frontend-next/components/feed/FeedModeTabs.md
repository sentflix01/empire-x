# frontend-next/components/feed/FeedModeTabs

## 1. What is this?

**React component.** The Social | Business tabs at the top of the feed (`navigation_v2`, DECISIONS 2026-11-26).
"Social" is the label of the `personal` feed mode.

## 2. Why does it exist?

One place to switch the feed, for signed-in users; guests only see the business feed and get no tabs.

## 3. What does it do?

- WAI-ARIA tabs (`role="tablist"`, label `nav.feedMode`): one tab in the tab order; arrow keys, Home and End
  move and select, and the feed switches at once. Clicking the selected tab does nothing.
- Since 25 Dec 2026 (DECISIONS "Guests open the feed; the landing shows the real feeds; one blue, sticky feed
  switch"): the selected tab is the brand blue (`bg-primary`) for both feeds, where Business used to be the
  business purple (`IDENTITY.business`); the tablist is `sticky top-14 z-30`, so it stays under the 56 px app
  header while the feed scrolls.

## 4. What does it touch?

**Source:** `frontend-next/components/feed/FeedModeTabs.tsx`. **Used by:** `views/Home.tsx`.
**Tests:** `frontend-next/test/feed/feedModeTabs.test.tsx` (labels, click and keyboard, blue for both tabs, sticky).

# frontend-next/test/app/rootPage.test

Checks that the root page (`app/page.tsx`) redirects everyone, guests included, to `/feed`
(DECISIONS 2026-12-25, "Guests open the feed; the landing shows the real feeds; one blue, sticky feed switch").
`next/navigation`'s `redirect` is mocked to throw, as the real one does.

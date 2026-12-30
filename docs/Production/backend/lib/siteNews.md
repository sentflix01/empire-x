# backend/lib/siteNews

> Last reviewed: 2026-12-29

**What:** the posts shown by the "Latest news" website section. `hasLatestNews(sections)` says whether a site has the
section; `siteNews(ownerId)` returns the owner's 3 newest posts (id, words, photo, date).

**Why:** feed posts normally need sign-in; this is the one place where a guest can read them, because the owner added
the section (DECISIONS 2026-12-24).

**Left out:** polls, removed posts, website announcements, and every post while the owner's own profile is not public (a business
profile's setting does not count; the rule is `authorVisibleSql` in `lib/socialGraph.ts`).

**Used by:** `GET /api/showrooms/:id/news` in `backend/routes/showrooms.ts`, behind the flag `latest_news`.

**Test:** `backend/test/db/siteNews.db.test.js`.

# backend/lib/waitingList

> Last reviewed: 2026-12-24

**What:** the Waiting list website section (Pro). `checkJoin` checks a visitor's form, `join` and `leave` change the
list, `stillWaiting` tells a browser which of its kept entries still wait, `listWaiting` is the owner's view, `tellWaiting` sends each person one message, `markTold` records a call by the
owner, and `purgeWaitingList` is the daily job `waiting-list-cleanup`.

**Rules:** one open wait per person and item; one message each, also when the button is pressed twice; at most 30
waiting-list emails in 24 hours for the whole platform; details deleted 30 days after telling or after 12 months.
`leave` removes only people still waiting: those already told stay until the cleanup job, because they count toward the
daily email limit (QA 24 Dec 2026). A phone number is at most 20 characters. Sending (`tell`) needs a running paid plan;
after it ends the owner still sees the list and can contact people themselves. One website uses at most 10 of the 30
daily emails (`SITE_EMAILS_PER_DAY`) and takes at most 200 new people in 24 hours (`SITE_JOINS_PER_DAY`, answer 429
`list_busy`). Someone already waiting gets an id that removes nothing, so a join does not tell who is listed.

**Table:** `waiting_list_entries` (`backend/db/migrate135.js`). **Routes:** `backend/routes/waitingList.ts`.
**Test:** `backend/test/db/waitingList.db.test.js`. **Decision:** DECISIONS 2026-12-24, "Waiting list section".

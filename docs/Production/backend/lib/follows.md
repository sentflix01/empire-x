# backend/lib/follows

Following people, and asking first when their posts are not for everyone (DECISIONS 2026-12-28, "Follow requests").

- **`toggleFollow(me, owner)`** is the Follow button: `followed`, `unfollowed`, `requested`, `cancelled`, `not_allowed`
  (a block), `not_found` or `too_many` (200 waiting).
- **`acceptRequest`**, **`declineRequest`**, **`removeFollower`**, **`blockPerson`**: the other ways a follow starts or
  ends. `/api/messages/block` and `/api/social/block` both use `blockPerson`.
- **`visibilitySql(user)`**: the "who can see my posts" setting from the person's own profile. A business profile of the
  same person starts as "Everyone" and must not open the personal one.
- **`purgeClosedFollowRequests`** runs in the daily job `waiting-list-cleanup`.
- Ending a follow, by unfollow, removal or block, also removes the pair's location-sharing picks (`forgetPicks`).

Every change locks both people's profile rows in the same order, then changes `follows` and both counts in one
transaction. A request never gives access: posts, stories, comments, messages and online status read `follows` only.
Notices (`friend_request`, `connection`) are sent after the change is saved; a failed notice is logged.

**Source:** `backend/lib/follows.ts`. **Tests:** `backend/test/db/followRequests.db.test.js`.

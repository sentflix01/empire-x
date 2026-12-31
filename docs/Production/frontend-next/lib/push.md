# frontend-next/lib/push

> **Last updated:** 2026-12-31

## 1. What is this?

**Shared frontend library.** Turns push notifications on and off for this browser.

## 2. Why does it exist?

The browser only knows whether notifications are allowed. It cannot tell whether the server saved them, or for which account.

## 3. What does it do?

- `subscribeToPush(userId)`: asks for permission, subscribes the browser, saves it (`POST /api/push/subscribe`) and remembers the
  account in `localStorage` (`nodbusiness_push_user`).
- `isPushOn(userId)`: allowed, and saved for this account. Used by the switch in Settings and by `PushPermissionBanner`.
- `unsubscribeFromPush()`: turns it off on the server and in the browser; the browser part happens even when the server cannot be
  reached. The banner then stops asking.
- `dropPushOnSignOut(next)`: used by the three sign-out functions. Turns push off on the device, waiting at most 1.5 seconds, then navigates.
- `checkPushOnSignIn(userId)`: called by `AuthContext` when an account is signed in (not in Demo). If push was on for another account
  whose session ended without a sign-out, it is turned off. For the same account the device is saved again, because ending all
  sessions removes every device from the server.

## 4. What does it touch?

**Source:** `frontend-next/lib/push.ts`. **Tests:** `frontend-next/test/pushNotifications.test.tsx`.

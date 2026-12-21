# v1.1 — Onboarding & Auth

> **Historical planning note (August 2026). Do not build from it.** Part of this already exists, part was dropped.
> The code says what exists; the [roadmap](../../product/ROADMAP.md) and [decisions](../../../project-brain/DECISIONS.md) say what comes next.
> Ideas from these plans that are still open: [OPEN_IDEAS.md](../../strategy/OPEN_IDEAS.md).
>
> Last reviewed: 2026-12-21 (this banner only; the text below was not re-checked)


> **Theme:** First Impression
> **Goal:** A new user registers, verifies, sets up their profile, and completes their first meaningful action — all within 3 minutes, with zero confusion.

---

## Why This Matters

The onboarding flow is the single highest-leverage UX investment. Apps that guide new users to their "aha moment" fast have dramatically higher retention. Apps that dump users on a blank screen after registration lose 60–80% of them within 24 hours.

---

## Scope

| Section | File |
|---------|------|
| Registration flow | [audit.md](./registration/audit.md) · [tasks.md](./registration/tasks.md) |
| OTP verification UX | audit.md (not written) · tasks.md (not written) |
| Progressive onboarding | audit.md (not written) · tasks.md (not written) |
| Profile setup | audit.md (not written) · tasks.md (not written) |
| Login & session UX | audit.md (not written) · tasks.md (not written) |

---

## Success Criteria

- [ ] Registration → OTP → onboarding → first action in under 3 minutes
- [ ] OTP input auto-advances between digits, auto-submits on 6th digit
- [ ] Onboarding wizard (3–4 steps max) collects: name, avatar, interests, account type
- [ ] User sees a personalized feed or relevant content immediately after onboarding
- [ ] "Skip" option available on non-critical onboarding steps
- [ ] Google OAuth works end-to-end including profile pre-fill
- [ ] Session persists correctly across page refresh and app restart
- [ ] "Remember me" or token refresh works invisibly

---

## Dependencies

- Backend: `/api/auth/*` routes (already exist)
- Backend: profile completion endpoint (may need update)
- Frontend: onboarding wizard pages (may need creation)

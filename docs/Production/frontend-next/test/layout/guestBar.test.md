# frontend-next/test/layout/guestBar.test

Checks the guest bars (DECISIONS 2026-12-25, "Stories on profile pictures; a demo button for guests; Showrooms in the bottom bar"): "Try the demo" replaces Join in the top bar and starts the demo
(`POST /api/auth/demo`, then `/feed`); Sign in stays; the last bottom-bar tab is Showrooms (`/showrooms`), not Friends.

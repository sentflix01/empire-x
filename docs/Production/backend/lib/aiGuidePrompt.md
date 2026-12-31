# backend/lib/aiGuidePrompt

<!-- AUTO-STUB  2026-10-19 — curate narrative below -->

## 1. What is this?

**Shared backend library.** Newly added module — narrative pending curation.

Size: roughly 230 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Extracted facts (auto):
- Lines: ~230
- API references:
  - `/api/ai/chat`

**Location sharing (31 Dec 2026):** the guide describes "My location" on `/privacy`. The model gets no location data and is told never
to say where a person is. When `components/settings/LocationSharingSettings.tsx` or `lib/locationSharing.ts` changes, change this text
too. `lib/aiGuideFocus.ts` sends it for questions about "my location" or sharing one. Test: `__tests__/aiGuideFocus.test.ts`.

## 4. What does it touch?

**Source:** `backend/lib/aiGuidePrompt.ts`

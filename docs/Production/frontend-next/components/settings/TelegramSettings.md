# frontend-next/components/settings/TelegramSettings

<!-- AUTO-STUB  2026-08-23 — curate narrative below -->

## 1. What is this?

**React component.** Newly added module — narrative pending curation.

Size: roughly 144 lines of source.

## 2. Why does it exist?

Newly introduced as part of recent development; see source and git history for the introducing commit.

## 3. What does it do?

Settings card for Telegram alerts. When the backend reports `linking_available`, **Connect Telegram** asks `POST /api/telegram/link` for a one-time link and shows **Open Telegram Bot** (audit NB-530); the person presses Start in Telegram and refreshes. There is no field for typing a chat id. `needs_relink` shows a note asking a person with an earlier, unconfirmed connection to connect again. When connected: the notifications toggle and Disconnect.

Extracted facts (auto):
- Lines: ~144
- API references:
  - `/api/client`
  - `/api/telegram/status`
  - `/api/telegram/link`
  - `/api/telegram/notifications`
  - `/api/telegram/disconnect`

## 4. What does it touch?

**Source:** `frontend-next/components/settings/TelegramSettings.tsx`

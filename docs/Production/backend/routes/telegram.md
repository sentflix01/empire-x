# backend/routes/telegram.ts

## 1. What is this?

**Express API route module.** Auto-built endpoint table from backend/api-catalog.json (regenerate via `npm run docs:api`); narrative curated.

## 2. Why does it exist?

Telegram integration: per-user alerts (orders, messages, appointment reminders) through the app's bot, the bot's webhook, and the `notifyUser` helper other modules call.

Linking (audit NB-530, 2026-12-19): a chat is linked only through the bot. `POST /link` returns a one-time `https://t.me/<TELEGRAM_BOT_USERNAME>?start=<token>` link (15 minutes, one per person, only a SHA-256 of the token is stored in `telegram_link_tokens`, migrate121). Pressing Start sends `/start <token>` to `POST /webhook`, which checks the `X-Telegram-Bot-Api-Secret-Token` header against `TELEGRAM_WEBHOOK_SECRET` (timing-safe), accepts private chats only, uses the token once and stores the chat id Telegram names, with `users.telegram_verified_at`. `/stop` in the chat turns alerts off. Typing a chat id (`POST /connect`) answers `410 TELEGRAM_LINK_REQUIRED`. A chat typed in before this change is kept but never sent to; `GET /status` reports it as `needs_relink: true`. `/link` (5 per 15 min) and `/test` (3 per 10 min) are limited per person; sending to Telegram times out after 10 s. Linking is off (`503 TELEGRAM_NOT_CONFIGURED`, `linking_available: false`) unless `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME` and `TELEGRAM_WEBHOOK_SECRET` are all set.

## 3. What does it do?


### Endpoints (8)

| Method | Path | Auth | Line |
|---|---|---|---|
| `POST` | `/api/telegram/connect` | auth (410, retired) | 74 |
| `POST` | `/api/telegram/link` | auth | 86 |
| `POST` | `/api/telegram/webhook` | Telegram secret header | 119 |
| `POST` | `/api/telegram/disconnect` | auth | 161 |
| `DELETE` | `/api/telegram/disconnect` | auth | 162 |
| `GET` | `/api/telegram/status` | auth | 164 |
| `PUT` | `/api/telegram/notifications` | auth | 186 |
| `POST` | `/api/telegram/test` | auth | 202 |

## 4. What does it touch?

**Notes:**
- All handlers follow the standard contract (see ../index.md): auth -> validation -> ownership -> consistent errors.
- Full request/response conventions: docs/backend/API.md; machine catalog: backend/api-catalog.json.

**Machine catalog:** `backend/api-catalog.json` (regenerate: `npm run docs:api`).

**Contract:** follows the standard handler pipeline — see `../index.md`.

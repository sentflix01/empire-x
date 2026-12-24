# backend/lib/telegram

> Last reviewed: 2026-12-21

## 1. What is this?

**Shared backend library.** Sends Telegram messages through the bot.

## 2. Why does it exist?

Moved out of a route file in batch 18 (audit NB-052), so routes and lib modules no longer import a route file. The old route file re-exports the functions for older imports; `backend/__tests__/moduleLayers.test.ts` fails when a lib module imports a route or one route imports another.

## 3. What does it do?

`sendToChat(chatId, text)` posts to the Bot API with a 10 s timeout. `notifyUser(userId, message)` sends only to a chat the bot confirmed (`telegram_verified_at`, NB-530) while the person has notifications on, and never throws.

## 4. What does it touch?

`users.telegram_chat_id`, `telegram_notifications`, `telegram_verified_at`; env `TELEGRAM_BOT_TOKEN`.

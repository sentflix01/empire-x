# Nodbusiness — Live Events (Socket.IO)

> Last updated: 2026-12-22
> Every live event between the web app and the server, with who receives it (audit NB-183).
> Source: `backend/socket.ts`, `backend/routes/messages.ts`, `backend/routes/locations.ts`; web app: `frontend-next/lib/socket.ts`.
> `backend/__tests__/socketEvents.test.ts` fails when an event is added, renamed or removed without changing this page.
> The HTTP API is in [API_REFERENCE.md](API_REFERENCE.md) and [openapi.json](openapi.json).

---

## Connecting

- **Address:** the backend's own address, path `/socket.io/`, WebSocket with long polling as the fallback.
- **Sign-in:** send the access token as `auth.token` in the handshake. Refresh tokens are refused. A demo session's connection uses the demo database.
- **Refused connections** end with `connect_error` and one of these messages: `Authentication required`, `Token has been revoked`, `User not found`, `Account suspended`, `Age confirmation required`, `Invalid token`.
- **Origins:** only the web app's own addresses.
- **Reconnecting:** the web app reconnects after 2–10 seconds. It joins its open chats again and loads what it missed over HTTP. A recovered connection (up to 2 minutes) is checked again for suspension and revoked tokens.
- **Budget (NB-303):** 30 events at once, refilled at 3 a second. Events over it are dropped; after 100 dropped events the server closes the connection.
- **Delivery:** events are sent once and not stored. Never rely on them alone: the same data is always available over HTTP.

## Rooms

| Room | Who is in it | How |
|---|---|---|
| `user:<user id>` | All devices of one person | Joined automatically on connecting |
| `conv:<conversation id>` | People who have that chat open | `join_conversation`; the server checks membership |
| `business:<business id>:tracking` | People watching a business's live location | `join_business_tracking`; the server checks that the viewer may see the business and that it is on the Pro plan |

---

## Client → server

There are no replies: a refused or malformed event is ignored without a message.

| Event | Sends | What happens |
|---|---|---|
| `join_conversation` | conversation id (text) | Joins the chat's room, for members only |
| `leave_conversation` | conversation id (text) | Leaves the room |
| `typing` | `{ conversationId, isTyping }` | Sends `typing_updated` to the others in the chat. Members only; not sent between people who blocked each other; repeats at most every 3 seconds |
| `join_business_tracking` | business id (text) | Joins the live-location room |
| `leave_business_tracking` | business id (text) | Leaves it |

## Server → client

| Event | Room | Contents | When |
|---|---|---|---|
| `new_message` | chat | The message, as `ChatMessage` in [openapi.json](openapi.json) | A message was sent |
| `message_edited` | chat | The changed message, as `ChatMessage` | A message was edited |
| `message_deleted` | chat | `{ id }` | A message was deleted for everyone |
| `typing_updated` | chat, except the sender | `{ conversation_id, user_id, is_typing }` | Someone types or stops |
| `reaction_added` | chat | `{ message_id, user_id, emoji, reactions }` | `reactions` is the full new state |
| `reaction_removed` | chat | `{ message_id, user_id, emoji, reactions }` | Same |
| `message_pinned` | chat | `{ message_id, pinned_by, pinned_at, conversation_id }` | A message was pinned |
| `message_unpinned` | chat | `{ message_id, conversation_id }` | A message was unpinned |
| `conversation_updated` | person | `{ conversation_id }`, and after a new message also `last_message`, `last_message_at`, `last_message_sender_id`, `last_message_id` | The chat list changed |
| `members_changed` | person | `{ conversation_id }` | Members, roles, name or picture of a group changed; also sent to people who were removed |
| `unread_changed` | person | `{ conversation_id }` | Unread numbers changed; read them with `GET /api/messages/unread-count` |
| `conversation_read` | person | `{ conversation_id, user_id, last_read_at }` | The other person read the chat; only when both allow read receipts |
| `conversation_delivered` | person | `{ conversation_id, user_id, last_delivered_at }` | Messages reached the other person's device |
| `message_hidden` | person | `{ conversation_id, id }` | I deleted a message for me on another device |
| `presence_updated` | person | `{ user_id, status, last_seen }`; status is `online`, `away` or `offline` | Someone I follow changed status, or my own on another device |
| `new_notification` | person | The new row of `notifications`: `id`, `type`, `title`, `body`, `link`, `is_read`, `created_at` and more | A notification was created |
| `force_disconnect` | person | `{ reason: "account_suspended" }` | The account was suspended; the server closes all its connections right after. The web app has no handler for it: every request is refused with 403 from then on, and the session ends when the access token is next refreshed (15 minutes at most) |
| `location_update` | live location | `{ business_id, lat, lng, label, updated_at }` | The business shared a new position |

---

## Changing events

The rules of [API_VERSIONING.md](../architecture/API_VERSIONING.md) apply: add events and fields freely; do not rename or
remove one while the web app, or an installed older version of it, still uses it. Clients ignore events and fields they do not know.

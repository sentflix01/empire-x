# Phone sign-up with Telegram and WhatsApp: set-up and testing

> Last updated: 2027-01-02

People can sign up and sign in with a phone number, without an email, through Telegram or WhatsApp. Each is **off** until
its steps below are done (on the live site Telegram is on since 2 January 2027, with the bot @NodbusinessTestBot). Decision, limits and risks: `project-brain/DECISIONS.md`, 2027-01-01 "Phone sign-up with Telegram
and WhatsApp". Code: `backend/routes/phoneAuth.ts`, `backend/lib/telegramLogin.ts`, `backend/lib/whatsappLogin.ts`.

Put secrets only in Render (backend → Environment). Never in Git or in a chat.

## Telegram (start here: free, about 10 minutes)

1. In Telegram, open **@BotFather** (blue tick) and create a bot with `/newbot`, or use the one that sends notifications.
   People see its name when they sign in.
2. Open BotFather's app, choose the bot, then **Login Widget**.
3. If the screen offers **Switch to OpenID Connect Login**, tap it: a new bot starts with Telegram's older login, which does
   not show the two values below. Under **Allowed URLs** register this address, exactly: `https://<the website>/auth/telegram/callback`. `<the website>` is the first address in
   the backend's `FRONTEND_URL`.
4. Copy the **Client ID** and **Client Secret** into Render as `TELEGRAM_LOGIN_CLIENT_ID` and `TELEGRAM_LOGIN_CLIENT_SECRET`.
5. Set `FF_PHONE_SIGNUP_TELEGRAM=true`, let Render restart, and sign up with a real phone.

The Client Secret is not the bot token. Telegram always lets people refuse to share their number. Then it still tells them
"You have successfully logged in", but Nodbusiness signs nobody in and asks them to try again. Test this in a new private
window, so an earlier sign-in is not mistaken for a new one.

## WhatsApp (free up to 1,000 replies a month)

1. At https://developers.facebook.com create an app of type **Business** and add **WhatsApp**. Meta gives a test number that
   can answer up to 5 phones you list: enough for the first test.
2. For real use, add a phone number that is **not** in use in the WhatsApp app, and verify the business with Meta.
3. In Meta Business Settings create a **system user**, give it the app and the WhatsApp account, and create a token that does
   not expire with the permission `whatsapp_business_messaging`. (The token on the "API Setup" page stops after a day.)
4. In Render set:
   - `WHATSAPP_PHONE_NUMBER_ID`: "Phone number ID" on the API Setup page (not the phone number)
   - `WHATSAPP_DISPLAY_NUMBER`: the number people write to, for example `251911223344`
   - `WHATSAPP_ACCESS_TOKEN`: the token from step 3
   - `WHATSAPP_APP_SECRET`: App settings → Basic → App secret
   - `WHATSAPP_VERIFY_TOKEN`: a long random text you make up
5. WhatsApp → Configuration → Webhook: callback URL `https://<the backend>/api/webhooks/whatsapp`, the same verify token,
   then subscribe to **messages**.
6. Set `FF_PHONE_SIGNUP_WHATSAPP=true`, let Render restart, and sign up with a real phone.

**Cost:** messages people send are free, and so are the first 1,000 replies a month per number. Each sign-in uses one. The
app stops by itself at 950 (`WHATSAPP_MONTHLY_REPLY_LIMIT`) and hides the button until the next month. New numbers stop at 70% of that, so the rest is there for people who already have an account. Do not add a payment
card at Meta unless you decide to pay for more.

## What to test before leaving a flag on

| Try | Expect |
|---|---|
| Sign up with a new number | Date of birth and Terms, then the name screen |
| Sign out, sign in again the same way | Straight in, no new account |
| Tap a wrong number in WhatsApp | Nobody is signed in |
| The same number with the other app | "Continue with … to sign in" |
| Press Cancel in Telegram, or refuse to share the number | A clear message, no account |
| Settings → Account → Add an email | A code arrives; sign-in with that email works |
| A phone and a computer, in English and Amharic | Readable, nothing cut off |

## Turning it off

Set the flag to `false`. This also stops **sign-in** that way: people who added no email cannot open their account until it is
on again. Nothing is deleted.

## On a developer's machine

With no `WHATSAPP_*` setting and `NODE_ENV=development`, a stand-in is used. Start the backend with
`FF_PHONE_SIGNUP_WHATSAPP=true`, press "Continue with WhatsApp", and run the commands printed in the backend's terminal
(`node scripts/simulate-whatsapp.mjs send …`, then `tap …`). Telegram has no stand-in; it is covered by
`backend/test/db/phoneAuth.db.test.js`.

## Problems

| Log line | Meaning |
|---|---|
| `Telegram token: HTTP 400/401` | Wrong client secret, or the address in BotFather is not exactly the callback |
| `WhatsApp send: HTTP 401, code 190` | The access token expired or was removed: make a new one |
| `reply limit reached, no reply sent` | One phone asked too often (3 an hour, 6 a day, 12 a month) or the month's limit is used |
| Meta says the webhook cannot be verified | The verify token differs, or the backend was asleep: try again |

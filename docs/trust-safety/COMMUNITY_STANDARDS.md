# Nodbusiness Community Guidelines

> **Published in the app** at `/community-guidelines` and in the Service
> Agreement's "Community Guidelines" tab (`frontend-next/views/CommunityGuidelines.tsx`).
> This page is the source text: change both together.
> **Last updated:** 2026-12-09 (rewritten from the product's real enforcement:
> audit NB-117, NB-118, NB-119; decision 2026-12-09 "Legal texts and community
> guidelines aligned with the code"). A lawyer should review it before the
> production clone launches.

The rest of this page is the user-facing text, followed by notes for the team.

---

## 1. Who these rules are for

These guidelines apply to everything on Nodbusiness: posts, comments, stories,
messages, reviews, product and service listings, business profiles and business
websites. They apply to everyone, in every language, together with the Terms of
Service and the Seller Agreement. Ethiopian law applies too.

## 2. Keep people safe

- No threats of violence, calls for violence, or praise for violent attacks.
- No content that sexualises anyone under 18, and no contact with a child for
  sexual purposes. We remove it, suspend the account and report it to the
  authorities.
- No encouraging or explaining suicide or self-harm. Talking about mental health
  and recovery is welcome.

If someone is in immediate danger, call your local emergency services first.

## 3. Respect people

- No hate speech: no attacks on people because of their ethnicity, nationality,
  religion, sex, gender, disability, illness or age.
- No harassment or bullying: no repeated unwanted contact, insults aimed at a
  person, or sexual messages nobody asked for.
- No sharing someone's private information (phone number, home address, ID
  documents, private photos or private messages) to expose or harm them.
- No intimate images of anyone without their consent, and no photos or videos
  that identify a private person against their wishes.
- No groups or accounts that promote hatred, terrorism or violence.

## 4. Be honest

- No pretending to be another person, business or organisation, and no fake
  accounts.
- No false information that can cause real harm, such as fake cures, fake
  emergencies or false claims meant to stir up violence.
- Reviews must describe a real experience. Do not review your own business, buy
  reviews, or organise attacks with bad reviews.
- You may use AI to help you write, but not to fake reviews, fake businesses or
  real people.

We do not remove posts just because they are controversial, unpopular or
critical, including criticism of Nodbusiness.

## 5. Buy and sell fairly

These must never be listed or sold:

- Weapons, ammunition and explosives
- Illegal drugs, and medicines that need a prescription or licence
- Counterfeit or pirated goods, and stolen goods
- Fake documents, such as IDs, certificates or licences
- Protected wildlife and products made from it
- Sexually explicit material
- Investments, securities or financial advice that need a licence you do not have
- People: no human trafficking, forced labour or sexual services
- Anything else that is illegal in Ethiopia or where the buyer lives

Listings must be accurate: real photos, the real price with no hidden charges,
and honest stock and delivery times. No fake countdowns or fake "limited stock",
and no agreeing prices with other sellers.

**Nodbusiness never holds your money.** Pay only to the payment accounts shown on
the seller's business page. Sellers: never mark an order paid before the money
arrives, and never ask a buyer to pay an account that is not on your business
page.

## 6. Keep Nodbusiness working

- No spam: no mass unsolicited messages, repeated posts or fake likes, follows or
  views.
- No scams, phishing links or harmful software.
- No trying to get into other people's accounts or our systems, and no bots or
  scraping without our written permission.
- Apps and integrations that use Nodbusiness must follow these rules, and may use
  the data they get only for the purpose they told people about.
- Post only photos, videos and text that you own or have permission to use.

## 7. How we enforce these rules

- Posts and messages are checked automatically when you send them. Obvious spam
  or rule-breaking text can be blocked before it is posted, and doubtful content
  is sent to our team.
- Anyone can report a post, comment, message or person with the Report button.
  People on our team, not a machine, review every report.
- Depending on how serious it is and what happened before, we may remove the
  content, warn you, or suspend your account. A suspended account cannot sign in.
- When we act, we send you a notification that says what we did and why. If you
  reported something, we tell you the outcome. We never tell anyone who reported
  them.
- We report child sexual abuse material and credible threats to life to the
  authorities.
- Reporting people falsely to harm them also breaks these rules.

## 8. If you think we got it wrong

Email **nodbusinesses@gmail.com** within **30 days** with the subject "Appeal".
Write from the email address of your account (this also works if your account is
suspended), and tell us what was removed or what happened, and why you think the
decision was wrong.

A person reviews it again, where possible someone who did not make the first
decision. We aim to reply within **14 days**. If we got it wrong, we lift the
warning or suspension and restore the content where we can.

There is no appeal form in the app yet; email is the way to contest a decision.
This does not affect your right to go to court or to a regulator.

## 9. Report a problem

Use the Report button on the post, comment, message or profile. You can also
email nodbusinesses@gmail.com; for anything involving a child's safety, put
"URGENT child safety" in the subject.

---

## Notes for the team (not published)

**What the product does today** (keep the text above true to this):

| Text above | Implementation |
|---|---|
| Automatic check of posts and messages | `backend/lib/clef.ts` (Cloudflare Workers AI classifier), called from `backend/routes/posts.ts` and `backend/routes/messages.ts`. Blocks clear spam or policy hits with a 400; flags doubtful content into the report queue (`flagContent` in `backend/lib/moderation.ts`). Fails open when unconfigured. |
| Report button | `POST /api/moderation/report` (`backend/routes/moderation.ts`); targets: user, post, product, comment, message, business review. The feed's post, comment and person menus and the chat room have the button. |
| Remove, warn, suspend | `POST /api/moderation/reports/:id/action` with `remove_content`, `warn`, `ban` or `dismiss` and a reason. Removal is soft (`removed_at`, `removal_reason`); a ban sets `users.is_banned` and ends all sessions. Admins can lift a ban (`POST /api/admin/users/:id/unban`). There is no route to restore removed content; that needs a database change today. |
| Notification with the reason | `notify()` in `backend/lib/moderation.ts` sends the owner a `moderation` notification; reporters get the outcome, and the owner is never told who reported. Every action is audit-logged. |
| Appeals | Email only, to the inbox in `frontend-next/lib/legalIdentity.ts`. 30-day window and 14-day reply target are `APPEAL_WINDOW_DAYS` / `APPEAL_REPLY_DAYS` there. A full appeals feature is separate work; until it exists, do not promise an in-app appeal, an appeals portal or response times shorter than 14 days. |

**Earlier wording:** the version before 2026-12-09 (commit `0a49d138`, `git show 0a49d138:docs/trust-safety/COMMUNITY_STANDARDS.md`)
had the same rules in a longer form; every rule in it is kept above. Removed only: the
"in-app appeal process" (it does not exist), the developer placeholder contacts, and the
NCMEC wording, which is now an operating note: child sexual abuse material is reported to
the Ethiopian authorities and to NCMEC's CyberTipline (see CONTENT_MODERATION_OPS.md).
The rule set, the appeal window and the reply target are **Proposed (owner to confirm)**.

**Follow-ups outside this page:** the moderation notification text (`backend/lib/moderation.ts`)
does not yet say how to appeal; adding "To contest this, email … within 30 days" there would
complete the statement of reasons. Operating procedures for moderators are in
[CONTENT_MODERATION_OPS.md](CONTENT_MODERATION_OPS.md).

**Legal basis for the rules** (see the decision entry for sources): Ethiopia's Hate Speech and
Disinformation Prevention and Suppression Proclamation No. 1185/2020, Computer Crime
Proclamation No. 958/2016, Trade Competition and Consumers Protection Proclamation
No. 813/2013 (listing accuracy), and the Santa Clara Principles (notice and appeal) as the
international benchmark.

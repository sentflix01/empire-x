# Nodbusiness — Moderation Policy

> **Classification:** Confidential — Internal Use Only
> **Last reviewed:** 2026-12-22 (admin access to chats, NB-314); 2026-12-21 (rewritten from the code: audit NB-120, batch 29)
>
> **This is the one enforcement policy.** It says who decides what, which actions exist, and how fast we aim to act.
> The rules members must follow are the published [Community Guidelines](COMMUNITY_STANDARDS.md). The step-by-step
> work of a moderator is in [CONTENT_MODERATION_OPS.md §0](CONTENT_MODERATION_OPS.md#0-what-runs-today-code-2026-12-09).
> Where another document names a different suspension length, reply time or appeal route, this page wins.
> Decision: `project-brain/DECISIONS.md`, 2026-12-21, "One moderation policy; stories can be reported"
> (accepted by the owner on 2026-12-21; the appeal rules in §6 on 2026-12-09).
> A lawyer should review this page before the production clone launches.
>
> The earlier, longer version (severity tiers, timed suspensions, shadow bans, transparency reports) described a
> target that was never built. Read it with
> `git show 29e90896:docs/trust-safety/MODERATION_POLICY.md`.

---

## 1. Principles

1. **People decide.** Software may block or flag text and hide a child-safety report at once. Only an admin removes
   content for good, warns or suspends somebody.
2. **Every decision has a reason**, and the person it affects is told that reason in the app.
3. **Every decision can be appealed** once.
4. **Keep evidence, then delete it.** Removed content is hidden, not erased, until its retention period ends.
5. **Promise only what runs.** Nothing here may be quoted to a member unless the product does it.

---

## 2. What can be reported

| Target | Where the Report button is | Can it be removed? |
|---|---|---|
| Post, comment | the ⋯ menu | Yes |
| Story (since 2026-12-21) | the flag in the story viewer | Yes |
| Listing | product page | Yes |
| Chat message | the message menu | Yes |
| Business review | the review | Yes (hidden, rating recalculated) |
| Website | the website page | Yes (takedown; can be restored) |
| Person | their profile, a comment menu, the chat menu | No: warn or suspend instead |

A business is reported through its owner's account or its website. A reply to a story cannot be reported on its own
yet: report the story or the person (TD-037 in `docs/operations/TECHNICAL_DEBT.md`).

**Reasons, in the order the queue shows them:** child sexual abuse, may be under 18, suicide or self-harm, violence,
nudity, hate, harassment, scam, fake business, inappropriate, automated flag, spam, something else. This order is the
only severity scale. There are no "SEV" levels for content.

---

## 3. Automatic text check

Clef (`backend/lib/clef.ts`) reads the text of posts, comments and chat messages, and edits to them, before it is saved.

| Result | When | What happens |
|---|---|---|
| **Block** | spam score 0.92 or more, or a policy category at 0.85 or more | Not saved; the author is told |
| **Flag** | spam score 0.70 or more, or a policy category at 0.60 or more | Published, and a report enters the queue |
| **Pass** | anything else | Published |

It is optional and fails open: when it is not configured or does not answer, the text is published. It does not read
images, video, stories, listings, reviews, profiles or websites. There is no image classifier and no matching against
known abuse images.

Chat messages are **not** end-to-end encrypted. A moderator sees a reported message, not the whole chat.

---

## 4. Actions

An admin chooses one action for a report. All but "dismiss" need a written reason.

| Action | Effect |
|---|---|
| **Remove content** | Hidden from everyone at once. Deleted after the retention period (§7) |
| **Warn** | The owner gets a warning that names the reason. Nothing is restricted |
| **Suspend** (`ban`) | The account is locked and signed out everywhere until an admin lifts it or an appeal succeeds. It has **no end date** |
| **Dismiss** | Nothing changes. An item hidden for a child-safety review becomes visible again |

**Not available, so never announce them:** suspensions for a number of days, shadow bans, blocking a single feature,
warning labels, reduced reach, strikes counted by the system.

### Choosing an action

This is guidance for consistent decisions, not an automatic ladder.

| Situation | Usual action |
|---|---|
| First, minor breach (spam, off-topic, rude) | Remove the content |
| The same breach again, or a more serious first one | Remove and note it; warn if there is nothing to remove |
| Fraud, threats, targeted hate, impersonation, or a breach after a warning | Suspend |
| Child sexual abuse, terrorism, a real threat to life | Confirm removal **and** suspend, then report it by hand (§5) |

Look at earlier decisions about the same person before choosing. One report takes one action: to remove an item and
suspend its owner, remove it from the first report and suspend from a report about the person or in Admin → Users.

---

## 5. Child safety

A report for child sexual abuse or a person under 18:

1. hides the item at once (an account or a website is not hidden by a report: decide those first);
2. keeps the evidence for 1 year, whatever happens to the item or the account;
3. alerts every admin, without any of the content in the alert.

One person's sixth such report within 24 hours is queued first but hides nothing, so the button cannot be used to
silence others. Never download, copy or forward the material. Follow the
[runbook](CONTENT_MODERATION_OPS.md#child-safety-reports-runbook). Reports to the police and other authorities are
made by hand.

---

## 6. Appeals

Accepted by the owner on 2026-12-09.

- **What:** removals, warnings and suspensions, once per decision, within **180 days**.
- **Where:** Privacy & Security → Account standing, or `/appeal` with an emailed code while suspended.
- **Who decides:** an admin who did not make the decision. If there is no other admin, the same one may decide and the
  record says so, **except** for child safety, which always waits for a second admin.
- **Result:** upheld or reversed. A reversal restores the content (a listing returns as a draft) or lifts the suspension.
- There is no second appeal and no partial result.

---

## 7. Retention

| What | Kept |
|---|---|
| Removed content | 180 days after the decision, or until an appeal closes if later |
| Evidence for a child-safety report | 1 year |
| A story that was warned about or led to a suspension | 180 days, hidden after its 24 hours, so it can be appealed |
| The decision record | Not deleted today (gap noted in the Privacy Policy, §9) |

---

## 8. Response targets

These are the **only** targets. Nothing in the product measures them, and with one operator nobody is on call, so
they are aims and not promises.

| What | Aim |
|---|---|
| Child-safety report | As soon as an admin sees the alert, within 15 minutes where possible (the item is already hidden) |
| Suicide or self-harm, violence | First in the daily review; same day |
| Every other report | Reviewed at least once a day |
| Appeal | Answered within 14 days |
| Report by email | Acknowledged within 1 working day |

---

## 9. Records and quality

- Every action writes a `moderation_decisions` row and an audit log entry with the reason and who decided.
- The person affected and everyone who reported the item are told the result. The owner of the content is never told
  who reported it.
- Once a month, re-read ten decisions and check that similar cases were treated alike.
- Reviewing disturbing material is hard. Take breaks, and do not review child-safety material alone for long; the
  operating manual has more on wellbeing (§4).

**Planned, not running:** image classification, matching known abuse images, a transparency report, moderator roles
other than admin, response-time tracking. The ideas are in the operating manual and the
[framework](TRUST_SAFETY_FRAMEWORK.md).

## Opening a private chat

An admin who is not in a chat can open it only while a message in it is reported, held, removed or under appeal. It is
read-only, photos open for 60 seconds, and each opening is written to the audit log (`admin.override`). There is no
way to open any other chat from the app; a request from the police goes to the owner and a lawyer first.
`backend/services/adminChatAccess.ts` enforces this (NB-314).

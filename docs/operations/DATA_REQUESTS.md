# Answering a personal data request

> **Last updated:** 2026-12-21 (new; audit NB-132)
> **Owner:** the founder, until a data protection officer is appointed
> **Status:** Proposed (owner to confirm). A lawyer should review it before the production clone launches.

Use this when somebody asks by email to see, correct, move, limit or delete their personal data, or objects to how
it is used. People with an account can do most of it themselves in **Privacy & Security**; the main work is for
people **without** an account (guest buyers, newsletter sign-ups) and for people who cannot sign in.

## The rule in one paragraph

Answer **free of charge** and **within 30 days of receiving the request**. That is what our Privacy Policy promises.
The GDPR says "without undue delay and in any event within one month" (Art. 12(3)); it allows two more months for
complex requests if the person is told why within the first month. The guides we found for Ethiopia's Proclamation
No. 1321/2024 give no number of days, only a "reasonable timeframe" (counsel to confirm), so one 30-day clock covers both.

## Steps

| # | Do | By |
|---|---|---|
| 1 | Add a line to the request log (below) | Day 1 |
| 2 | Reply with template A | Day 3 |
| 3 | Check it is really them (next section) | Day 7 |
| 4 | Find the data and do what was asked | Day 21 |
| 5 | Reply with template B, C or D, **only to the address you checked** | Day 30 at the latest |
| 6 | Close the line in the log | Same day |

## Check who is asking

Ask for as little as possible. Do **not** ask for an ID photo: it creates more sensitive data to protect.

- **Has an account:** ask them to sign in and use Privacy & Security, or to write from the email address of the account.
  A sender address can be forged, so send a random code **to the address on file** and ask them to reply with it.
- **Guest buyer:** send the code to the email on the order **and** ask for one detail of the order (date, business or amount).
- **Newsletter only:** a code to the address is enough.
- **A parent about a child:** the parent is the buyer on the order; check them the same way.
- **Somebody acting for another person** (lawyer, relative): ask for written permission from that person.
- Cannot be confirmed: say so, explain what would help, and send nothing about the data, not even whether it exists.

## Do what was asked

| Request | With an account | Without an account |
|---|---|---|
| Copy of the data (access, portability) | Privacy & Security → Download my data (JSON) | Queries 1 and 2 below; send the result as a file |
| Correct it | Profile and settings | Ask the business to correct the order, or correct that one field |
| Delete it | Privacy & Security → Delete account (immediate) | Queries 3 and 4 |
| Limit or object | No switch in the app: decide case by case, write the decision in the log | Same |
| Contest a moderation decision | An appeal, not a data request: `/account/standing` or `/appeal` | — |

**What stays, and why:** the order itself (product, amount, dates) for 10 years for tax records; content under an
appeal or evidence hold. The one schedule is [Privacy Policy §9](../legal/PRIVACY_POLICY.md#9-retention-schedule-the-one-schedule).
Copies in backups disappear within 14 days. Say this in the answer.

**Never delete** data that is under an evidence hold or needed for a child-safety report. Ask counsel first if a request
comes from, or is about, somebody in an open investigation, or if it asks for data about other people.

### Queries for people without an account

There is no screen for this yet. Run them in the Supabase SQL editor with the checked address in place of
`person@example.com`. Run 1 and 2 first and look at the rows. Queries 3 and 4 cannot be undone: run them inside
`BEGIN; … ROLLBACK;` first, compare the row counts with 1 and 2, then run them with `COMMIT`.

```sql
-- 1. Guest orders
SELECT id, created_at, product_title, status, total_price, currency, buyer_name, buyer_phone, buyer_email,
       delivery_address, notes, transport_details, job_details, learner_name, learner_age, learner_birth_date,
       gift_recipient_name, payment_reference, receipt_key IS NOT NULL AS has_receipt
  FROM orders WHERE buyer_id IS NULL AND LOWER(buyer_email) = LOWER('person@example.com') ORDER BY created_at;

-- 2. Newsletter sign-ups
SELECT s.title AS website, n.created_at FROM showroom_newsletter_signups n
  JOIN showrooms s ON s.id = n.showroom_id WHERE LOWER(n.email) = LOWER('person@example.com');

-- 3. Remove the person from finished guest orders. A guest order must keep an email and a phone
--    (database rule orders_buyer_identity_check), so they are replaced, not emptied.
UPDATE orders SET buyer_name = NULL, buyer_phone = 'deleted', buyer_email = 'deleted-' || id || '@deleted.invalid',
       delivery_address = NULL, notes = NULL, transport_details = NULL, job_details = NULL,
       learner_name = NULL, learner_age = NULL, learner_birth_date = NULL, gift_recipient_name = NULL
 WHERE buyer_id IS NULL AND LOWER(buyer_email) = LOWER('person@example.com')
   AND status IN ('completed', 'cancelled', 'refunded', 'payment_failed', 'expired');

-- 4. Remove newsletter sign-ups
DELETE FROM showroom_newsletter_signups WHERE LOWER(email) = LOWER('person@example.com');
```

Orders that query 1 shows but 3 leaves are still open: ask the person to finish or cancel them first. Tell the
businesses concerned to delete their own copies (exports, notebooks, their connected systems). A receipt photo stays
with the order record.

## The request log

Keep one **private** spreadsheet that only the founder can open. **Never put it in this repository**, in an issue or
in a chat: it holds personal data. Columns:

`Number · Received on · Answer due (received + 30 days) · Name and address used · What they asked · How identity was
checked, and when · What was done · What was kept, and why · Answered on · Done by`

Do not copy the person's data into the log. Delete a line 2 years after the answer (Proposed; long enough to answer a
complaint). Once a month, look for lines due within 10 days.

## Reply templates

**A. Received**

> Subject: Your data request [number]
>
> Hello, we received your request on [date] and will answer by [date + 30 days]. It is free of charge. To protect your
> data we first need to be sure it is you: please reply with the code we sent to [the address on file]. If you have an
> account, you can also download or delete your data at once under Privacy & Security.

**B. Copy of the data**

> Hello, attached is the personal data we hold about you. We use it for [purpose], it was shared with [business and
> service providers], and we keep it for [period]. You can ask us to correct or delete it.

**C. Deleted**

> Hello, on [date] we deleted [what]. We keep [what] until [when] because [reason]. Copies in our backups disappear
> within 14 days. The business you ordered from has its own copy; we asked it to delete that too.

**D. We cannot do this, or need longer**

> Hello, we [cannot do this / need until date] because [reason]. If you disagree, reply to this email. You can also
> complain to the Ethiopian Communications Authority or to the data protection authority where you live.

## Sources

- GDPR Art. 12(3) (time limit and extension), 12(5) (free of charge), 12(6) (checking identity), Art. 15 to 22:
  <https://eur-lex.europa.eu/eli/reg/2016/679/oj>
- Proclamation No. 1321/2024: [../compliance/ETHIOPIA_DATA_PROTECTION.md](../compliance/ETHIOPIA_DATA_PROTECTION.md)
  and the 5A Law Firm guide (30 March 2026) on legal500.com; the official text was not checked.

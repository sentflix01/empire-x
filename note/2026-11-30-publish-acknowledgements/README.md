# Before you publish: legal and sensitive topics (30 Nov 2026)

Owner request (29 Nov 2026): while owners build, tell them which legal and sensitive rules apply to their site, link
them to plain guidance with official sources, and have them agree and take responsibility before publishing. Owner
answers: **required to publish**, **warn while typing**, **I draft, a lawyer reviews**. English only.
Decision: `project-brain/DECISIONS.md` 2026-11-30.

**A** = no-code owner, built here. **B** = skilled developer or enterprise, planned only in
`docs/product/DEVELOPER_PLATFORM_PLAN.md` §7a "Publishing rules".

## What was built (A)

| Part | Where | Notes |
|---|---|---|
| 18 topics and risky wording, one source | `frontend-next/lib/contentRules.ts`, server copy `backend/lib/contentRules.ts` | Parity test keeps the copies equal |
| Guide pages (public) | `/guide`, `/guide/<topic>`; content in `frontend-next/lib/sellerGuide.ts` | The rule, what you must do, what Nodbusiness does, official sources; **"Draft – awaiting legal review"**, "not legal advice" |
| Confirmations stored | `backend/db/migrate108.js` (`publish_acknowledgements`) | Per business, topic and guide version, with the user |
| Publish refused until confirmed | `backend/routes/showrooms.ts`, `backend/lib/publishAcknowledgements.ts` | `409 acknowledgement_required`; a first publish is kept as a draft, a live site is not changed |
| Check and confirm API | `POST /api/businesses/:id/publish-check`, `POST /api/businesses/:id/acknowledgements` | Owner or admin only |
| "Before you publish" dialog | `components/showroom/PublishChecklistDialog.tsx` (Studio Publish, and "Publish again") | Every topic ticked, then the site publishes |
| Warnings while typing | `components/showroom/BuilderForm.tsx` | Under every text field, repeater items included; never blocks |
| Edit Business note | `views/BusinessCreate.tsx` | Rules for sensitive types (health, weight loss, alcohol, cosmetics, food, property, pharmacy) |
| Flag | `publish_acknowledgements` (on) | Off: nothing is required; warnings and guides stay |

**Topics:**
- **Always:** your responsibility.
- **From the business type:** health, weight/body/dental treatments, alcohol, cosmetics, food, property, pharmacy.
- **From the sections:** client photos, team, bookings, gift cards, offers, newsletter, payments.
- **From the data:** deposits (a service with a deposit), alcohol (the "Alcohol 18+" label).
- **From the wording:** claims, cosmetics, alcohol, tobacco.

## Browser check (`scripts/publish-check-run.mjs`, `evidence/`)

31 checks on the local stack (including the follow-up below), 0 failed, 0 page errors.

- **Studio, warnings:** typing "The No. 1 salon" warns under the field, with a link to `/guide/honest-advertising`;
  ordinary wording gets no warning.
- **Publish, dialog:** Publish gets `409` from the server and opens "Before you publish" with 4 topics for a hair
  salon: responsibility, claims (from the wording), client photos, team. Each topic has a guide link that opens in a
  new tab and shows the draft status, and the wording reminder is listed.
- **Publish, confirming:** Confirm stays disabled until all topics are ticked. The site stays a draft until then. After
  confirming, it is published, with one site (no duplicate) and 4 confirmations stored with version and owner.
- **Guide pages:** public without signing in, no sideways scroll at 375 px, official sources listed, unknown page 404.
- **Edit Business:** no note for a hair salon; Weight Loss shows its rules with guide links.

The four category audit scripts now confirm topics like an owner before publishing. Re-run in after mode, they
matched their previous after-runs:

| Script | Checks | Sites published |
|---|---|---|
| Business & Commerce | 84 | 5 of 5 |
| Health & Medical | 71 | 5 of 5 |
| Beauty & Personal Care | 110 | 5 of 5 |
| Food & Beverage | 73 | 5 of 5 |

All four had 0 page errors and no sideways scroll at 375 px.

## Follow-up fix (1 Dec 2026): "Buy Now" on salon services

The browser check showed "Buy Now" on a hair salon's service cards. A service card only said "Book" when the business
had a bookable service with the same name, and the Studio preview never looked them up. So every new salon, and every
salon on the starter plan (no booking section), offered its haircuts with the product wording "Buy Now".

- **Linked to a catalogue product:** the service card keeps "Buy Now", because it sells that product.
- **Matches a bookable service:** the card says "Book" (unchanged).
- **Any other priced service:** the card says **"Request"**. That is what the button does: the owner confirms the
  price. This applies to every category's services section.
- **Studio preview:** it loads the business's bookable services, so it shows the same "Book" visitors see; there the
  button opens nothing.
- **Code and tests:** `components/showroom/SectionRenderer.tsx`, `components/appointments/ServiceCardBook.tsx`; tests
  in `test/showroom/sectionItemPurchase.test.tsx` and `test/appointments/appointmentBooking.test.tsx`.
- **Browser check:** the salon in the Studio preview and on the live site (as a guest) shows "Request" and no "Buy Now".
  The script now has 31 checks, 0 failed.
- **Audit re-runs:** Beauty (110 checks: booking, stylists and deposits) and Business & Commerce (84 checks: Buy on
  products) are unchanged.

## Review before moving on (1 Dec 2026)

| Area | Problem | Fix | Test |
|---|---|---|---|
| Wording warnings | Our own starter content set off warnings, and with them a "claims" topic to confirm: product sizes ("Teff flour 5 kg", "Cement 50 kg"), "Best sellers" and the "Best Value" plan label in 7 categories. "Teeth whitening" and "100% cotton" would also warn | Weight wording only for weight loss ("lose 10 kg", "fat burn"). "Best sellers / value / before" are allowed. Lightening only for skin, face, body or creams. "100%" only next to a promise | Every one of the 300 starter templates is now checked: 0 warnings (`test/publish/beforeYouPublish.test.tsx`) |
| "Your website" on the business profile | Saving a live site's sections there could be refused with only a toast, and the owner had no way to confirm | It opens the same checklist and saves again | `test/profile/WebsiteSectionsPanel.test.tsx` |
| Admins | An admin could record a confirmation for the owner, and an admin's edit was asked to confirm | Only the owner can confirm (403 for admins); an admin's edit is not asked | `backend/test/db/showroomLifecycle.db.test.js` |
| Search | The public guide pages were missing from the sitemap | `/guide` and all 18 pages are listed | `test/sitemapBusinesses.test.ts` |

**Noticed, not changed:** an admin cannot change a live site's sections at all. The plan check compares the editor
with the owner, so it answers 402 "subscription required". This predates this work, and admins moderate through other
routes. Whether admins should edit site content is an owner decision.

## Tests

- **Backend:**
  - `__tests__/contentRules.test.ts`: parity, topics, wording
  - `test/db/showroomLifecycle.db.test.js`: refused publish kept as a draft, stranger 403, confirm then publish; a live
    site gaining a gallery is refused; an old guide version does not count
- **Frontend:** `test/publish/beforeYouPublish.test.tsx` covers the warnings, the dialog (needs every tick, saves, then
  publishes, and does not publish if saving fails) and the guide pages.

## For the owner

- **Legal review:** have a lawyer review every guide page (`frontend-next/lib/sellerGuide.ts`). Then remove the draft
  status, and bump a topic's `version` in both `contentRules.ts` copies wherever the substance changes, so owners
  confirm again.
- **Existing live sites:** they are asked to confirm at their next publish or section change. Whether to require it by
  a date instead is your decision.
- **Wording list:** the risky wording list is deliberately short and warns only. It can grow with the lawyer's review.

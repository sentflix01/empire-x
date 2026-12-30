# Unsplash production access — application pack (14 Dec 2026)

Owner action: apply for production access for the existing Unsplash app (ID 1159346) at
unsplash.com/oauth/applications/1159346 → **Apply for production**. Free; raises the limit from 50 to 5,000
requests an hour. The access key does not change, so no code or environment change follows approval.

## Answers to paste

**Application name:** Nodbusiness

**Website:** https://nodbusiness.vercel.app

**Description / How will you use the API?**

> Nodbusiness is a business website builder for small businesses in Ethiopia. Its Showroom Studio offers 300
> website templates, one per business type. Each template shows a few hand-picked Unsplash photos as clearly
> labelled **sample photos** so owners can see what their site could look like. Every sample photo shows
> "Sample photo" and "Photo by [photographer] on Unsplash", with links to the photographer's profile and to
> Unsplash (utm_source=nodbusiness&utm_medium=referral). Owners must replace or remove every sample photo
> before the server lets them publish, so Unsplash photos are never presented as a business's own photos.
>
> Photos are hotlinked from images.unsplash.com (we do not re-host them) and we trigger the photo's
> download_location endpoint once when a photo is chosen for the library. We use the Search endpoint only on
> our side, to choose photos for the template library (about 2,000 photos so far); end users do not call
> the API directly.

**Expected usage:** Curating and refreshing the template photo library: a few hundred search and download
requests a day while we add photos for new templates; low afterwards.

**Screenshots to upload** (this folder):

- `1-studio-overview.png` — Studio with the Coffee Shop template: the sample photo, its "Sample photo"
  label and its credit, next to the live preview.
- `2-photo-credit-1.png`, `3-photo-credit-2.png` — close-ups of the credit line ("Photo by … on Unsplash",
  both links).

Taken on the local stack with a throw-away test account (`*@example.test`); no real personal data.

## Guideline checklist

| Unsplash requirement | Where |
|---|---|
| Hotlink photos from images.unsplash.com | `components/ui/SafeImage.tsx`, `lib/samplePhotoLibrary.ts` |
| Credit photographer and Unsplash, with links and UTM | `components/showroom/PhotoField.tsx` |
| Call download_location for each photo used | `note/2026-12-11-sample-photos/scripts/ping.mjs` |
| Not named or styled like Unsplash | App name "Nodbusiness" |
| Key not public | Kept as the environment's network secret, not in Git |

## Gap found while preparing this (to fix before or soon after applying)

The credit appears in Studio next to each sample photo field, but the template **cards** (Studio step 2) and
the website **preview** show sample photos with a "Sample photos" label and no photographer credit.
Unsplash asks for attribution wherever a photo is shown, so a reviewer may ask for it there too. Proposed
fix: a small "Photos: A, B and C on Unsplash" line under each card and at the foot of the preview, built
from `samplePhotoCredits.ts`. Reversible, frontend only.

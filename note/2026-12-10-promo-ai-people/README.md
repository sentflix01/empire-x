# Promo video kit: people + the real Nodbusiness app

- **Owner's request (10 Dec 2026):** a promo video where AI-made people use the real app on their phones, with voice-over and captions, so viewers see how it is really used.
- **Owner's choices:** **free only for now**; TikTok, Reels and Telegram (9:16); Amharic voice-over with Amharic and English captions.

## Update (10 Dec 2026): the finished free video
- **Owner:** "do it all by yourself with free". There was no AI Gateway balance, and this machine has no GPU, so photo-real AI people could not be made for free.
- **Free route:** animated, **illustrated characters**, drawn and animated here by `tools/make-scenes.mjs` (SVG, Playwright, ffmpeg):
  - **Selam:** café owner, in her café.
  - **Abel:** office worker, on a minibus and at the office.
  - Each holds a phone whose green screen `compose.mjs` replaces with the real app recording.
- **Final video:** `build/nodbusiness-promo-am.mp4` (41 s, 1080×1920, Amharic and English captions, about 4 MB).
- **Label:** "Illustrated characters · real Nodbusiness app".
- **Still to do:** the voice-over is not recorded yet. Add `audio/voiceover.wav` (and optional licensed music), then run `node note/2026-12-10-promo-ai-people/tools/compose.mjs` again.
- **Photo-real AI people later:** use `prompts.md`, save the clips as `people/shotN.mp4` (they replace the illustrated ones), set `label` in `shots.json` back to "AI-generated people · real Nodbusiness app", and compose again.

To remake the illustrated shots (from `frontend-next/`):
```bash
node ../note/2026-12-10-promo-ai-people/tools/make-scenes.mjs
```

## What is ready
| Part | File(s) | Status |
|---|---|---|
| Story, storyboard and voice-over | `script.md` | Ready. The Amharic text needs a native speaker's check. |
| AI prompts per people shot | `prompts.md` | Ready to paste into any AI video tool. |
| Real app screen recordings (780×1688, phone size) | `screens/s2-studio.mp4` … `s7-notify.mp4`, with a still each | Recorded on the local stack with demo data (Selam Café, Abel). |
| Shot list and timing | `shots.json` | The single source for compose. |
| Captions | `captions/am.vtt`, `captions/en.vtt` | Written by compose, timed to the shots. |
| Draft video | `build/nodbusiness-promo-am-DRAFT.mp4` | 41 s, 1080×1920. The real app screens, captions and end card, with placeholder cards where the AI people go. |
| Fonts | `fonts/` (Noto Sans Ethiopic, Inter; SIL Open Font Licence, licences included) | Used for the Amharic and English captions. |

## What the owner does next (free)
1. **Make the six people shots** with any AI video tool's free credits, using `prompts.md`, or film real volunteers who agree to it in writing. Save them as `people/shot1.mp4` … `people/shot6.mp4`.
   - The phone screen in each clip must be **solid bright green**.
   - If the green screen isn't where `phoneScreen` in `shots.json` says, set the shot's `screenBox`.
2. **Record the voice-over** from `script.md` as `audio/voiceover.wav` (or `.mp3`/`.m4a`). Optionally add licensed music as `audio/music.mp3`.
3. **Build the final video:**
   ```bash
   node note/2026-12-10-promo-ai-people/tools/compose.mjs
   ```
   It writes `build/nodbusiness-promo-am.mp4`. Any shot without a people clip keeps its placeholder card.
4. **Watch it, then publish.** The video's caption must say the people are AI-generated. The video itself carries the label.

If a people clip moves a lot (the phone isn't steady), use a free editor with screen tracking (for example DaVinci Resolve, or CapCut's chroma key and tracking). Put the matching `screens/*.mp4` clip on the green screen there.

## Rules (from DECISIONS.md)
- **No fake customers or testimonials.** The people are labelled "AI-generated people · real Nodbusiness app" in the video (`label` in `shots.json`). Never say they are real customers.
- **No real person's face or likeness;** no real business except our own app.
- **Demo data only on the screens.** The emails are `@example.com`; the telebirr number `0900 000 000` is fictional and labelled "demo".
- **Free first:** nothing here was paid for. Paid AI generation through the Vercel AI Gateway (Veo, Kling, Seedance, Wan, HeyGen) is possible later, only if the owner approves a budget.

## How to remake the parts (developers)
Run everything on the **local stack only** (`bash note/2026-11-05-international-audit/scripts/local-stack.sh up`, then `source ~/.nodbusiness-local/env.sh`), from `frontend-next/`, with `PROMO_CHROMIUM` pointing to Chromium if Playwright's own browser isn't found:

1. **Café illustrations** (`backend/uploads/promo-kit/`, not in Git):
   ```bash
   node ../note/2026-12-10-promo-ai-people/tools/make-images.mjs
   ```
2. **Screen recordings** (seeds Selam and Abel, records and cleans up):
   ```bash
   node ../note/2026-12-10-promo-ai-people/tools/record-screens.mjs ../note/2026-12-10-promo-ai-people/screens
   ```
3. **Draft frames** (placeholders and the end card):
   ```bash
   node ../note/2026-12-10-promo-ai-people/tools/make-frames.mjs
   ```
4. **Draft or final video:**
   ```bash
   node ../note/2026-12-10-promo-ai-people/tools/compose.mjs --draft
   ```

**Notes:**
- The recorder hides the help, AI and developer bubbles and the notification prompt, as a real phone wouldn't show them.
- Next.js refuses to optimise images from `localhost`, so locally uploaded photos would not show. The recorder answers those image requests with the original file. On production, photos come from HTTPS storage and are optimised normally.
- Recording uses Chromium's screencast and the system ffmpeg, because Playwright's own video add-on isn't installed here.

## On the landing page

The finished video also plays on the landing page, as the third "Watch" row
("See it in action: Selam Café"). The web copies live in
`frontend-next/public/promo/story-*-v1.*`. To update them after a new render:

```bash
cd note/2026-12-10-promo-ai-people
for s in 480x854 720x1280; do
  ffmpeg -y -i build/nodbusiness-promo-am.mp4 -an -vf scale=${s/x/:} -c:v libx264 -crf 26 -preset slow -movflags +faststart ../../frontend-next/public/promo/story-$s-v1.mp4
  ffmpeg -y -ss 3 -i build/nodbusiness-promo-am.mp4 -frames:v 1 -vf scale=${s/x/:} ../../frontend-next/public/promo/story-$s-v1-poster.webp
done
```

Bump `v1` to `v2` (file names and `lib/promoAssets.ts`) when the video changes, so browsers do not keep the old copy.

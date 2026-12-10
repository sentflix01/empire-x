# Promo script and storyboard: Selam Café (≈41 s, 9:16)

- **Story:** one real loop of Nodbusiness, from building a website to getting paid. A café owner builds her site and posts an offer. A customer sees it, reacts and orders, and she gets the order.
- **People:** illustrated characters in the finished free video (`tools/make-scenes.mjs`), labelled "Illustrated characters · real Nodbusiness app". Photo-real AI-made people can replace them later, labelled "AI-generated people". Either way, they are never presented as real customers.
- **Everything on the phone screens** is the real app, recorded from the local stack with demo data (`screens/`).
- **Settings:** platforms TikTok, Instagram Reels, Telegram; 1080×1920, 30 fps. Language: Amharic voice-over, Amharic and English captions (burned in, and as `captions/am.vtt` and `captions/en.vtt`).

> The Amharic lines need a check by a native speaker before publishing (wording and tone).

| # | Time | AI people shot (camera and action) | On the phone (real app) | Amharic voice-over and caption | English caption |
|---|---|---|---|---|---|
| 1 | 0:00–0:06 | Medium shot, morning light. **Selam** (30s, café owner) behind her counter in Bole. She holds her phone, types, and smiles. | `s2-studio`: Studio, typing "The best macchiato in Bole ☕"; the preview updates. | ሰላም የካፌዋን ድረ-ገጽ በደቂቃዎች ታዘጋጃለች። | Selam builds her café's website in minutes. |
| 2 | 0:06–0:13 | Close-up: two macchiatos on the counter. Selam takes a photo, then posts from her phone. | `s3-offer`: she types "Today at Selam Café: 2 macchiatos for 80 ETB", adds the photo and posts. | የዛሬውን ቅናሽ በፎቶ ትለጥፋለች። | She posts today's offer with a photo. |
| 3 | 0:13–0:17.5 | **Abel** (20s, office worker) on a minibus in Addis scrolls his phone, then stops and looks interested. | `s4-feed`: his home feed shows Selam's offer post. | አቤል ቅናሹን በመነሻ ገጹ ላይ ያያል። | Abel sees it on his home feed. |
| 4 | 0:17.5–0:22.5 | Close-up of Abel's thumb on the phone; he smiles. | `s5-react`: he taps the reaction button, the emojis pop up, and he picks 👏. | በአንድ ንክኪ ምላሽ ይሰጣል። | He reacts with one tap. |
| 5 | 0:22.5–0:31.5 | Abel, now at the office desk, orders on his phone and nods. | `s6-order`: Selam Café menu, Order Macchiato, quantity 2, the café's telebirr details, Place order · 90 ETB, Order placed. | ሁለት ማኪያቶ ያዛል፤ ክፍያውን በቀጥታ ለካፌው ይከፍላል። | He orders two macchiatos and pays the café directly. |
| 6 | 0:31.5–0:37 | Selam's phone buzzes on the counter. She reads it, smiles, and starts the espresso machine. | `s7-notify`: the bell shows 2; Notifications: "New order: Macchiato" and "Abel Girma reacted 👏". | ሰላም አዲሱን ትዕዛዝ ወዲያውኑ ታያለች። | Selam sees the new order right away. |
| 7 | 0:37–0:41 | End card (no people). | — | ይገንቡ። ያጋሩ። ይሽጡ። · Nodbusiness — free to start | Build it. Share it. Sell it. |

## Voice-over (Amharic, read at a calm pace, ≈35 s)
1. ሰላም የካፌዋን ድረ-ገጽ በደቂቃዎች ታዘጋጃለች።
2. የዛሬውን ቅናሽ በፎቶ ትለጥፋለች።
3. አቤል ቅናሹን በመነሻ ገጹ ላይ ያያል።
4. በአንድ ንክኪ ምላሽ ይሰጣል።
5. ሁለት ማኪያቶ ያዛል፤ ክፍያውን በቀጥታ ለካፌው ይከፍላል።
6. ሰላም አዲሱን ትዕዛዝ ወዲያውኑ ታያለች።
7. ኖድቢዝነስ — ይገንቡ። ያጋሩ። ይሽጡ። በነጻ ይጀምሩ።

Record it as `audio/voiceover.wav` (or `.mp3`/`.m4a`). Time each line to its shot: the times above, or `captions/am.vtt`.

## Music
Optional: a royalty-free track you have the right to use, saved as `audio/music.mp3`. It plays quietly under the voice-over.

## What the timing and text come from
`shots.json` holds all of it: which recording, where it starts, its length and speed, the captions, and the AI prompt summary. Change it there, then run `tools/compose.mjs` again.

# AI prompts for the people shots

One prompt per shot, ready to paste into a text-to-video or image-to-video tool (for example Google Veo, Kling, Seedance, Wan, Runway, Pika, HeyGen). Free credits on these tools change often, so check each tool's current free tier. The owner chose **free only** for now: nothing here has been generated or paid for.

## Rules for every shot
- **Phone screen: solid, flat, bright green (#00FF00).** Keep it evenly lit, with no reflections, no glare and no fingers covering it if possible. `tools/compose.mjs` replaces the green with the real app recording.
- **Frame:** vertical 9:16, 1080×1920 (or 720×1280), 24–30 fps, 5–8 s.
- **Camera:** handheld but steady. The phone screen faces the camera and stays roughly in the same place for the whole clip. A screen that moves a lot cannot be replaced by the simple compositor. Use an editor with tracking for those, as the README explains.
- **People:** AI-made, fictional Ethiopian adults. Never the face or likeness of a real person.
- **Setting:** Addis Ababa, warm natural light, modern but everyday, nothing luxurious.
- **Negative prompt (add to every shot):** `text on screen, logos, watermark, garbled letters, extra fingers, deformed hands, distorted face, phone screen showing an app, reflections on screen, cartoon, 3D render`.

After generating, measure where the green screen is in the clip (x, y, width, height in the 1080×1920 frame). If it isn't at the default (`phoneScreen` in `shots.json`: x 238, y 300, 604×1308), put the numbers in that shot's `"screenBox"`.

---

### Shot 1: Selam edits her website (6 s)
> Vertical 9:16 video, morning light through a café window in Bole, Addis Ababa. A friendly Ethiopian woman in her early 30s, café owner, wearing a simple apron, stands behind a wooden counter with an espresso machine and coffee cups behind her. She holds a smartphone upright in front of her chest with the screen facing the camera, the phone screen is solid flat bright green (#00FF00), she types with her thumb, looks at the screen and smiles proudly. Medium shot, handheld, shallow depth of field, realistic, natural colours.

### Shot 2: Selam posts today's offer (7 s)
> Vertical 9:16 video, same café counter in Addis Ababa, morning. Close-up of two macchiatos in small glass cups on the wooden counter, then the same Ethiopian woman café owner lifts her smartphone, the screen facing the camera and solid flat bright green (#00FF00), she taps it and smiles. Warm light, realistic, handheld, shallow depth of field.

### Shot 3: Abel sees the offer (4.5 s)
> Vertical 9:16 video inside a blue-and-white minibus taxi in Addis Ababa, daytime. A young Ethiopian man in his mid 20s in a neat shirt, office worker, sits by the window holding a smartphone upright with the screen facing the camera, the phone screen is solid flat bright green (#00FF00). He scrolls with his thumb, then stops and raises his eyebrows, interested. Realistic, natural light, slight handheld motion.

### Shot 4: Abel reacts (5 s)
> Vertical 9:16 close-up of a young Ethiopian man's hand holding a smartphone, screen facing the camera, solid flat bright green (#00FF00). His thumb taps near the bottom of the screen; in the background, softly out of focus, he smiles. Daylight, realistic, steady handheld.

### Shot 5: Abel orders (9 s)
> Vertical 9:16 video in a bright small office in Addis Ababa. The same young Ethiopian man sits at a desk with a laptop and holds his smartphone upright, screen facing the camera, solid flat bright green (#00FF00). He taps a few times, nods and smiles. Realistic, natural light, medium close-up, steady.

### Shot 6: Selam gets the order (5.5 s)
> Vertical 9:16 video, the same café in Bole. A smartphone lies face up on the wooden counter, then the Ethiopian woman café owner picks it up and holds it upright with the screen facing the camera, solid flat bright green (#00FF00). She reads it, smiles, and turns towards the espresso machine. Warm morning light, realistic, handheld.

---

## Tip: image-to-video for the same faces in every shot
Make one still of Selam and one of Abel first (any free image tool), then use **image-to-video** with these prompts. The same person then appears in every shot. They must still be AI-made, not real people.

# Template sample photos (11 Dec 2026)

Every one of the 300 Showroom Studio types (10 categories × 30, each with a Starter and a Premium sample) now
shows matching example photos from Unsplash: a top-of-page photo for every type, and About, gallery and item
photos where a matching photo was found. Decision: `project-brain/DECISIONS.md` 2026-12-11 (sample photos).

## Rules followed

- Every address is `https://images.unsplash.com/…` (the photo's `urls.raw` with its `ixid`) plus
  `&auto=format&fit=crop&w=<w>&q=80&nb-sample=1`; widths 1600 (top of page), 1200 (About, gallery), 800 (items).
- The server refuses to publish while one is left (`409 sample_photos`); Studio labels each one "Sample photo"
  and credits the photographer (`frontend-next/lib/samplePhotoCredits.ts`).
- Since 14 Dec 2026 the template cards (a line under each card, for the photos the card shows) and the foot of
  Studio's website preview credit the sample photos too: "Photos: A and B on Unsplash."
  (`components/showroom/SamplePhotoCreditLine.tsx`).
- Each photo was viewed on a contact sheet (and the uncertain ones again, larger) before it was chosen: no logos,
  text or watermarks; no recognisable person as the subject (hands, backs and small figures only); Team photos
  are left empty. Ethiopian or East African context was preferred, but accuracy came first.
- A photo is used at most once per type. Galleries hold 3 or 6 photos (the grid has 3 columns).
- About and gallery photos go only into samples that show those sections (see "Found in the local-stack check").

## How it is built

- `scripts/us.py` — cached Unsplash search (30 per page, `content_filter=high`, `Accept-Version: v1`) and a
  numbered contact sheet; the key is the environment's network secret, never in Git or the scripts.
- `scripts/look.py` — larger previews of chosen photos.
- `scripts/picks.py` — **the source of truth**: per type, `hero`, `about`, `gallery` and `items` as
  `search-slug#index`.
- `scripts/gen.py` — writes `frontend-next/lib/samplePhotoLibrary.ts` (photos as data, from `lib.tail.ts`) and
  `samplePhotoCredits.ts`; it fails on a photo used twice in one type.
  Run: `cd frontend-next && S=<cache folder> python3 -I ../note/2026-12-11-sample-photos/scripts/gen.py`.
  It also merges the later item photos in `scripts/picks_added.py` (records in `added_photos.json`, see "Item
  photos added"), so a full rebuild keeps them; the one-photo-per-type check covers both.
- `scripts/review.py` — searches, contact sheets of unused photos, large views with the photographer's details, and
  enlarged parts for checking text, number plates and faces. `scripts/apply_batch.py` — adds a batch of gallery and
  About replacements to `picks_added.py` and `added_photos.json`; run `add_items.py` after it.
- `scripts/ping.py` — calls each chosen photo's `download_location` once (Unsplash's rule), paced under the
  hourly limit.

## Tenth review (11 Dec 2026)

Two reviewers looked at every visible sample photo. 43 flagged photos were fixed: wrong subject (for example
onions shown as grain sacks, maize as round seeds, layer feed as eggs), a face or children as the subject, or a
readable brand (In-N-Out, Wahl, Mobil 1, Steinway, Komatsu, PODS and others). Each replacement was viewed at full
size first. Two items now have no photo because no correct, brand-free photo was found: Barber Supply "Clipper
blades" and Teff Farming "Teff by the kg" (searches returned none, or only spices or other grains).

## Totals

- 300 of 300 types have a top-of-page photo; 1,912 different photos; 2,247 photo places filled across types.
  After the item batches below (14 Dec 2026): 2,057 different photos.
- Tests: `frontend-next/test/business/samplePhotoLibrary.test.ts` (marked, credited, from images.unsplash.com,
  each item photo matches a real item, samples cannot be published, no hidden About or gallery photo) and
  `frontend-next/test/showroom/samplePhotos.test.tsx`.

## Download pings

Unsplash asks for one `download_location` call per chosen photo. The photo session reported on 14 Dec 2026 that
all 1,912 have been sent; its log is `pinged.txt` in that session's cache folder, which is not in Git, so this
repository cannot confirm it. Photos added or replaced later need their own ping: run `scripts/ping.py`, which
resumes from its log. If the cache folder is lost, rebuild the queue from the committed library with
`S=<cache folder> python3 -I scripts/rebuild_pings.py` (run from the repo root), then run `ping.py`; without
`pinged.txt` every photo is pinged again, which is harmless. Production access (5,000 requests an hour instead of
the demo key's 50) is still recommended before more photos are added.

## Item photos added (14 Dec 2026)

The feed-style template cards (DECISIONS 2026-12-14) show each sample's first items as a photo strip, which made
the items without a photo easy to see: 222 items across 147 types in the strip, 240 across 153 types on the
sites. Placeholder items ("Add a frame", "Add a service" and similar) and offer tiles get no photo on purpose.

The search cache that `picks.py` refers to is not in Git, so `gen.py` cannot rebuild the library here. New item
photos are therefore added without it:

- `added_photos.json` — the record of each added photo (image address with its `ixid`, photographer, download
  link, and the search it came from). No keys or personal data.
- `scripts/picks_added.py` — `A[type][sample item name] = "id:<photo id>"`.
  Since batch 18 it also holds `H[type] = "id:<photo id>"`, a hero (top of page) photo that replaces the hero
  in `picks.py`; the `picks.py` value is kept as the record of the first pick. `add_items.py` applies `H` with
  the same checks, and `gen.py` merges it when the whole library is rebuilt.
  Since batch 22 it also holds `B[type] = "id:<photo id>"`, an About photo that replaces the About photo in
  `picks.py` in the same way (same checks, same record-keeping, also merged by `gen.py`).
  Since batch 47 it also holds `G[type] = {old photo id: "id:<photo id>"}`, a gallery photo replaced in the
  same position (same checks; `add_items.py` applies it and `gen.py` merges it on a full rebuild).
  Since batch 68 it also holds `D[type] = [sample item name]`, an Unsplash item photo removed so that a clearer
  Wikimedia Commons or Flickr photo in `picks_commons.py` shows instead (DECISIONS 2026-12-21). `add_items.py`
  removes it and skips any `A` entry for it, and `gen.py` removes it on a full rebuild; run `commons_add.py` after.
- `scripts/add_items.py` — adds them to `samplePhotoLibrary.ts` and `samplePhotoCredits.ts` in place, and writes
  `$S/pings.json` for `ping.py`. It stops without changing anything if a type is unknown, an address is not a
  plain photo address, or a photo would be used twice in one type; running it again changes nothing. Run from the
  repo root: `S=<cache folder> python3 -I note/2026-12-11-sample-photos/scripts/add_items.py`.

The same rules apply as above: each photo was viewed on a contact sheet and, where unsure, larger; brand labels,
readable text and faces were rejected. The demo key allows 50 searches an hour, so this runs in batches.

- Batch 1 (45 searches): 82 item photos for 63 types (for example the Netela scarf, Ethiopian shiro, the Medical
  Waste collection bags, Dermatology, Travel Insurance, the Supermarket's cooking oil and milk). Rejected after
  viewing: every camera, car battery, flour bag and call-centre headset photo (readable brands), the wooden-cross
  and krar searches (wrong object), and several dishes that were not Ethiopian.
- Batch 2 (49 searches): 32 item photos for 30 types, 28 of them new photos (for example korarima, mangoes,
  kibe butter, a family tukul in the highlands, an endemic-bird trip, the Bike Tour's city ride, electrical
  installation, business cards, chef knives, takeaway boxes, contact lenses and a dental filling). Rejected after
  viewing: injera (the search returned injection pens), teff, Axum, Simien, Lake Tana (a soft-drink logo),
  tukul (Himalayan huts), minced meat, cement bags, facial steamers (no results), henna powder, a minibus (maker
  logo), a taekwondo class (shop signs; it was tai chi), the electronic keyboard (model name), children's
  faces for "Kids haircut" (the photo used shows the back of the head), and five picks already used in their type.
- Totals after batch 2: 114 items, 88 types, 2,005 different photos in the library. `add_items.py` now adds to
  the ping queue instead of replacing it.
- Batch 3 (70 searches): 56 item photos, 52 of them new photos (for example a maternity dress, a blender,
  electronics and bicycle repair, a picture book, sesame, a rice sack, a prefab house, tile fitting, shoe
  insoles, a walking safari, an airport minibus for a guesthouse pickup, a market photo tour, a wig on a stand,
  a brow touch-up with gloved hands, henna powder, creamy white honey and plain flour sacks). Rejected after
  viewing: convenience-shop goods, gutter and septic trucks, road signs and copyright images (readable brands or
  signs), parenting photos (faces), teff, nail clipping, the krar, Axum, Lake Tana, clipper blades and a camp
  bed (no usable result), cement sacks (look like sandbags), a barber cape (skull print), an injera platter
  (film-edge text), jar labels on the white-honey photos, and two picks already used in their type.
- Totals after batch 3: 169 items, 123 types, 2,057 different photos in the library.
- Batch 4 (15 Dec 2026, 27 searches with new wording, while Openverse's daily limit was used up): 12 item
  photos, all new: cement sacks in a store (the worker's face hidden by the sack), a soapy sponge on a car
  mirror (wash kit), a mechanic's hands in an engine bay (fitting), a magnifier over a mole (mole check), a
  child's hands with wooden blocks (occupational therapy visit), gloves being put on (medical-waste staff
  briefing), a filled bread roll (Ertib), a fan of colour swatches (brand book), a headset, phone and laptop
  (outbound calls), a desk lamp at night (after-hours answering), plain amber bottles (dewormer) and waxing
  supplies (full leg wax). Rejected after viewing: every camera and camera bag (brand names on lenses and
  bags), shop shelves and water bottles (brand labels), septic trucks and a karate belt (company names, logos),
  a first-aid bag (readable product label), barbers and a steam facial (recognisable faces), a wax warmer
  (brand script), a toddler puzzle (readable words), a "camp bed" that was a truck with a number plate, and the
  headset first chosen for outbound calls (already the Call Center's About photo).
- Totals after batch 4: 218 items with a sample photo (181 Unsplash, 37 Commons and Flickr), 2,067 different
  Unsplash photos in the library.
- Batch 5 (15 Dec 2026, 9 more searches with new wording): 2 item photos: gloved hands pressing a plain wax strip
  on a client's arm (underarm wax) and a white steam nozzle with no label (facial steamer). Rejected after
  viewing: a minibus interior (red lettering on the window), a book shown with readable text (parent guidance),
  dogs with bottles (not a wound spray), folding beds that were not camp beds, and hands fitting hair extensions
  (already a Hair Extensions photo). No results for a barber cape seen from behind or a taekwondo dobok.
- Totals after batch 5: 220 items with a sample photo (183 Unsplash, 37 Commons and Flickr), 2,069 different
  Unsplash photos in the library.
- Batch 6 (15 Dec 2026, 24 searches with new wording): 6 item photos: a person's hands filling a cup at a water
  dispenser (office supply), barbers at work with clients in striped capes seen from behind (barber cape), the
  side of an orange sewer-vacuum truck with no lettering (emergency septic emptying), a small white-and-blue bus on
  an empty road, number plate too small to read (minibus with driver), a stethoscope, pill box, thermometer and
  plasters on white (travel medical cover), and a martial-arts class on a beach at sunset, faces small and
  backlit (Taekwondo; the uniforms are karate-style, so a real dobok photo should replace it when one is found).
  Two of the six were already in the library for other types. Rejected after viewing: camera bodies and kits
  (Canon, Fujifilm, RED and other brand names, lens markings), a belt with the M2W logo, every gas-station shop
  (brand signs), a child's drawing with a name on it, a military tent cot (stencilled text), a truck bed with a
  number plate, a hair-colour session (not extension removal) and a salon flat-lay (business cards).
- Totals after batch 6: 226 items with a sample photo (189 Unsplash, 37 Commons and Flickr), 2,073 different
  Unsplash photos in the library.
- Batch 7 (15 Dec 2026, 18 searches with new wording): 2 item photos: a bed inside a safari tent with the desert
  outside, a guest small and far away in the doorway (Desert Camp "Camp bed"), and a plain clear spray bottle
  with no label (Vet Pharmacy "Wound spray"). Rejected after viewing: every camera body and kit (brand names),
  convenience stores and kiosks (signs and product brands), a speech-therapy session (clear faces and a
  Post-it logo), braiding and extension photos (faces, or braiding rather than removal).
- Totals after batch 7: 228 items with a sample photo (191 Unsplash, 37 Commons and Flickr), 2,075 different
  Unsplash photos in the library.
- Batch 8 (15 Dec 2026, the last 4 searches of the hour): 1 item photo: hands taking a clip-in hair piece out at
  the hairline, only the forehead visible (Hair Extensions "Extension removal"; the photographer's own description
  is "Clip on hair"). Rejected after viewing: every camera bag and kit (RED, Canon, Nikon, Yongnuo and Herschel
  names), a counselling scene with a wine glass and a classroom with a face at the edge (Speech Therapy), and
  fuel-station shops (shop and brand signs).
- Totals after batch 8: 229 items with a sample photo (192 Unsplash, 37 Commons and Flickr), 2,076 different
  Unsplash photos in the library.
- Batch 9 (15 Dec 2026, 22 searches with new wording): 3 item photos: the dark top plate of a camera, dials and
  hot shoe only, no brand or model name (Camera Rental "Camera body"); a camera on a tripod beside a camera
  backpack at sunset, no readable brand (Camera Rental "Wedding shoot kit"; an outdoor shoot kit rather than a
  wedding scene); and a consultation seen as hands only, a professional with a clipboard facing a client
  (Speech Therapy "Parent guidance session"; the client holds a tissue, so the owner may want a calmer photo).
  Rejected after viewing: every other camera body, bag and kit (Sony, Sigma, Panasonic, Zenit, Nikon, Canon,
  Samsung, Manfrotto, Incase, Tamron names), therapy and family scenes with clear faces, and every shop and
  fuel-station shop (brand signs or product labels: Leonco Express, Banca Junior, Coca-Cola, Tropicana, Advance
  Auto Parts).
- Totals after batch 9: 232 items with a sample photo (195 Unsplash, 37 Commons and Flickr), 2,079 different
  Unsplash photos in the library.
- Batch 10 (15 Dec 2026, 16 searches for the last item): 1 item photo: an out-of-focus shop interior with drink
  fridges and an aisle, no readable text (Gas Station "Shop"). A placeholder only: it is blurred and has a red
  light leak, so it is the first photo to replace with the owner's own photo of a local fuel-station shop.
  Rejected after viewing: every sharp shop, kiosk and fuel-station shop (Arashi, Shell, Pringles, Extra, Sweets
  and other signs or labels) and Addis Ababa street and market scenes (recognisable people, not a shop).
- Totals after batch 10: 233 items with a sample photo (196 Unsplash, 37 Commons and Flickr), 2,080 different
  Unsplash photos in the library. Every named item now has a sample photo; the "Add a ..." placeholder items stay
  without one on purpose.
- Batch 11 (15 Dec 2026, 13 searches): replaced the four weakest fits after viewing each at full size.
  Gas Station "Shop": a sharp small-shop aisle with packed shelves (labels too small to read) replaces the blurred
  placeholder. Speech Therapy "Parent guidance session": two people at a desk, hands only, one filling in a form,
  replaces the photo of a client holding a tissue. Camera Rental "Wedding shoot kit": a photographer, seen from
  behind, shooting a bride and groom (out of focus, no readable brand) replaces the outdoor kit. Sports Academy
  "Taekwondo": a silhouette of a high side kick at dusk (no uniform, no face) replaces the karate-style class.
  Rejected after viewing: Leica, Canon and Godox marks on wedding cameras and flashes, 76 and HP fuel-station
  signs, a sharp flying kick and an outdoor pair kick (recognisable faces), belts and gis with brand patches
  (BJJ), and brand-labelled snack shelves. The replaced photos stay in the photo map (keep everything) but are
  no longer used by any template.
- Totals after batch 11: still 233 items with a sample photo (196 Unsplash, 37 Commons and Flickr); 2,084
  Unsplash photos in the library, 4 of them now unused.
- Batch 12 (15 Dec 2026, 8 searches): a review of all 196 Unsplash item photos on contact sheets found 8 more
  weak fits. 4 replaced after viewing each at full size: Beverage Distributor "Juice (case of 12)" (three juice
  bottles with blank labels and cut fruit, replacing a 3D render), Bird Watching "Endemics trip" (a woodland
  kingfisher, an East African bird, replacing a landscape with no bird in it), Cultural Guide "Private guiding"
  (two hikers in silhouette, one pointing out the view, replacing huts with no guide; Eco-Lodge "Family tukul"
  keeps the huts photo) and Religious Products "Baptism gift set" (a gold cross necklace in a gift box,
  replacing an empty box). Rejected after viewing: a field guide with readable text and owl illustrations,
  a lilac-breasted roller and a bee-eater (already used in Bird Watching), and an unlabelled jerry can (no
  better than the foam photo for car shampoo). Still weak, no better photo found: Car Care Products "Car shampoo
  1 L" (foam close-up), Ice Supply "Block ice" (rendered cube) and Printing & Branding / Printing & Design
  "Roll-up banner" (a large-format printer, not a stand).
- Totals after batch 12: still 233 items with a sample photo; 2,088 Unsplash photos in the library, 8 of them
  now unused.
- Batch 13 (15 Dec 2026, 5 searches): a review of the Commons and Flickr item photos (the Flickr thumbnails and
  2 Commons thumbnails loaded; Wikimedia refused the rest of the quick thumbnail requests, so those were not
  re-checked) found 2 weak fits, both replaced by Unsplash photos after viewing them at full size: Container Sales
  "Fitting" (a yellow container converted into a building with fitted windows, replacing a 3D render) and Pet
  Shop "Nail clipping" (a clipper trimming a claw, replacing a paw under a blanket). Their Flickr records stay in
  commons_photos.json; the two lines in picks_commons.py are commented out, not deleted. New searches for car
  shampoo, roll-up banners (trade show booths) and block ice found nothing better (car brands and number plates,
  3D renders, glaciers).
- Totals after batch 13: 233 items with a sample photo (198 Unsplash, 35 Commons and Flickr); 2,090 Unsplash
  photos in the library, 8 of them unused.
- Batch 14 (15 Dec 2026, 1 search): Barber Supply "Clipper blades" (an old hand-operated clipper from Commons)
  replaced by a sharp close-up of clipper blade teeth (Unsplash, no text or brand). The Commons record stays in
  commons_photos.json and its pick is commented out. Wikimedia still refused most quick thumbnail requests, so
  the other Commons photos were not re-checked in this round; they were viewed when first chosen.
- Totals after batch 14: 233 items with a sample photo (199 Unsplash, 34 Commons and Flickr); 2,091 Unsplash
  photos in the library, 8 of them unused.
- Batch 15 (15 Dec 2026, 8 searches): Printing & Branding "Roll-up banner" and Printing & Design "Banner and
  roll-up" now show a blank upright banner stand (a clean 3D render, no text) instead of a large-format printer.
  New wordings for the other weak fits found nothing usable: unlabelled soap bottles (a water flask, not a
  product bottle), ice factories (smokestacks and logos), a sign-free taekwondo class (all kickboxing with
  branded gear or clear faces, or children's faces), car-care bottles (all branded) and convenience-store
  counters (shop signs).
- Totals after batch 15: 233 items with a sample photo (199 Unsplash, 34 Commons and Flickr); 2,092 Unsplash
  photos in the library, 9 of them unused.
- Batch 16 (15 Dec 2026, Openverse, no Unsplash searches): Sports Academy "Taekwondo" now shows five people in
  white doboks doing synchronised high kicks on a stage ("Taekwondo performance by K-Tigers", KOREA.NET, Flickr,
  CC BY-SA 2.0, viewed at full size: faces small and dark, no text) instead of an Unsplash silhouette kick. The
  Unsplash pick is commented out in `picks_added.py` and its record kept; its photo stays in the library, unused.
- Totals after batch 16: 233 items with a sample photo (198 Unsplash, 35 Commons and Flickr); 2,092 Unsplash
  photos in the library, 10 of them unused.
- Batch 17 (15 Dec 2026, 7 searches): Ice Supply "Block ice" now shows a real photographed block of clear ice
  on snow (REGINE THOLEN, Unsplash) instead of a rendered cube. The old pick is kept as a comment in
  `picks_added.py`. Other wordings found nothing usable: fuel-station shops (brand signage: TotalEnergies,
  "bonjour", "EASY JOY", "Arashi"), car-wash bucket and mitt (no plain shampoo bottle; one labelled bottle) and
  pull-up banners at exhibitions (posters with readable text).
- Totals after batch 17: 233 items with a sample photo (198 Unsplash, 35 Commons and Flickr); 2,093 Unsplash
  photos in the library, 11 of them unused.
- Hero review (15 Dec 2026): all 300 hero photos were viewed on contact sheets. Weak: Agri Training (beehives,
  the same photo as Beekeeping), Dairy Processing (a cow in a field), Feed Mill (a small truck on a road),
  Flooring Install (a blank marble corner), Medical Waste (a hospital corridor), License Assistance (a road
  through a windscreen); and the same hero photo on two types, so the two template cards look alike: Meal Prep
  Service and Weight Loss, Camera Rental and Photography Class, Online Learning and Virtual Assistant.
- Batch 18 (15 Dec 2026, 8 searches): three hero photos replaced through the new `H` table. Flooring Install:
  a plank and a circular saw on a plywood subfloor (Yuika Takamura). Virtual Assistant: a laptop showing a
  calendar (Pauline Bernard). Weight Loss: a plate with a few peas, a fork and a measuring tape (Elena Leya).
  Viewed at full size: no logos, readable text or people. Rejected: a photo studio class (the model is a clear,
  recognisable subject), a feed mill (a readable farm sign), and nothing usable for dairy processing, medical
  waste or farmer training. Still weak: Agri Training, Dairy Processing, Feed Mill, Medical Waste, License
  Assistance, and Camera Rental and Photography Class sharing a hero.
- Totals after batch 18: 2,096 Unsplash photos in the library (the three replaced heroes stay in it; Meal Prep
  Service and Online Learning still use theirs, Flooring Install's old hero is now unused).
- Batch 19 (15 Dec 2026, 6 searches): two more heroes through `H`. Dairy Processing: cheese vats and moulds in
  a dairy, the workers seen from behind (Caroline Roose). Feed Mill: sacks of feed pellets (Rafael Peier). Viewed
  at full size: no logos, readable text or recognisable faces. Rejected: women farmers in a field (clear faces as
  the subject), a biohazard bin (a readable brand), a cup-making machine (not dairy), and only single cameras for
  a photography class. Still weak: Agri Training (beehives), Medical Waste (a hospital corridor), License
  Assistance (a road through a windscreen), and Camera Rental and Photography Class sharing a hero.
- Totals after batch 19: 2,098 Unsplash photos in the library.
- Batch 20 (16 Dec 2026, 4 Unsplash searches, plus Openverse/Flickr searches for the other weak heroes):
  Photography Class gets its own hero through `H`, so it no longer shares Camera Rental's: two people adjusting
  film cameras, hands and shirts only (Phuong Nguyen). Viewed at full size: no faces; the only mark is a faint,
  rotated model name on the camera's top plate that is barely readable even when enlarged. Rejected: a group
  with long lenses (a readable "Canon" strap and a face in profile), a group of young people outdoors (a clear
  smiling face, no cameras), and hands on cameras showing "SONY" or "FUJINON". For Agri Training and Medical
  Waste the Openverse/Flickr candidates (an extension worker with farmers, a medical-waste site with a soldier)
  show clear faces; no free License Assistance photo fits better than the current one. Still weak: Agri
  Training (beehives), Medical Waste (a hospital corridor) and License Assistance (a road through a
  windscreen).
- Totals after batch 20: 2,099 Unsplash photos in the library.
- Batch 21 (16 Dec 2026, 7 searches): two more heroes through `H`. Agri Training: farmers bent over a tool in a
  field, faces hidden or looking down (EqualStock), instead of beehives that repeated Beekeeping. Medical Waste: a
  used syringe and swabs in a disposable kidney dish (Mat Napo), instead of an empty hospital corridor. Viewed at
  full size: no logos, readable text or recognisable faces. Rejected: farmers seated in a circle (clear faces), a
  pile of syringes and vials (readable drug and brand labels), an autoclave bag ("BIOHAZARD" text), and for
  License Assistance, hands on steering wheels (the logo-free ones are already Driving School item photos, so the
  two templates would look alike), papers in a car (readable ticket text) and a hand-over that is a branded
  lighter, not a key. Still weak: License Assistance (a road through a windscreen).
- Totals after batch 21: 2,101 Unsplash photos in the library.
- About review (16 Dec 2026): all 300 About photos were viewed on contact sheets, and the library was checked
  for photos shared between types. Eight About photos were each used by two types (Body Sculpting and Resort &
  Spa, Container Sales and Prefab Buildings, Culinary School and Weight Loss, Farm Software and Organic
  Certification, Immigration and Visa Service, Medical Clinic and Medical Tourism, Metal Fabrication and
  Vocational Training, Security Consulting and Security Services), and one hero (Coffee Farm and Coffee Tour).
  Weak About photos noted for later: Cooking Classes and Permanent Makeup (a clear face as the subject),
  Cleaning Services and Notary Public (a readable brand or name), Adult Literacy (dictionary text), Flooring
  Install (wall tiles, not a floor).
- Batch 22 (16 Dec 2026, 9 searches): the new `B` table for About photos. Coffee Tour hero: hands pounding coffee
  in a wooden mortar (Taylor Flowe), instead of Coffee Farm's hero. Organic Certification About: a farmer
  kneeling to check his crop, face turned away (Muhammad Sohail Arif Moeeni). Weight Loss About: a bowl of mixed
  salad (Jonathan Ybema). Viewed at full size: no logos, readable text or recognisable faces. Rejected: hospital
  beds with a readable bed brand, a meeting room with a company logo and clear faces, a prefab house next to a
  branded digger and one wrapped in branded sheathing, an open passport showing part of its number, a workshop
  with readable signs, a resort pool (Resort & Spa's hero is already a pool), and photos already in another
  type's gallery (Oncology Center, Vegan Restaurant). Still shared: six About photos (all the pairs above except
  Farm Software / Organic Certification and Culinary School / Weight Loss).
- Totals after batch 22: 2,104 Unsplash photos in the library.
- Batch 23 (16 Dec 2026, 6 searches): three more About photos through `B`, so these types no longer share one.
  Medical Tourism: a private hospital room with an armchair (Max Tcvetkov). Prefab Buildings: two orange site
  cabins (Jan Antonin Kolar). Vocational Training: hands sewing denim at a machine (reza erfanian). Viewed at full
  size: no logos or recognisable faces; a sign behind the cabins is too small to read at page size. Rejected: a
  globe with readable place names, a sewing class (clear faces, a machine brand), another sewing machine with a
  readable brand, and a CCTV desk (a monitor logo and stickers). The aesthetic-clinic search returned nothing.
  Still shared: Body Sculpting and Resort & Spa, Immigration and Visa Service, Security Consulting and Security
  Services.
- Totals after batch 23: 2,107 Unsplash photos in the library.
- Batch 24 (16 Dec 2026, 9 searches): four more About photos through `B`. Body Sculpting: a contouring device on
  skin (Patient Perfect), instead of Resort & Spa's lounge. Notary Public: a fountain pen and a wax seal (SHAN LU),
  instead of a stamp with a readable name. Cooking Classes: hands chopping peppers (Meagan Stone), instead of
  people with clear faces. Adult Literacy: a hand writing notes in pencil (T. S. W), instead of dictionary text.
  Viewed at full size: no logos, readable text or recognisable faces. Rejected: a guard whose face is lit enough to
  recognise, a mop bucket and brow pencils with readable brands, a woodworking photo offered as flooring, a
  travel photo with a clear face, and three photos already used by other types. Still shared: Immigration and
  Visa Service, Security Consulting and Security Services. Still weak: Cleaning Services (a readable brand),
  Flooring Install (wall tiles) and Permanent Makeup (a clear face).
- Totals after batch 24: 2,111 Unsplash photos in the library.
- Batch 25 (16 Dec 2026, 11 searches): three more About photos through `B`. Cleaning Services: a gloved hand with a
  plain spray bottle (Towfiqu barbhuiya), instead of an "ECO CLEAN" brand label. Flooring Install: a tiler spreading
  adhesive on a floor (Wesley Pacífico), instead of wall tiles. Security Consulting: a card reader in a concrete
  corridor (Jakub Żerdzicki), instead of sharing Security Services' photo. Viewed at full size: no logos, readable
  text or recognisable faces. Rejected: a mop bucket with a readable brand, a floor fitter with a clear face,
  woodworking and carpentry photos offered as flooring, a form with readable text and a brand for Visa Service,
  meeting photos with clear faces for Security Consulting, and a brow-tattoo photo already used as Permanent
  Makeup's "Touch-up visit" item. Still shared: Immigration and Visa Service (every visa and passport photo carries
  text). Still weak: Permanent Makeup (a clear face); the brow-tattoo searches returned only body tattoos.
- Totals after batch 25: 2,114 Unsplash photos in the library.
- Batch 26 (16 Dec 2026, 6 searches): two About photos and one hero. Permanent Makeup About: a gloved hand
  practising brow strokes on practice skin (Học Viện Chăm Sóc Sắc Đẹp Á Âu), instead of a clear face. Visa Service
  About: an adviser going through a form with a client, no faces and print too small to read (Olena Kholina),
  instead of sharing Immigration's passport photo. License Assistance hero: a hand on a steering wheel with no
  logo (Marek Studzinski), instead of a road seen through a windscreen. Viewed at full size. Rejected: pigment
  cups with a drink brand, an eyelash procedure showing most of a face, and a steering-wheel photo already used as
  a Driving School item; most steering-wheel photos show a car maker's logo. No two types now share a hero or an
  About photo.
- Totals after batch 26: 2,117 Unsplash photos in the library.
- Cross-type review (16 Dec 2026): 295 photos appear in more than one type. The most visible are heroes (the
  template card cover) that are also another type's About photo (16) or item (about 40). From batch 27 these are
  replaced in the other type, keeping the hero.
- Batch 27 (16 Dec 2026, 10 searches): five About photos that were another type's hero. Architecture Firm: a
  white architectural model on grass (maks_d), instead of Architect & Interior's hero. Real Estate Developer: a
  concrete building going up with bamboo scaffolding (Design Hills), instead of Real Estate Agency's hero.
  Chiropractic: a spine model on a treatment couch (Julius Toltesi), instead of Podiatry's hero. Construction
  Company: a yellow hard hat on wooden pallets (Richard Heinen), instead of Real Estate Developer's hero. Waste
  Management: a refuse truck passing a park, with a badge too small to read (Egor Komarov), instead of
  Environmental's hero. Viewed at full size. Rejected: an architect's shirt with a "KRA" logo, a website wireframe
  offered as architecture, recycling bottles with Coca-Cola and meiji labels, bins beside a PENSKE truck, and
  peanuts and wine corks offered as feed pellets. Feed Mill's About photo (Agri Supplies' hero) is still open:
  the one good pellet photo is already Feed Mill's own hero.
- Totals after batch 27: 2,122 Unsplash photos in the library. Still a hero in one type and the About photo in
  another: Feed Mill, Nutrition Coaching, Toys & Children, Farm Producer, Travel Agency, Language School, School
  Supply, Printing & Branding, Religious Products, Resort & Spa and Veterinary Services.
- Batch 28 (16 Dec 2026, 6 searches): five more About photos that were another type's hero. Nutrition Coaching:
  vegetables and apples on a kitchen counter (K15 Photos), instead of Culinary School's hero. Toys & Children: a
  wooden shape sorter (Angie Dutton), instead of Educational Toys' hero. Farm Producer: a field of cabbages (Jina
  Oh), instead of Organic Certification's hero. Travel Agency: a suitcase, a toy plane and an old map on yellow
  (Mehdi Mirzaie), instead of Visa Service's hero. Language School: a class taking notes at a table, no faces
  (sarah b), instead of Special Needs' hero. Viewed at full size. Rejected: a farmer beside a readable sign, a
  suitcase with a booking app and a camera brand, pencils with readable brand names (twice, so School Supply stays
  open), and three photos already used in other types (a salad bowl, wooden blocks, a writing class).
- Totals after batch 28: 2,127 Unsplash photos in the library. Still a hero in one type and the About photo in
  another: Feed Mill, School Supply, Printing & Branding, Religious Products, Resort & Spa and Veterinary Services.
- Batch 29 (16 Dec 2026, 6 searches): the last six About photos that were another type's hero. Feed Mill: grain
  silos under an evening sky (Jim Witkowski), instead of Agri Supplies' hero. School Supply: plain notebooks with
  an apple (White Wings), instead of Office Supplies' hero. Printing & Branding: red ink on a screen-printing
  press (Anthony Roberts), instead of Printing & Design's hero. Religious Products: prayer beads hanging in a shop
  (engin akyurt), instead of Religious School's hero. Resort & Spa: sun loungers under umbrellas in a garden (sidath
  vimukthi), instead of Spa & Wellness' hero. Veterinary Services: hands checking a small dog, no face (Dave
  Sandoval), instead of Vet Pharmacy's hero. Viewed at full size: no logos, readable text or recognisable faces.
- Totals after batch 29: 2,133 Unsplash photos in the library. No About photo is now another type's hero. Next:
  31 heroes that are also another type's item photo.
- Batch 30 (16 Dec 2026, 8 searches): first item photos that were another type's hero. Mental Health "Family
  session": hands of four generations (Barnabas Piper), instead of Addiction Treatment's hero. Special Needs "Parent
  support group": a group sitting together, seen from behind (Mike Kilcoyne), instead of Addiction Treatment's hero.
  Port Handling "Container clearing and forwarding": a container terminal with cranes at dusk (Albert Stoynov),
  instead of Business Registration's hero. Taxi Service "Airport pick-up": taxis at an airport terminal at night
  (MACAU PHOTOGRAPHY), instead of Airport Greet's hero. Viewed at full size. Not replaced yet: Air Cargo "Customs
  papers" (every document photo found showed readable forms or a brand) and Airport Shuttle "Private airport
  transfer" (the candidates showed airline or car brands, or were already used).
- Totals after batch 30: 2,137 Unsplash photos in the library; 29 heroes are still also another type's item photo (Addiction Treatment and Airport Greet are now clear; Business Registration is still an Air Cargo item).
- Batch 31 (16 Dec 2026, 6 searches): Spa & Wellness "Relaxation massage": hot stones placed on a back, no face
  (engin akyurt), instead of Massage Therapy's hero. Food Delivery "Lunch box": a steel lunch box with rice, chicken
  and fruit (Syamsul Haj), instead of Nutrition Coaching's hero. Horticulture "Garden setup": hands digging a raised
  garden bed (Emma Renly), instead of Landscaping's hero. Event Equipment "Chairs and tables": round tables and chairs
  in an event hall (Rakib Khan), instead of Wedding Planner's hero. Viewed at full size. Not replaced yet: Podiatry
  "Foot assessment" (the unused candidates showed a staff ID badge with a name and face) and Aromatherapy
  "Aromatherapy massage".
- Totals after batch 31: 2,141 Unsplash photos in the library; 26 heroes are still also another type's item photo.
- Batch 32 (17 Dec 2026, 6 searches): Nutrition Coaching "Meal plan": rows of portioned meal boxes with rice, beef
  and vegetables (Richard R), instead of Meal Prep Service's hero. Cooperative "Grain for buyers": open sacks of beans
  and grain (Rosa Ferreira), instead of Agro-Processing's hero. Moving Service "Office move": archive boxes packed on
  an office shelf (Anastasiia Krutota), instead of Courier Franchise's hero. Podiatry "Foot assessment": an anatomical
  model of a foot (Anne Nygård), instead of Reflexology's hero. Viewed at full size. Not replaced yet: Agro-Processing
  "Edible oil" (every bottle showed a brand label) and Educational Toys "Early reading books" (readable book titles).
- Totals after batch 32: 2,145 Unsplash photos in the library; 22 heroes are still also another type's item photo.
- Batch 33 (17 Dec 2026, 6 searches): Flooring Install "Wooden and vinyl floors": a fan of wood and vinyl floor
  samples (Penny Lim), instead of Glass & Aluminum's hero. Architecture Firm "Interior design": a finished living room
  with fireplace and shelves (Tile Merchant Ireland), instead of Real Estate Agency's hero. Environmental "Waste plan":
  separate waste bins beside a building (Ries Bosch), instead of Waste Management's hero. Extension Services "Farm visit
  and advice": a farmer pointing across a hay field, seen from behind (Rebecca Ritchie), and Organic Certification
  "Farm inspection": a man checking a wheat field, seen from behind (Mihajlo Sivč), both instead of Farm Software's
  hero. Chiropractic "Follow-up session": a therapist guiding a grip exercise, hands only (Sincerely Media), instead of
  Body Sculpting's hero. Viewed at full size.
- Totals after batch 33: 2,151 Unsplash photos in the library; 17 heroes are still also another type's item photo.
- Batch 34 (17 Dec 2026, 6 searches): Real Estate Developer "Payment plans": a model house with a key on a table
  (Tierra Mallorca), instead of Accounting & Tax's hero. Architect & Interior "Site supervision": a site worker checking
  rebar, seen from above (Toni Reed), instead of Building Inspection's hero. Computer Training "Graphic design basics":
  a hand sketching a 3D shape on a tablet (Shawn Rain), instead of Graphic Design's hero. Cosmetics Store "Make-up
  session": make-up brushes on a dark surface (Anna Evans), instead of Makeup Agency's hero. Aromatherapy "Aromatherapy
  massage": oiled hands massaging a foot (Filipp Romanovski), instead of Massage Therapy's hero. Viewed at full size.
  Not replaced: Speech Therapy "Therapy session" (every candidate showed a child's face).
- Totals after batch 34: 2,156 Unsplash photos in the library; 12 heroes are still also another type's item photo.
- Batch 35 (18 Dec 2026, 8 searches): Addiction Treatment "Counselling session" (hands in a counselling session) and "Family support session" (a supportive hand), Parenting Workshop "Positive parenting workshop" (a parent's hand holding a child's) and Speech Therapy "Therapy session" (wooden alphabet letters) get their own photos instead of Mental Health's, Parenting Workshop's and Educational Toys' heroes. Not replaced: Lab Supplies "Delivery to your lab" (every box or van candidate showed a brand or lettering), Hotel Restaurant "Fasting platter" (no Ethiopian fasting platter in the results) and a flash-card photo (a team shirt logo).
- Totals after batch 35: 2,160 Unsplash photos in the library; 9 heroes are still also another type's item photo.
- Batch 36 (18 Dec 2026, 16 searches): Agro-Processing "Edible oil" (oil pouring from a press spout, no label) and Pilgrimage Tour "Lalibela pilgrimage" (pilgrims in white on a rock-cut path at Lalibela) get their own photos instead of Oil Distributor's and Historical Tour's heroes. Not replaced: Tour Operator "Lalibela day trip" (the only other fitting Lalibela photo is already used), Historical Tour "Northern circuit", Hotel Restaurant "Fasting platter" (no Ethiopian platter in the results; an "injera" search returned unrelated medical photos), Educational Toys "Early reading books" (readable words, a baby's face, or painted canvases instead of books), Airport Shuttle "Private airport transfer" (faces as the subject or a car-brand badge), Travel Agency and Visa Service document items (every passport shows the word PASSPORT and a national emblem), Lab Supplies "Delivery to your lab" and Air Cargo "Customs papers".
- Totals after batch 36: 2,162 Unsplash photos in the library; 8 heroes are still also another type's item photo.
- Batch 37 (18 Dec 2026, 12 searches): new kind of weak photo, the same item photo used by several types. "Follow-up visit" was one photo in five clinics; Sleep Clinic (a pulse sensor on a patient's finger), Herbal Medicine (hands over bowls of dried herbs), Oncology Center (a patient's hand with an IV line) and Body Sculpting (a clinician measuring a waist, faces out of frame) now have their own, and Fertility Clinic keeps the original. Four searches for the hero leftovers (Gondar, Axum, customs stamps, airport transfer) found nothing usable: no results, a stamp with readable text, an airline name on a plane, brand signs at a terminal. Rejected for the next shared items: a goal-review sheet with readable writing (meal planning), a "vegetarian" bowl with salmon, a stethoscope with a brand name (travel insurance).
- Totals after batch 37: 2,166 Unsplash photos in the library; 8 heroes are still also another type's item photo; 57 item photos are still shared by two or more types (none by more than 3).
- Batch 38 (18 Dec 2026, 8 searches): shared item photos where one of the two types fit badly. Nutrition Coaching "Follow-up session" (was Catering Business's "Office lunch"; now a food diary beside healthy bowls, handwriting not readable) and Language School "Placement test" (was Exam Prep's national-exam photo; now a student writing in a squared notebook) get their own. Rejected: beer taps for a water dispenser (Bottled Water "Office supply"), a pen on papers naming a political party and a pen-brand logo (Law Firm "Contract review"), a surveying tripod with a brand on its leg (Surveying "Topographic survey"), a "7 MESA" table card (Wedding Venue "Decoration and lighting"), council-branded bins (Waste Management); no results for a private hospital room (Medical Tourism). The hourly Unsplash quota ran out in this batch.
- Totals after batch 38: 2,168 Unsplash photos in the library; 8 heroes are still also another type's item photo; 55 item photos are still shared by two or more types.
- Batch 39 (18 Dec 2026, 14 searches): seven more shared item photos get their own. Medical Tourism "Travel and stay arrangement" (was Luggage Store's "Cabin suitcase"; now a quiet recovery room), Wedding Venue "Decoration and lighting" (was also Event Management's "Day coordination"; now a long candle-lit table under string lights), Waste Management "Business collection contract" (was Environmental's impact-assessment photo; now commercial bins in a car park), Dental Clinic "Filling" (was also Cosmetic Dentistry's "Teeth cleaning"; now a gloved hand choosing an instrument from a tray), Bottled Water "Office supply" (was Electronics & Appliances' "Delivery and installation"; now rows of 20-litre water-cooler jugs), Law Firm "Contract review" (was also Business Registration's; now a pen resting on a notepad) and Beauty School "Braiding course" (was also Hair Salon's "Box braids"; now finished cornrows seen from above, no face). Rejected: water bottles with brand labels, a dumpster beside cars with a badge and plates, a CBD tasting form on a clipboard, braiding and haircut photos with recognisable faces or a branded clip, a total station with a maker's logo, a key fob with a lighter brand, first-aid kits with readable labels, a pen on political-party papers and a signing hand with a branded pen; the lawyer-desk and total-station searches returned only photos with faces or logos, and "surveyor tripod field" returned nothing.
- Totals after batch 39: 2,175 Unsplash photos in the library; 8 heroes are still also another type's item photo; 48 item photos are still shared by two or more types.
- Batch 40 (18 Dec 2026, 9 searches): five more shared item photos get their own. Surveying "Topographic survey" (was Engineering's "Structural design"; now a total station on a tripod at an old stone site), Travel Insurance "Medical cover" (was also Public Health's and Safety Training's first-aid photo; now a hand sorting tablets in a pill organiser), Prefab Buildings "Prefab site office" (was Container Sales' "20-foot container"; now a small prefab cabin on a stone terrace), Cattle Ranch "Fattening on contract" (was also Veterinary Services' "Farm visit and check-up"; now a herd feeding on hay) and Horticulture "Seedlings tray" (was also Fruit Orchard's "Seedlings"; now young seedlings in a nursery tray, plant labels blurred). Rejected: a port car park with car badges and signs, a site cabin beside a branded excavator, a sprayer worker in a branded shirt, feedlot cattle with readable ear-tag numbers, and a site office with a drinks vending machine; the "used car lot" search returned only scrapyards, and the theodolite search was mostly neon signs and clocks.
- Totals after batch 40: 2,180 Unsplash photos in the library; 8 heroes are still also another type's item photo; 44 item photos are still shared by two or more types.
- Batch 41 (18 Dec 2026, 8 searches): four more shared item photos get their own. Waterproofing "Leak inspection" (was also Roofing Contractor's "Roof repair and leaks"; now water damage at a ceiling corner), Real Estate Appraisal "Property valuation" (was also Building Inspection's "Inspection before you buy"; now house keys beside rows of model houses), Podiatry "Nail care" (was also Nail Studio's "Pedicure"; now lotion being applied to a bare foot) and Canteen Service "Tea or coffee" (was Coffee Shop's "Black coffee"; now a glass of tea on a saucer with sugar cubes). Rejected: a floor-cleaner pouch with a readable brand, keys on euro banknotes, a graduate in cap and gown (a poor fit for scholarship application review), a massage gun on a heel (not nail care), and pipe wrenches with cast or embossed lettering; the coffee-roasting search did not fit a canteen and was not used.
- Totals after batch 41: 2,184 Unsplash photos in the library; 8 heroes are still also another type's item photo; 40 item photos are still shared by two or more types.
- Batch 42 (18 Dec 2026, 8 searches): five more shared item photos get their own. Weight Loss "Meal planning session" (was also Food Delivery's and Meal Prep Service's lunch-box photo; now fresh vegetables and herbs on a grey table), Weight Loss "Weekly check-in" (was Meal Prep Service's "Fasting meal"; now a bathroom scale), Agro-Processing "Packed teff flour" (was Seed Multiplication's "Teff seed"; now plain sacks stacked against a wall), Aromatherapy "Blend for sleep" (was Herbal Beauty's "Hair oil"; now a diffuser beside an unlabelled dropper bottle) and Teacher Training "Early childhood teaching" (was Kindergarten's "KG 1 to KG 3"; now a training room with a whiteboard and yellow chairs). Rejected: a rubble pile beside a lettered skip and shop signs, a lake boat with its name painted on, a container truck with a fleet logo and container numbers, and wheat-flour photos (inaccurate for teff); the demolition and container searches were mostly branded machinery.
- Totals after batch 42: 2,189 Unsplash photos in the library; 8 heroes are still also another type's item photo; 36 item photos are still shared by two or more types.
- Batch 43 (2026-12-18, 13 searches): Bed & Breakfast "Twin room" (was shared with Hotel & Guesthouse "Family room") gets two single beds in an attic room (Clay Banks); Safety Training "First aid course" (was shared with Public Health "Health worker training") gets hands tying a practice splint (Frederick Shaw); Cooking Classes "Private class" (was shared with Culinary School) gets floured hands rolling flatbread (Alora Griffiths); Demolition "Rubble removal" (was shared with Waste Management) gets broken concrete and brick (PixelPro Vibes). Rejected: quarry rock (not demolition rubble), an intubated ICU mannequin with printed text, a blood-pressure cuff with printed labels, an office vacuum photo with a recognisable face, fuel nozzles with "92" and "NR" markings, a rubble pile beside a JGM skip and shop signs, a rubble yard with a "Halle 9" sign, a summit with national flags (poor fit for Ras Dashen), and the BRIGITA boats again.
- Totals after batch 43: 2,193 Unsplash photos in the library; 8 heroes are still also another type's item photo; 32 item photos are still shared by two or more types.
- Batch 44 (2026-12-18, 7 searches): Roadside Help "Battery jump start" (was shared with Auto Parts & Garage "Car battery 70Ah") gets a hand with pliers at a battery terminal (Towfiqu barbhuiya); Printing & Design "Business cards" (was shared with Printing & Branding) gets two stacks of blank cards (Mediamodifier); Natural Soap "Soap gift box" (was shared with Beauty Box "Gift box") gets five handmade bars on a knitted cloth (Dyah Miller); Cooperative "Honey from our members" (was shared with Honey & Organic) gets hands lifting a honeycomb frame (Vitaly Gariev); Vocational Training "Electrical installation" (was shared with Plumbing & Electrical) gets an electrician at a wall box, seen from behind (Michael Kahn). Rejected: jump leads over an engine marked "TFSI", a headlight ballast with a printed label, and every "jumper cables" result because the photographer's Unsplash name is a review-site web address, which the credit line would show. Follow-up: Auto Parts & Garage "Car battery 70Ah" still uses an earlier photo by that account (ovGrEUgrkyE), so its credit shows that web address; replace it in a later batch.
- Totals after batch 44: 2,198 Unsplash photos in the library; 8 heroes are still also another type's item photo; 27 item photos are still shared by two or more types.
- Batch 45 (2026-12-18, 6 searches): Educational Toys "Building blocks" (was shared with Toys & Children) gets a bowl of painted wooden blocks (Jason Leung); Street Food Aggregator "Fresh juice" (was shared with Lounge & Café) gets a glass of orange juice with cut oranges (Mateusz Feliksik); Vehicle Import "Pre-purchase inspection" (was shared with Auto Parts & Garage "Car service") gets a hand shining a torch into an engine bay (Mustafa Sheikhmouss); Meal Prep Service "Vegetarian meal" (was shared with Food Delivery "Fasting lunch box") gets a vegetable, salad and couscous bowl (Louis Hansel); Lake Cruise "Private boat" (was shared with Boat Transport) gets the bow of a wooden boat on a mountain lake (Luca Bravo). Rejected: a gas valve with a cartoon handle and "N3" markings, and gloved hands over an electric-car battery pack (looks AI-generated, and is not a 12 V car battery), so Auto Parts & Garage "Car battery 70Ah" still carries the web-address credit noted in batch 44. The "veterinarian cattle" search returned only plain cows, several with readable ear tags.
- Totals after batch 45: 2,203 Unsplash photos in the library; 8 heroes are still also another type's item photo; 22 item photos are still shared by two or more types.
- Batch 46 (2026-12-19, 8 searches): Cleaning Services "Move-in or move-out clean" (was shared with Cleaning Supplies "Floor cleaner 5 L") gets an empty, freshly finished apartment (Point3D Commercial Imaging Ltd.); Mountain Climb "Ras Dashen climb" (was shared with Tour Operator "4-day Simien trek") gets two hikers crossing a rocky ridge (Soumyadip Jana; not Ethiopia, generic rocky high ground); Waxing Salon "Aftercare products you use in the salon" (was shared with Skin Care) gets an amber cream jar with a blank label (Andrzej Gdula). Rejected: a van full of luggage with a brand on a bag and readable tags, a classic-car boot with a readable badge, an abstract 3D render of copper pipes, copper fittings with barcode labels, moisturiser jars with readable labels. "Automotive battery" returned only branded, used or EV batteries, so Auto Parts & Garage "Car battery 70Ah" still carries the web-address credit noted in batch 44; "pipe wrench hands" returned nothing and "wiping office desk" returned only desks.
- Totals after batch 46: 2,206 Unsplash photos in the library; 8 heroes are still also another type's item photo; 19 item photos are still shared by two or more types.
- Batch 47 (2026-12-19, 9 searches): Auto Parts & Garage "Car battery 70Ah" gets a clamp on a plain car battery (Carl Tronders), and the Car Battery gallery photo by the same earlier account gets a close-up of a battery terminal post (Ian Talmacs), so no photo in use now credits the review-site web address noted in batch 44. Cleaning Services "Office cleaning" (was shared with Cleaning Supplies "Office cleaning pack") gets a gleaming office corridor (novila misastra). `scripts/add_items.py` gains `G` in `picks_added.py`: a gallery photo replaced in the same position, with the same checks as items. Rejected: a mop bucket by doors with building names and a "CAUTION" cone, a mop bucket with "Please Take One" and a brand, wrenches stamped "DURO-CHROME USA", a wood-turning photo returned for "plumber", and an airport trolley under gate signs. "Knapsack sprayer field" returned nothing; goat, stethoscope and plumbing results showed faces, children or readable text. Follow-up: two gallery photos in use credit a photographer whose Unsplash name is a web address ("Saif71.com" in Sports Equipment, "Firmbee.com" in Entrepreneurship); these are the photographers' own studio names, not third-party sites, and are left for now.
- Totals after batch 47: 2,209 Unsplash photos in the library; 8 heroes are still also another type's item photo; 18 item photos are still shared by two or more types.
- Batch 48 (2026-12-19, 9 searches): Plumbing & Electrical "Emergency plumber" (Timur Shakerzianov), Gas Station "Engine oil 4 L" (Erik Mclean) and Medical Clinic "Blood pressure and sugar check" (Nappy) get their own photos, so they no longer share with Vocational Training, Auto Parts & Garage and Public Health. Rejected: a sprayer whose credit names a sprayer brand, a hose that looked like oil but was water, honey instead of oil, papers with readable lines, branded wellies, a pipeline weld, and a monitor whose cuff text and display were readable.
- Totals after batch 48: 2,212 Unsplash photos in the library; 8 heroes are still also another type's item photo; 15 item photos are still shared by two or more types.
- Batch 49 (2026-12-19, 14 searches): Snacks Brand "Kolo (250 g)" (roasted barley, Charles Chen) and Truck Stop "Benzine" (engin akyurt) and "Diesel" (Marek Studzinski) get their own photos, so they no longer share with Street Food Aggregator and Gas Station. Rejected: field sprayers with a recognisable face or a sports-brand shirt, a nozzle marked "NR", truck and container photos with brand names and number plates, running shoes with brand names, a soda crate with a logo, and a masked worker whose face was the subject.
- Totals after batch 49: 2,215 Unsplash photos in the library; 8 heroes are still also another type's item photo; 12 item photos are still shared by two or more types.
- Batch 50 (2026-12-19, 9 searches): Scholarship Info "Application review" (Anna Khromova) and Veterinary Clinic "Farm visit" (Anees Ur Rehman) get their own photos, so they no longer share with Vehicle Import and Veterinary Services. Rejected: a van with company lettering, crates with printed text, produce crates instead of drinks crates, a pen with a barcode, a laptop with a readable screen, luggage with brand names and tags, a capped milker with a logo, and a container yard full of shipping-line names.
- Totals after batch 50: 2,217 Unsplash photos in the library; 8 heroes are still also another type's item photo; 10 item photos are still shared by two or more types.
- Batch 51 (2026-12-20, 14 searches): Translation "Certified translation" (Guille B), and Tej & Traditional "Tibs" (You Le) and "Shiro" (william f. santos) get their own photos, so they no longer share with Immigration and Ethiopian Restaurant. The new tibs and shiro photos are close look-alikes (sauteed beef with onion and pepper; a thick orange-brown stew in a clay bowl), not labelled Ethiopian dishes; Ethiopian Restaurant keeps its earlier photos. Rejected: crates with brand names, a 3D banner render, a flyer mockup, credits from a packaging company and a travel company, running shoes with brand logos, a car showroom for the airport transfer, a watering can instead of a sprayer, and a pork dish.
- Totals after batch 51: 2,220 Unsplash photos in the library; 8 heroes are still also another type's item photo; 7 item photos are still shared by two or more types.
- Batch 52 (2026-12-20, 6 searches): Sports Equipment "Running shoes" (Zan Lazarevic, mud-caked trail shoes with no visible logo) and Tourist Car Rental "Airport transfer" (Yaqing Wei, a traveller seen from behind pulling a suitcase past parked cars) get their own photos, so they no longer share with Fitness Wear and Bed & Breakfast. Rejected: a lorry and port containers with company names, shoes with a brand badge, beer caps with a brewery name, bottles with a logo, and an aerial field-spraying photo that may show irrigation rather than crop spraying.
- Totals after batch 52: 2,222 Unsplash photos in the library; 8 heroes are still also another type's item photo; 5 item photos are still shared by two or more types.
- Batch 53 (2026-12-20, 9 searches): Agri Supplies "Hand sprayer, 16 L" gets its own photo (Dibakar Roy, a farmer seen from a distance spraying a rice field with an orange backpack sprayer), so it no longer shares with Agrochemical "Insecticide, 1 L". Rejected: a sprayer photo with a brand-name shirt, drink crates with brand names (Asahi, Sapporo, Coca-Cola, evian), container lorries with shipping-line names (Yang Ming, MSC, Maersk), passports with readable covers, a readable tax form, and water bottles instead of soft drinks.
- Totals after batch 53: 2,223 Unsplash photos in the library; 8 heroes are still also another type's item photo; 4 item photos are still shared by two or more types.
- Batch 54 (2026-12-20, 10 searches): a new kind of weak photo, the credit line naming a company account rather than a photographer. Six item photos credited to "Mediamodifier" (a mockup maker) or "Point3D Commercial Imaging Ltd." get photographers' photos: Printing & Design "Business cards" (Kelsy Gagnebin, a fanned stack of blank cards), Printing & Branding "Business cards" (Kate Trysh, blank cards on marble), Baby & Maternity "Newborn starter set" (Eugenia Pan'kiv, baby bodysuits and a cap on pegs), Gift Shop "Personalised mug" (Aleksandrs Zeltisevs, a plain white mug), Glass & Aluminum "Shower screens" (Lisa Anna, a frameless glass shower screen) and Tile & Flooring "Tile fitting" (Raymond Petrik, a hand grouting floor tiles). The four remaining shared item photos found nothing usable again: Maersk and Hapag-Lloyd container tops, plastic jugs instead of drink bottles, and readable book text under a magnifying glass. Still credited to a company account: Mediamodifier (Waxing Salon About; Printing & Design gallery; Adult Literacy "Everyday numbers" and Business Registration About), Point3D (Cleaning Services "Move-in or move-out clean", Bed & Breakfast "Double room"), Etactics Inc (galleries of Medical Clinic, Nursing School, Public Health, Home Healthcare; Insurance "Health insurance for staff"), Artboard Studio (Teacher Training gallery) and Izhak Agency (Elevator Services gallery).
- Totals after batch 54: 2,229 Unsplash photos in the library; 8 heroes are still also another type's item photo; 4 item photos are still shared by two or more types; 11 photos in use still credit a company account and 2 a web address.
- Batch 55 (2026-12-20, 6 searches): four more photos credited to company accounts get photographers' photos: Cleaning Services "Move-in or move-out clean" (Christian Lue, an empty apartment room; was Point3D), Adult Literacy "Everyday numbers" (Towfiqu barbhuiya, hands stacking coins; was Mediamodifier), Insurance "Health insurance for staff" (Sasun Bughdaryan, a stethoscope around a blank clipboard; was Etactics Inc) and the Waxing Salon About photo (Camille Brodard, a rolled towel, a plain pump bottle, a tea light and tulips; was Mediamodifier), through `B` in `picks_added.py`. Rejected: two form-signing photos for the Business Registration About photo (readable form text, and lettering on clothing), a stethoscope with lettering on the chest piece, and a twin room for "Double room". Still credited to a company account: Mediamodifier (Business Registration About, Printing & Design gallery), Point3D (Bed & Breakfast "Double room"), Etactics Inc (galleries of Medical Clinic, Nursing School, Public Health, Home Healthcare), Artboard Studio (Teacher Training gallery) and Izhak Agency (Elevator Services gallery).
- Totals after batch 55: 2,233 Unsplash photos in the library; 8 heroes are still also another type's item photo; 4 item photos are still shared by two or more types; 9 photos in use still credit a company account and 2 a web address.
- Batch 56 (2026-12-20, 7 searches): five more photos credited to company accounts get photographers' photos: Bed & Breakfast "Double room" (Annie Spratt, a made double bed with white linen; was Point3D), the Business Registration About photo (Cht Gsml, a desk with a calculator, ring binders and a squared notebook; was Mediamodifier), and the gallery photos of Elevator Services (Yale Gurney, a corridor of gold-panelled lift doors; was Izhak Agency), Teacher Training (Vitaly Gariev, a hand writing formulas on a chalkboard; was Artboard Studio) and Home Healthcare (Thomas Griggs, a younger hand holding an elderly person's hands; was Etactics Inc). Rejected: a lift lobby with company signs, a nursing photo with an ID badge, a clinic waiting room from an organisation account, and carers' photos from charity and agency accounts. Still credited to a company account: Mediamodifier (Printing & Design gallery) and Etactics Inc (galleries of Medical Clinic, Nursing School and Public Health).
- Totals after batch 56: 2,238 Unsplash photos in the library; 8 heroes are still also another type's item photo; 4 item photos are still shared by two or more types; 4 photos in use still credit a company account and 2 a web address.
- Batch 57 (2026-12-20, 4 searches): the last four gallery photos credited to company accounts get photographers' photos: Medical Clinic (Vitaly Gariev, a doctor writing on a clipboard, face not shown), Nursing School (Julia Taubitz, a patient-simulation manikin in a hospital bed), Public Health (Markus Spiske, an unlabelled vial and a syringe) — all three were Etactics Inc — and Printing & Design (Anastasia Samborskaya, a row of offset printing presses; was Mediamodifier). Rejected: a vial labelled with a vaccine name, a simulation manikin with labelled tubing and fake blood, doctor-and-patient photos with faces, and photos from organisation accounts. No photo in use now credits a company account; the two gallery photos crediting a web address ("Saif71.com", "Firmbee.com") wait for the owner.
- Totals after batch 57: 2,242 Unsplash photos in the library; 8 heroes are still also another type's item photo; 4 item photos are still shared by two or more types; 0 photos in use credit a company account and 2 a web address.
- Batch 58 (2026-12-20, 6 searches): the scope widens from company accounts to brand accounts (an eyewear shop, an email-software company, a media agency). Six photos by such accounts get photographers' photos: Visa Service hero (Oualid Lakhrouti, pushpins on a paper world map), Public Speaking hero (Joao Cruz, a microphone before a blurred hall), Public Speaking gallery (Kevin Gonzalez, an audience seen from behind), Immigration gallery (Joachim Schnürle, a desk globe with a compass), Eye Care & Optical gallery (engin akyurt, round glasses on orange paper) and Eye Care & Optical "Glasses frames" (Jadon Barnes, metal-framed glasses on cloth). Rejected: both car-wash candidates (car badges visible), a lecture-hall photo (readable slide), and all spa-room results (a brand account or a 3D render), so the Waxing Salon hero and the Car Wash gallery wait for a later batch. About 50 photos by other brand or organisation accounts remain.
- Totals after batch 58: 2,248 Unsplash photos in the library; 8 heroes are still also another type's item photo; 4 item photos are still shared by two or more types; 0 photos in use credit Kit, dlxmedia.hu, Vooglam Eyewear or GlassesShop.
- Batch 59 (2026-12-20, 10 searches): six of the eleven slots using photos credited to the brand account "Sincerely Media" (a stock-photo company) get photographers' photos: Physiotherapy About (Kelly Sikkema, a resistance band and dumbbells), Physiotherapy gallery (Julius Toltesi, shockwave treatment on a heel, hands and foot only), Physiotherapy "First assessment" (Viktorya Fedorova, a leg stretch, face not shown), Occupational Therapy gallery (Jessica Mangano, a hand holding a wooden puzzle), Occupational Therapy "Therapy session" (Haseeb Modi, a lacing board), Chiropractic "First visit" (Stuart Poulton, an empty treatment room with an adjusting table). Rejected: three tattoo-session photos returned by the chiropractic search, two treatment photos with a clothing logo or a face as the subject, a wound-care photo, word-tile and slogan T-shirt photos, and exercise photos with sportswear logos or a posed face. Five slots still use Sincerely Media photos (Occupational Therapy About and "Assessment", Chiropractic "Follow-up session", a Natural Soap gallery photo, Organic Certification "Group certification for cooperatives").
- Totals after batch 59: 2,254 Unsplash photos in the library; 8 heroes are still also another type's item photo; 4 item photos are still shared by two or more types; 5 photos in use credit Sincerely Media.
- Batch 60 (2026-12-20, 5 searches): all seven slots using photos credited to the organisation account "National Cancer Institute" get photographers' photos: Diagnostic Lab gallery (Eka P. Amdela, a gloved hand holding a rack of sample tubes; Yassine Khalfalli, a microscope objective lens), Diagnostic Lab "Complete blood count" (mostafa jamei, blood-sample tubes in a rack) and "Lipid profile" (Nathan Rimoux, glass test tubes with hand-written numbers), Lab Supplies gallery (Nathan Rimoux, sample tubes in a green rack) and "Reagents" (Yihan Wang, lab bottles and flasks with foil caps), Weight Loss "First consultation" (Diana Polekhina, a measuring tape on yellow). Rejected: a microscope and a tube rack showing maker names, a face-as-subject microscope photo, a 3D render and a crate with printed text. Two gallery replacements for the same type must share one `G` entry: a second entry for the same type overwrites the first.
- Totals after batch 60: 2,261 Unsplash photos in the library; 8 heroes are still also another type's item photo; 4 item photos are still shared by two or more types; 0 photos in use credit the National Cancer Institute.
- Batch 61 (2026-12-21, 15 searches): five slots credited to brand or studio accounts get photographers' photos. Bermix Studio: Fertility Clinic "First consultation" (Vitaly Gariev, a doctor's hands typing beside a stethoscope) and Pediatric Clinic gallery (Frederick Medina, a soft-toy cow wearing a stethoscope). freestocks: Natural Soap gallery (Simona Marinkova, rows of handmade soap bars) and both Pharmacy & Drugstore gallery photos (Zulfugar Karimov, a hand holding blister packs; Ksenia Pixelesse, two blister packs on a table). Nothing usable was found for Dermatology "Mole check", Lash Extensions "Lash removal", Permanent Makeup "Brow microblading", the Public Health About photo or the Makeup Agency About photo: the close-ups showed a client's face as the subject, a cosmetics brand or printed text, or came from organisation accounts. They stay for a later batch.
- Totals after batch 61: 2,266 Unsplash photos in the library; 8 heroes are still also another type's item photo; 4 item photos are still shared by two or more types; 4 slots still credit Bermix Studio and 1 freestocks.
- Batch 62 (2026-12-21, 12 searches): seven slots credited to studio, business or company accounts get photographers' photos. Ambitious Studio: Gym & Fitness hero (Andreas Andreas Conrad, elliptical trainers in a timber-framed gym looking out over a mountain valley), Sports Academy About (oghenovo egbegbedia, a line of yellow training cones on grass), Fitness Wear gallery (Bernd Dittrich, a rail of colourful sports jerseys) and Baby & Maternity "Baby carrier" (Jes Harrison, a sleeping newborn in a striped ring sling, faces out of frame). Waves Barbershop: Hair Salon gallery (Babak Eshaghian, a salon trolley with a hair dryer, brushes and combs) and Men's Salon gallery (Redd Francisco, a quilted leather barber chair). Hyundai Motor Group: Car Wash gallery (Clarence Tioh, a hand washing a foam-covered car with a wash mitt). Candidates rejected for readable brand text (dumbbell and rack makers, a whiskey sign, a hair-care display, a car badge, sportswear logos) or for faces as the subject (baby-carrier portraits).
- Totals after batch 62: 2,273 Unsplash photos in the library; 8 heroes are still also another type's item photo; 4 item photos are still shared by two or more types; no slots credit Ambitious Studio, Waves Barbershop or Hyundai Motor Group; 4 slots still credit Bermix Studio, 5 Sincerely Media and 1 freestocks.
- Batch 63 (2026-12-21, 10 searches): seven slots credited to company accounts get photographers' photos. Element5 Digital: Adult Literacy hero (Shubham Sharan, an evening class seen from the back row), Language School gallery (Timur Shakerzianov, a teacher seen from behind writing on a whiteboard), Travel Insurance About (Blake Guidry, a passport against an aeroplane window) and Educational Toys "Early reading books" (Izabelly Marques, a baby's hands on a zebra picture book, eyes out of frame). The Adult Literacy hero was also the Educational Toys item, so that hero is no longer shared. Mulberry Digital: Gym & Fitness About (Greg Rosenke, hex dumbbells and kettlebells on a gym floor). GN Group: Building Inspection About (Phil Hearing, a hand with a pen over a clipboard) and Engineering "Building assessment" (Natalie Kinnear, cracks in a white rendered wall). Rejected: children's books with readable covers and a publisher logo, airport buses with airline logos and plates, hard hats with a company logo, and a classroom with a school name on the window. Nothing usable was found yet for the Airport Shuttle hero (Mulberry Digital).
- Totals after batch 63: 2,280 Unsplash photos in the library; 7 heroes are still also another type's item photo; 4 item photos are still shared by two or more types; no slots credit Element5 Digital or GN Group; 1 slot still credits Mulberry Digital, 4 Bermix Studio, 5 Sincerely Media and 1 freestocks.
- Batch 64 (2026-12-21, 11 searches): seven slots credited to archive, studio, brand or agency accounts get photographers' photos. Amsterdam City Archives: Engineering hero (Mason Kimbarovsky, a cable-stayed bridge under construction) and Patent Agent gallery (Kelly Sikkema, a hand sketching a design with a fine pen). Poko Skincare: Cosmetics Store About (Evangeline Sarney, an open eyeshadow palette) and Skin Care gallery (Maria Lupan, an unlabelled serum bottle and dropper on pink). Brands&People: Marketing Agency About (Hugo Rocha, a wall of hand-written sticky notes). Cytonn Photography: Study Abroad "University application help" (Tim Alex, a stone university hall framed by autumn trees). Grovemade: Medical Tourism "Treatment planning call" (Sasun Bughdaryan, a doctor's hand typing on a laptop beside a stethoscope). Rejected: a shirt logo, a stamp with readable wording, branded planner and coffee-cup desk shots, faces as the subject in interview photos, a branded serum mockup and a pencil printed with test trademarks.
- Totals after batch 64: 2,287 Unsplash photos in the library; 7 heroes are still also another type's item photo; 4 item photos are still shared by two or more types; no slots credit Poko Skincare; 1 slot each still credits Amsterdam City Archives, Cytonn Photography, Grovemade, Brands&People, Museums Victoria and Mulberry Digital, 4 Bermix Studio, 5 Sincerely Media and 1 freestocks.
- Batch 65 (2026-12-21, 11 searches): seven gallery photos credited to web-address, archive, studio, agency, brand or museum accounts get photographers' photos, chosen by the owner's 21 Dec rule (the photo alone must show what the business does; DECISIONS 2026-12-21). Sports Equipment (Kristin O Karlsen, two badminton rackets and a shuttlecock; was Saif71.com), Entrepreneurship (Tim Mossholder, a "we are open" sign in a shop window; was Firmbee.com), Architect & Interior (Daniel Miksha, a cardboard architectural model; was Amsterdam City Archives), Notary Public (Annika Wischnewsky, a person signing while an official points to the line; was Cytonn Photography), HR & Recruitment (Markus Winkler, a blank resume on a clipboard beside a laptop; was Brands&People), Test Prep Center (Nathan Dumlao, a tutor and learner working through a lesson binder; was Museums Victoria) and Virtual Assistant (Christin Hume, hands typing on a laptop; was Grovemade). Rejected: price and brand labels on balls, market stalls with shop signs and faces, a gaming headset, a branded van and a plain van that does not say "airport".
- Totals after batch 65: 2,294 Unsplash photos in the library; 7 heroes are still also another type's item photo; 4 item photos are still shared by two or more types; no slots credit Saif71.com, Firmbee.com, Amsterdam City Archives, Cytonn Photography, Grovemade, Brands&People or Museums Victoria; 1 slot still credits Mulberry Digital (Airport Shuttle hero), 4 Bermix Studio, 5 Sincerely Media and 1 freestocks.
- Batch 66 (2026-12-21, 8 searches): five slots. Travel Agency "Visa document help" (mana5280, miniature travellers with luggage carts on a passport page full of visa stamps) and Visa Service "Document check" (Lydia Norstad, a passport on a notebook beside a pencil) each get their own photo; both were the Immigration hero. Makeup Agency About (Jamie Street, assorted makeup brushes in pots; was freestocks), the Natural Soap gallery (Simona Marinkova, rows of colourful handmade soap bars; was Sincerely Media) and Organic Certification "Group certification for cooperatives" (Tang Don, a farmer picking tea leaves into a basket; was Sincerely Media). Rejected: a make-up flat lay covered in brand names, a 3D render of soap bars, a T-shirt photo that does not show therapy, and charity or company accounts.
- Totals after batch 66: 2,299 Unsplash photos in the library; 6 heroes are still also another type's item photo; 3 item photos are still shared by two types; no slots credit freestocks; 1 slot still credits Mulberry Digital (Airport Shuttle hero), 4 Bermix Studio and 3 Sincerely Media.
- Batch 67 (2026-12-21, 15 searches): two slots. Public Health About (Carlos Magno, community health workers taking blood pressure readings at an outdoor table; was Bermix Studio) and Chiropractic "Follow-up session" (Marc Zeman, a practitioner adjusting a patient's shoulder on a treatment table; was Sincerely Media). Rejected: a filler injection and eyelid stitches offered for brow microblading, a surgeon's skin marking offered for a mole check, airport buses with airline names and readable number plates, massage rather than chiropractic, a bare pair of tweezers, and treatment photos with a child's face. No usable photo yet for Airport Shuttle, "Lash removal", "Mole check" or the two Occupational Therapy slots.
- Totals after batch 67: 2,301 Unsplash photos in the library; 6 heroes are still also another type's item photo; 3 item photos are still shared by two types; 1 slot still credits Mulberry Digital (Airport Shuttle hero), 3 Bermix Studio and 2 Sincerely Media (both Occupational Therapy).
- Batch 68 (2026-12-21, Wikimedia Commons categories; Commons search answered "too busy"): three Ethiopian items that reused another type's main photo now have their own Commons photos, under the owner's 21 Dec rule (DECISIONS 2026-12-21). Hotel Restaurant "Fasting platter" (Jforauer, CC BY-SA 4.0, a vegetarian fasting platter on injera; was the Ethiopian Restaurant hero), Tour Operator "Lalibela day trip" (Bernard Gagnon, CC BY-SA 3.0, the cross-shaped roof of Bete Giyorgis; was the Historical Tour hero) and Historical Tour "Northern circuit" (Sailko, CC BY 3.0, the stelae field of Axum; was the Mountain Climb hero). The Unsplash item photos are removed through the new `D` list in `picks_added.py`. Rejected: a Gondar castle for "Northern circuit" (Historical Tour already has "Gondar castles"), a smaller scanned Lalibela print with a border, and platters with diners' faces.
- Totals after batch 68: 2,301 Unsplash photos in the library and 38 Commons or Flickr item photos; 3 heroes are still also another type's item photo (Business Registration, Car Rental, Refrigerated Transport); 3 item photos are still shared by two types; 1 slot still credits Mulberry Digital (Airport Shuttle hero), 3 Bermix Studio and 2 Sincerely Media.
- Batch 69 (2026-12-21): 10 Unsplash searches and 5 Wikimedia Commons categories for the remaining weak slots; nothing passed the four photo tests (readable number plates, branded drink crates and bottles, shipping-line names on containers, branded banners), so nothing changed.
- Batch 70 (2026-12-21, after a review of all 300 hero photos): two heroes that did not show the business replaced. Data Entry: filing drawers → two hands typing on a keyboard beside a lined record sheet (skQu9sxceH8, jevgeni mironov). Medical Tourism: a hospital corridor with a cafe sign → a doctor taking notes during a consultation (XjpH81N6rDc, Vitaly Gariev). Rejected this batch: tour-group, security-guard and driving-test photos (a tour company flag, a readable sign, a face as the subject, a number plate).
- Totals after batch 70: 2,303 Unsplash photos in the library and 38 Commons or Flickr item photos; 3 heroes are still also another type's item photo; 3 item photos are still shared by two types; 1 slot still credits Mulberry Digital (Airport Shuttle hero), 3 Bermix Studio and 2 Sincerely Media. Heroes still to improve: Cultural Guide, Waterproofing, Speech Therapy, Parenting Workshop, Special Needs, Security Services, License Assistance, Insulation, Mountain Climb, Airport Shuttle.
- Batch 71 (2026-12-21): four more heroes that did not show the business replaced. Waterproofing: an empty rooftop → a worker in a protective suit spraying waterproof coating on a flat roof (MCMWHK-WEZU, Ömer Haktan Bulut). Security Services: a gated house → security cameras on a pole (oQD9uq4Rd4I, Michał Jakubowski). Mountain Climb: a landscape with no climbers → hikers with backpacks on a rocky mountain trail (uTTqR_-YI40, felix jiricka). Insulation: a metal roof → spray foam insulation between wall framing (nIlAoV8bZxo, Olek Buzunov). Rejected: an attic lined with branded foil insulation (readable brand), rock-climbing photos (the type sells treks, not rock climbing), and driving and speech-therapy searches (plates, faces, brand cards).
- Totals after batch 71: 2,307 Unsplash photos in the library and 38 Commons or Flickr item photos; 3 heroes are still also another type's item photo; 3 item photos are still shared by two types; 1 slot still credits Mulberry Digital (Airport Shuttle hero), 3 Bermix Studio and 2 Sincerely Media. Heroes still to improve: Cultural Guide, Speech Therapy, Parenting Workshop, Special Needs, License Assistance, Airport Shuttle.
- Batch 72 (2026-12-21): Cultural Guide hero: a city skyline → a guide with a headset microphone telling a group of visitors about an exhibit (naxjU64PQTI, Fenghua). Rejected: Wikimedia Commons "Tour guides" photos (portraits with the face as the subject, a name badge, a dark night scene), adult workshop photos for Parenting Workshop (faces as the subject, a readable cap logo), airport photos for Airport Shuttle (a company account, a dark terminal) and speech-therapy photos (children's faces).
- Totals after batch 72: 2,308 Unsplash photos in the library and 38 Commons or Flickr item photos; 3 heroes are still also another type's item photo; 3 item photos are still shared by two types; 1 slot still credits Mulberry Digital (Airport Shuttle hero), 3 Bermix Studio and 2 Sincerely Media. Heroes still to improve: Speech Therapy, Parenting Workshop, Special Needs, License Assistance, Airport Shuttle.
- Batch 73 (2026-12-21): Parenting Workshop hero: an empty lounge → two parents walking a mountain path holding their child's hands, seen from behind so no faces show (REKXJ7JhwiI, Alberto Casetta). Rejected: vowel cards for Speech Therapy (a readable sports-team logo on a shirt), traffic-cone photos for License Assistance (no clearer than the current steering-wheel photo), and shuttle-seat and braille searches (no usable result).
- Totals after batch 73: 2,309 Unsplash photos in the library and 38 Commons or Flickr item photos; 3 heroes are still also another type's item photo; 3 item photos are still shared by two types; 1 slot still credits Mulberry Digital (Airport Shuttle hero), 3 Bermix Studio and 2 Sincerely Media. Heroes still to improve: Speech Therapy, Special Needs, License Assistance, Airport Shuttle.
- Batch 74 (2026-12-21): two studio-account item photos replaced. Occupational Therapy "Assessment" (was Sincerely Media) → a hand squeezing a grip trainer, as in a grip-strength test (BxIeWbR8oLE, Marcos Ramírez). Lash Extensions "Lash removal" (was Bermix Studio) → a lash technician working along a client's lash line with a micro-brush (mH9EVnrSAnE, nastiia nikitenko). Rejected: a passenger stepping out of a van for Airport Shuttle (a company logo on the van), elderly-care photos from organisation accounts (Centre for Ageing Better, Age Cymru), and eyebrow and dermatoscope searches (no usable result).
- Totals after batch 74: 2,311 Unsplash photos in the library and 38 Commons or Flickr item photos; 3 heroes are still also another type's item photo; 3 item photos are still shared by two types; 1 slot still credits Mulberry Digital (Airport Shuttle hero), 2 Bermix Studio (Dermatology "Mole check", Permanent Makeup "Brow microblading") and 1 Sincerely Media (Occupational Therapy About). Heroes still to improve: Speech Therapy, Special Needs, License Assistance, Airport Shuttle.
- Batch 75 (2026-12-21): two more heroes replaced. Special Needs: an empty classroom → colourful textured sensory balls of the kind used in special-needs support (ldrUwxVVt3I, Barney Goodman). License Assistance: a hand on a steering wheel → a red-and-white learner-driver L sign (DdNAlyu5ucs, Chloë Forbes-Kindlen); its earlier override from batch 26 is replaced in place. Rejected: an eyebrow-treatment photo shot to promote a named med spa, and doctor and magnifier photos that do not show a skin check.
- Totals after batch 75: 2,313 Unsplash photos in the library and 38 Commons or Flickr item photos; 3 heroes are still also another type's item photo; 3 item photos are still shared by two types; 1 slot still credits Mulberry Digital (Airport Shuttle hero), 2 Bermix Studio (Dermatology "Mole check", Permanent Makeup "Brow microblading") and 1 Sincerely Media (Occupational Therapy About). Heroes still to improve: Speech Therapy, Airport Shuttle.
- Batch 76 (2026-12-21): Occupational Therapy About (was Sincerely Media): two people exercising with dumbbells → a clinician fitting a wrist splint on a patient's forearm (CfdzNybONzc, Tom Claes). Kept: Dermatology "Mole check" (Bermix Studio), a mole seen through a magnifier, which is clearer than the best alternative found (bare freckled skin). Rejected: an airport bus with the airport's name in large letters, a night bus scene and vans with company text (Airport Shuttle, Lab Supplies), one-to-one teaching with children's faces (Speech Therapy), branded drink crates, and a rubber stamp on a German investment law (Air Cargo "Customs papers").
- Totals after batch 76: 2,314 Unsplash photos in the library and 38 Commons or Flickr item photos; 3 heroes are still also another type's item photo; 3 item photos are still shared by two types; 1 slot still credits Mulberry Digital (Airport Shuttle hero), 2 Bermix Studio (Dermatology "Mole check", Permanent Makeup "Brow microblading") and none Sincerely Media. Heroes still to improve: Speech Therapy, Airport Shuttle.
- Batch 77 (2026-12-21): License Assistance hero: the learner-driver L sign from batch 75 (a letter that is not known in every country, so weak on the first photo test) → a driving examiner with a clipboard pointing a candidate to a car on a cone course (tyhpK_QelPo, Bas Peperzak). Batch 70 rejected this photo for a number plate; checked again at 2,400 px, the plate is out of focus and cannot be read, both people are seen from behind or in profile, and the lettering on one jumper is only partly visible. Rejected for Airport Shuttle: a man loading a bag with an outdoor brand's logo beside a partly visible plate, a vintage car boot, and company-account photos (Holiday Extras).
- Totals after batch 77: 2,315 Unsplash photos in the library and 38 Commons or Flickr item photos; the other counts are unchanged from batch 76. Heroes still to improve: Speech Therapy, Airport Shuttle.
- Batch 78 (2026-12-21): 2 item photos that two business types shared now have their own photo. Container Sales "Container delivery" showed two decorated trucks with no container (`8wzA6oI5EbU`, which Port Handling keeps); it is now a truck carrying one plain, unmarked container over a bridge (`AzapXpDh2no`, blue sky). Beverage Distributor "Soft drinks (crate of 24)" showed empty stacked crates (`8tyKRb0B3iA`, which Wholesale Supplier keeps); it is now a row of unlabelled soda bottles in different colours (`JVSHDB5p4gE`, Amanda Shepherd). It shows the drinks, not a crate. Rejected container photos (shipping-line or machine-maker names readable): `U-ik8ez-z2M`, `JZ0IIWzB52c`, `hr7M1WDcV0Y`, `wH2h-HAlxek`, `mS5b1Df6SkE`, `wLfXSr__uyc`, `uXc4PvF53fE`, `psf4UVSTgCY`, `EoS4ZFRJCJ4`, `3L06tl9bNn8`. Rejected drinks: `6A5UK1pWz7w` (brand on the bottles).
- Totals after batch 78: 2,317 Unsplash photos in the library and 38 Commons or Flickr item photos. One item photo is still shared by two types: the roll-up banner `0GywLiHMUTU` (Printing & Branding, Printing & Design). Heroes still to improve: Speech Therapy, Airport Shuttle.
- Batch 79 (2026-12-21, 19 searches): two heroes and one gallery photo. Speech Therapy hero, an empty lounge (`Q1zJtNdMEQY`), is now a child on the floor with a wooden alphabet puzzle, no face shown (`3Xa4JziXxa0`, NHN). Speech Therapy gallery, twigs in a vase (`9IcKPSQ9G5Q`), is now picture-and-letter puzzle pieces with an adult and a child holding up the apple (`aOfQSijWe9w`, Izzie Renee). Refrigerated Transport hero, a black-and-white parked box truck that Lab Supplies also uses (`crHhZlES310`), is now a plain white trailer truck on the road (`ZhNYKwjRMh4`, Artem Balashevsky); no refrigeration unit is visible. Found: Permanent Makeup "Brow microblading" (`CqEGy4zAmbI`) shows lash extensions, not brows, so it is the wrong subject as well as a studio-account photo. No brow photo passed: `x0r5YvOJFCg` (med spa, nose filler), `cowLgyb63c4` (threading, a clear face), `9pszsLaXh7A` and `FQ8GTuGM590` (eye makeup), `vvdhPp6NHeg` (brand name). Also rejected: `0-r7LSNq1b8` (operator's name on the cab).
- Totals after batch 79: 2,320 Unsplash photos in the library and 38 Commons or Flickr item photos. 2 heroes are still also another type's item photo (Business Registration, Car Rental); 1 item photo is still shared by two types. Still to improve: the Airport Shuttle hero, Permanent Makeup "Brow microblading", and the generic Speech Therapy photos (About: a desk; "Speech assessment": a notebook).
- Batch 80 (2026-12-21, 11 searches): the two generic Speech Therapy photos. "Speech assessment", a blank notebook on a desk (`WDg7DlQmfhg`), is now a hand filling in a form on a clipboard in a bright room (`_9Cdw2Q6ZiI`, Thomas Hoang). About, a desk with a laptop (`kubiNW8MceM`), is now two children, faces hidden, pointing at pictures in a storybook (`zRwXf6PizEo`, Andrew Ebrahim). Looked for and not found: a closer truck for Container Sales "Container delivery" (`AzapXpDh2no` is small in the frame): `9unRFufhNUw` is close and clear but comes from a news organisation's account, `tcVBcdncB8o` and `rDRSI8JfUq0` have brand names, `CtFk1YWtbyw` is dark with a Scania badge, `FLYqy4WmkcI` carries no container. Airport Shuttle: `fRlCJtJ8Vfc` (a passenger van with a luggage trailer) comes from a law-software company's account. Speech Therapy: `EQlTyDZRx7U` comes from a baby-products brand. Customs papers: `Qzq00OKwZ98` and `S4Dv5FWxan8` show a readable certificate.
- Totals after batch 80: 2,322 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still to improve: the Airport Shuttle hero, Permanent Makeup "Brow microblading", Container Sales "Container delivery" (a closer truck).
- Batch 81 (2026-12-21, 5 searches): all 300 About photos viewed on contact sheets, and four of the weakest replaced. Courier Service, a delivery bag with a readable Uber Eats label (`vKbqctqiZEg`), is now a plain taped parcel (`Yji-AlsZpHU`, Jernej Breznik). Tattoo Studio, an almost black photo (`EQucs66pts0`), is now gloved hands tattooing a small design, no face shown (`UVdrN_Wi4P0`, Maixent Viau). Waterproofing, a metal water tank (`qYqDIPB3sik`), is now raindrops standing on a waterproof membrane (`y_V_eqOw7Go`, PJ Wallace). Addiction Treatment, a wall clock and a plant (`BlIhVfXbi9s`), is now a circle of open hands, as in a support group (`fkFNBCQ6kQA`, Alexander Grey). Rejected: `tuT0h09OBw8` (box brand readable), `Kd27X69pYyo` and `vKIc4k6dm10` (a clear face), `GgmZ23grWNY` (readable number plate), `BPxkU4uPq6Y` (a readable address), and the portable-generator results (nearly all from a power-station brand).
- Weak About photos noted for later: Generator Supply (looks like a water pump), Medical Waste (syringes in a travel bag), Photography Class (almost black), Study Abroad (dark), Quantity Surveyor (a generic desk), and Translation and Test Prep Center (near-identical photos of glasses on a book).
- Totals after batch 81: 2,326 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still to improve: the Airport Shuttle hero, Permanent Makeup "Brow microblading", Container Sales "Container delivery" (a closer truck), and the Speech Therapy gallery photo `aOfQSijWe9w` (subject at the right edge).
- Batch 82 (2026-12-21, 7 searches): four more weak About photos from the batch 81 list. Translation, glasses on an open book and almost the same photo as Test Prep Center (`9w0xGs9_3G0`), is now a two-language dictionary page (`5Z8mR4vqJD4`, Edurne). Generator Supply, a machine that looks like a water pump (`-XE7uhxtUHM`), is now a row of large green generators (`wUuq69GGLnU`, Abhijeet Gaikwad); a small label on the cabinets is readable only when zoomed in. Study Abroad, a dark passport (`eUjufrdx_bM`), is now a bright world map covered in pins (`nomAp6_KVXU`, Leandro Barreto). Photography Class, an almost black lens (`MBv1VJ2Q4-Q`), is now hands opening a film camera on a table (`sgY6YgXnFs4`, Sorrawis Chongcharoen); the lens name is readable only when zoomed in. Rejected: `Z2rzBSxvdYQ` (a medical-waste box with the maker's name), `8L87M97U8T8` (generator brand), `DL1tZ1lLT6Q` (a young person, Canon logo), `WxM465oM4j4` (Nikon logo), `oDxWdcR0u74` (calculator brand).
- Totals after batch 82: 2,330 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Weak About photos left: Medical Waste, Quantity Surveyor. The other slots still to improve are the ones listed after batch 81.
- Batch 83 (2026-12-21, 29 Unsplash and 5 Commons searches): all 937 Unsplash item photos were viewed at phone size, then the ones that were too dark or showed the wrong thing were replaced first. Permanent Makeup "Brow microblading", lash extensions, the wrong service, is now a close-up of a full eyebrow (`JQudvIiyLEQ`, Mohamed Marey); Pediatric Clinic "Vaccination visit", a jar of pens, is now a gloved hand holding a syringe (`4-mGRdpO6Ac`, Mina Rad); Paint Shop "Painting service", a hand on a cloth book, is now a hand rolling paint onto a wall (`rMVjOX8nm2U`, Andrew Itaga); Farm Software "Farm records app", a blank board, is now a person using a phone beside a crop field (`Bx7kEzUhNu0`, Tim Mossholder); Beauty School "Braiding course", almost black, is now a braid seen from behind (`ZvPoZtY-0ng`, Tamara Bellis); Event Equipment "Sound and lights", a structure at night, is now a lit stage with microphones (`LHR6tUw8N34`, Magnus Lunay); Solar Energy "Solar water heater", ordinary solar panels, is now a rooftop solar water heater with its tank (`XQ6CeVnlCH4`, Alex Ringer); Soil Testing "Water test for irrigation", drops on a wire, is now a person in a lab coat pouring a water sample (`9WjYv5DjE6g`, Bernard Chama); Generator Supply "Emergency generator repair", dark and unclear, is now hands repairing an electric machine (`W_V16LUnHYo`, Han Dora); Camera Rental "Camera body", almost black, is now a camera body on white (`siz7hRFRatE`, Greg Rosenke); Call Center "After-hours answering", almost black, is now a lit desk at night with headphones (`0YlLwC51hjo`, Darius Cotoi); Thrift Store "Leather handbag (pre-loved)", mixed clothes with no clear handbag, is now a worn leather handbag (`Aqx94H6bi4g`, Zhaoyi Meng); Office Supplies "A4 paper, box of 5 reams", a blurred file tray, is now tall stacks of paper (`12f58hsO1Gk`, fuzier julien); Courier Service About, a parcel half in shadow, is now a courier carrying parcels, seen from behind (`KSQgzzn3dW0`, Maarten van den Heuvel); Medical Waste About, syringes in a travel bag, is now a gloved hand using a medical waste box (`6OYM-k4x2Qk`, Mufid Majnun); Quantity Surveyor About, a generic desk, is now a small wooden house with measuring tapes (`PK6NDtsYy00`, eskay lim). Small labels on the motor, the laptop and the parcels are readable only when zoomed in. Rejected at full size: `dAs9vy68cW8` (a van with a readable plate), `0TlJ7ujCeK0` (generator brand and a face), `vKKO2MXBVOk` (stitches after eye surgery, not brow work), `cOH3j5lQDYo` (a Covid-19 label), `cuqp2Jzz_lY` and `Sct1HTRkzUU` (the company account "RephiLe water"), `V29UWcALNko` (a print shop's account), `Cl-OpYWFFm0` (the studio account "Theme Photos"), the Wikimedia Commons microblading photos (watermarks and full faces).
- Totals after batch 83: 2,346 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Business Registration "Licence renewal" (a craft table), Oil Distributor "Cooking oil (5 L)" (a red liquid) and "Cooking oil (20 L)" (a bottle on sand), Refrigerated Transport "Cold truck hire" (too close to read), License Assistance "Licence renewal help" (stationery), Quantity Surveyor "Payment certificate review" (dark), Vehicle Import "Pre-purchase inspection" (dark), Generator Supply "Generator service" (dark), the Airport Shuttle hero (a readable plate) and Container Sales "Container delivery" (a small truck).
- Batch 84 (2026-12-21, no new searches; the hourly limit was used up, so saved search results were reviewed again): nine item photos, including two from batch 83 that a second review found weak. Permanent Makeup "Brow microblading", an untreated brow with a red eye, is now a neatly shaped eyebrow in close-up (`1E8IcsKadiY`, Andriyko Podilnyk); Camera Rental "Camera body", a camera mostly in silhouette, is now a camera seen from the side on white (`3QbOHeqZnE4`, Maddy); Refrigerated Transport "Cold truck hire", too close to recognise, is now a plain white van in front of snowy mountains (`Dp7d8vPhiM0`, Johannes Andersson); Quantity Surveyor "Payment certificate review", almost black, is now hands working with a calculator (`JhevWHCbVyw`, Towfiqu barbhuiya); Vehicle Import "Pre-purchase inspection", dark and unclear, is now a mechanic's hands under the hood of a car (`c2ZR3x1Zwwg`, set.sj); Business Registration "Licence renewal", a craft table, is now hands filling in an official form (`KgLkBRGyDLM`, Leon Seibert); License Assistance "Licence renewal help", envelopes and a wax stamp, is now hands writing on a form (`oCDvUGPSy94`, Sollange Brenis); Oil Distributor "Cooking oil (5 L)", a red liquid, is now cooking oil poured from a large bottle into a pan (`q7A80rzvIOQ`, atelierbyvineeth ...); Generator Supply "Generator service", dark and unclear, is now the engine side of a large blue machine (`69eRcyL73Uk`, Jonathan Cooper). A small patch on the cook's sleeve and labels on the blue machine are readable only when zoomed in. Rejected at full size: `2GE743btfds` (a container truck with the operator's name), `VSuDitqcrrc` (a container brand and other cars), `Xk1IfNnEhRA` (shipping-line names), `cy9eWccEuJA` (perfume, not cooking oil), `NpTbVOkkom8` (the property company account "Tierra Mallorca"), `U9zkBMx-QHY` (a Covid-19 test certificate), `2gJoIS69BRA` and `InK0X-GDjrQ` (camera brand names), `778IldZFCDk` (operator name).
- Totals after batch 84: 2,355 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Oil Distributor "Cooking oil (20 L)" (a bottle on sand), the Airport Shuttle hero (a readable plate) and Container Sales "Container delivery" (a small truck).
- Batch 85 (2026-12-22, 21 searches): ten item photos, one of them a correction to batch 84. Concrete Cutting "Core drilling", a carpenter working with wood, is now a round hole in a concrete wall (`5rqQIbP9EL8`, boris misevic); Concrete Cutting "Wall and slab cutting", metal grinding, is now a worker cutting paving with a disc cutter (`MON4Sc8rAfk`, Menor Degu); IT Support "Network setup", almost black, is now blue network cables plugged into switches (`_MauPmUJJ08`, U. Storsberg); Metal Fabrication "Window grills and railings", closed shop shutters, is now an ornate iron grill over a window (`MXrFkRqT0bc`, Giovanni L.); Motorcycle Parts "Fitting", dark and unclear, is now hands fitting a part to a motorcycle engine (`NIV7xNUGMbM`, Mick Haupt); Flooring Install "Tile laying", a tile pattern with no work shown, is now floor tiles being laid, with mortar and tools (`_sCavvK5Gbg`, Raymond Petrik); Fire Safety "Fire alarm installation", a fire extinguisher, is now a red fire alarm call point on a wall (`v2WdGv6n_mc`, Jakub Żerdzicki); Taxi Service "Airport pick-up", a dark road seen from far away, is now a yellow taxi sign on a car roof (`Eux9o_XFEEg`, Markus Spiske); Airport Shuttle "Hotel to airport", a dark hotel luggage trolley, is now suitcases loaded in the back of a van (`OIXq_nybBK0`, Alexander Schimmeck); Generator Supply "Generator service", a blue machine that is hard to recognise (`69eRcyL73Uk`, chosen by mistake in batch 84), is now an open engine with its belt and filter (`QNY4z2AfQqE`, Yuriy Vertikov). Rejected at full size: `YfDOeb52PRA` and `gkgLYinrRtM` (company accounts), `2eGbjZfjiuk` (the company account Holiday Extras), `xlOr1l_qA1w` (minibus with a readable plate and text), `Lj45kA4yQd8` (a brand on the ear protection), `f7EQyJe2Tr8` (a readable name badge), `OG__S66O778` (a car brand), `pmeBVTGFCFI` and `LwAAzsfUm7Y` (trucks with a brand name or a readable plate).
- Totals after batch 85: 2,365 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Oil Distributor "Cooking oil (20 L)", the Airport Shuttle hero (a readable plate), Container Sales "Container delivery" (a small truck) and Metal Fabrication "Gates and doors" (black and white).
- Batch 86 (2026-12-22, 24 searches, after viewing all 937 item photos again at phone size): sixteen item photos. Fruit Orchard "Avocados", mixed fruit, is now ripe avocados, one cut open (`cueV_oTVsic`, Gil Ndjouwou); Farm Producer "Tomatoes", a whole street market, is now a crate of ripe red tomatoes (`LWm1LmUTb5I`, Natalie Parham); Vegetable Farm "Green peppers", many kinds of vegetables, is now a pile of green peppers (`GyTaoOAgQVc`, engin akyurt); Spice Farm "Turmeric", blurry and unclear, is now turmeric powder on a spoon beside whole turmeric (`IG0aSfHhXxQ`, Valentin Balan); Oilseed Farming "Sesame for local buyers", dark and unclear, is now sesame seeds in close-up (`CLpOc3hwQfE`, Mahdi Kordi); Electronics & Appliances "Blender 1.5 L", a bowl of salad, is now a blender jug full of fruit and greens (`LbJ_jSAepKM`, Andrea Niosi); Furniture & Decor "Made-to-measure furniture", clothes hanging in a wardrobe, is now a carpenter measuring wood (`p5JcD-_13ek`, Ryno Marais); Hospitality Training "Food and beverage service", a table flower arrangement, is now a waiter carrying a tray of drinks (`hEC6zxdFF0M`, Kate Townsend); Home Healthcare "Wound dressing at home", a bag of supplies, is now gloved hands dressing a leg (`5TFzrNgl9bA`, Dariusz Czapski); Nursing School "Caregiver course", a dark mask and stethoscope, is now a caregiver's hands over an older person's hands (`9MTqeBaAOlU`, Dulcey Lima); Metal Fabrication "Gates and doors", a black and white padlocked gate, is now a purple metal gate (`blnh86bY3b0`, Linda Pomerantz Zhang); Pool Construction "Pumps and filters", pool water with no equipment, is now two blue water pumps with pipes (`2Z7K3Oxig98`, Jahhid Fitrah Alamsyah); Paint Shop "Exterior paint", a dark paint tin, is now a house with bright blue walls (`JSew6RPL72k`, Lluvia Morales); Environmental "Environmental impact assessment", bins cut off at the bottom of the picture, is now a field worker checking a sample cage by the water (`HYvX5EDVf_0`, Stephen McFadden); Auto Body Repair "Dent and scratch repair", very dark, is now a dented and scratched car body (`1TSxivXLy-M`, Everett Pachmann); Car Wash "Full wash (inside and out)", a frosty surface that is hard to recognise, is now a soapy hand washing a car wheel (`psvYMFeJfD4`, Nik). Rejected at full size: `qF_h7ovehCk` (car badge), `QnGK3L_gKuA` and `_m2ZA9J_Ik8` (company names), `IbBaHMNiICw` (shirt text and a brand box), `YgONpSF3Q28` (pills in the hand), `fT4SwA83jH4` (shipping-line names), `oucpkKO-BjU` (yellow bottles that look like juice), `dHXw8yEEpew` (an organisation's account).
- Totals after batch 86: 2,381 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: the Airport Shuttle hero (a readable plate), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery" (a small truck), Prefab Buildings "Delivery and assembly" (only a crane tower) and Physiotherapy "First assessment" (dark).
- Batch 87 (2026-12-22, 27 searches, after viewing all 937 item photos again): eleven item photos and one hero. Prefab Buildings "Delivery and assembly", only a crane tower against the sky, is now a crane setting a wall panel in place (`houQ0zDBVHQ`, Arc Sotto); Flower Export "Roses (50 cm stems)", one garden rose on a bush, is now a stack of cut red roses (`U4k3cHqvab4`, Karl Moore); Horticulture "Potted plants", a hedge with no pots, is now rows of potted plants in a greenhouse (`FMeyLuiUdMw`, Phil Hearing); Event Management "Party planning", very dark string lights, is now a party table with balloons and sweets (`hm3efUMoReg`, Sirio); Eco-Lodge "Guided nature walk", dry land with nobody walking, is now a group walking on a forest path, seen from behind (`uTEUQ2b5iI4`, Lukas Allspach); Religious School "Weekend classes", a dark, empty classroom, is now people reading together at a table, no faces (`HQorO9JqAEE`, Jonny Gios); Sleep Clinic "Sleep consultation", English letter tiles that need reading, is now a person asleep on a white bed, face hidden (`CwIU33KGToc`, Vladislav Muslakov); Gym & Fitness "Day pass", a dark black and white gym, is now a bright gym with rows of dumbbells (`CQfNt66ttZM`, Danielle Cerullo); Mental Health "First counselling session", a pale, almost empty room, is now two chairs facing the room, ready for a talk (`sgD7KEe9Zs8`, Franco Debartolo); Call Center "Customer service line", a handset lying on wood, is now a desk phone in an office (`Dkn8-zPIbwo`, Julian Hochgesang); Immigration "Residence permit advice", black and white handwriting, is now two passports with papers (`FjglQyWfkpQ`, Jakub Żerdzicki). Hero: Airport Shuttle, a van with a readable number plate, is now a passenger van on the road (`CuTNGnapPEk`, Mehan Talukder). Rejected at full size: `8ByBvAXwFEc` and `77-L2NUgWME` (clothing logos), `HtBlQdxfG9k` (company name on a shirt), `f7EQyJe2Tr8` (staff badge), `QMU1z6ReS5A` (names on boarding passes), `CjigOJcw9Lw` (company name and phone number), `m27OTMegUyA` (machine brand), `U2H4Br0_NLs`, `lVWozBOVY2M`, `kHOTDd7Cw3s` and `h57yBjr2N4o` (company or organisation accounts), `pbUWW-CBoqY` (a clear face), `0ot8vTbBKRg` (reads as holding hands).
- Totals after batch 87: 2,393 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Physiotherapy "First assessment" (dark), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery" (a small truck), Pool Construction "Pumps and filters" (industrial pumps), Engineering "Structural design" (blurry), Public Health "Health worker training" (no training shown).
- Batch 88 (2026-12-22, 40 searches): eleven item photos. Chinese & Asian "Beef noodles", noodles with no clear beef, is now a bowl of noodles with large pieces of beef (`CKW1aQ_s9z0`, Charles Chen); Metal Fabrication "Steel structures", a dark metal frame against the sky, is now a steel building going up (`0djnSflGkow`, Nojood Al Aqeel); Lab Supplies "Reagents", dim, empty-looking bottles, is now hands mixing coloured chemicals in a flask (`H9t723yPjYI`, Alex); Quantity Surveyor "Cost estimate", a blurry calculator, is now a calculator and pen on worked figures (`Vs6ip7fsld8`, Aaron Lefler); Test Prep Center "IELTS preparation", letter tiles that need English to read, is now adults writing an exam while a supervisor watches (`N8N71q_rMoM`, Vitaly Gariev); Engineering "Structural design", a blurry drawing, is now hands working on rolled building plans (`4UcHg1EFhl4`, engin akyurt); School Supply "School uniforms", a dark row of children's legs, is now a school blazer with a tie and badge (`QaYcPAO6SIc`, ROBIN WORRALL); Wholesale Supplier "Rice, 50 kg bag", sacks of mixed beans and grains, is now hands in a large basket of white rice (`EtGcf0zDaLc`, Helena Pfisterer); Moving Service "Packing materials", a plain white box, is now a cardboard box with rolls of tape (`4W_3rlaZxvE`, Hugo Clément); Medical Tourism "Treatment planning call", a blurry hand on a keyboard, is now a doctor, seen from behind, on a video call (`JyPAY9-WNE8`, Vitaly Gariev); Online Learning "Recorded course", a screen with an English slogan, is now headphones beside a laptop (`FnR2U1lXsBQ`, Dan Farrell). Rejected at full size: `2GE743btfds` again (company name on the cab), `TtyY0tr7_as` and `ZRVSxFkbUss` (company accounts), `cbEvoHbJnIE` and `qDgTQOYk6B8` (exam brand names on the pencil), `QQrIwDtOj4c` (a readable variety name and claim), `mQ4dmENW2sM` (calculator brand), `2beCqCd8mAc` (lentil soup, so the wrong dish for Shiro), `d21p_xkPoMA` (blurry box).
- Totals after batch 88: 2,406 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Physiotherapy "First assessment" (dark), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery" (a small truck), Pool Construction "Pumps and filters" (industrial pumps), Public Health "Health worker training" (no training shown), Ethiopian Restaurant "Shiro" (dark), Language School "English for beginners" (letter tiles).
- Batch 89 (2026-12-22, 6 searches and results saved from earlier batches): ten item photos. Sports Equipment "Football", old, worn-out balls, is now a clean black-and-white football on grass (`XnNkkw9H9Jc`, Carlos Felipe Ramírez Mesa); Web Development "Online shop", code on a screen, is now someone paying by card on a laptop (`Q59HmzK38eQ`, rupixen); Wig Shop "Synthetic wig", strands that look like coloured yarn, is now a bright pink wig on a mannequin (`dMwxvojKy9M`, Yns Plt); Law Firm "Contract review", a blurry pen, is now hands turning the pages of a document (`ecHGTPfjNfA`, Anastassia Anufrieva); Environmental "Waste plan", bins in an alley, is now recycling, compost and landfill bins with picture labels (`oBEM5Iii5ow`, Yosuke Ota); Diagnostic Lab "Lipid profile", empty tubes, is now a pipette filling sample tubes (`pwcKF7L4-no`, Louis Reed); Feed Mill "Dairy concentrate", a dark texture that is hard to recognise, is now dairy cows feeding in a barn (`g9yMPXrlZDk`, Joachim Süß); Teacher Training "Classroom management workshop", empty chairs, is now a teacher writing on a full chalkboard (`NGxk5h3fVYQ`, Vitaly Gariev); Language School "English for beginners", letter tiles that need English to read, is now adults writing in a class (`hINQI_at1HM`, Giu Vicente); Landscaping "Lawn and garden care", a dim yard with a shed, is now someone tending a garden (`JCZ2pE-Szpw`, Priscilla Du Preez 🇨🇦). Rejected at full size: `W_uDEmTq0po`, `oL-gSFVpI6A` and `CX3LtR-AilA` (shoe brands), `ShB9pI4mpRg` and `VhxMsH9Z2O0` (organisation accounts), `qSjkusr_QQg` (handwritten names on blood tubes), `lC2XCBDIhDc` (police), `l0E0Y1TdzxE` (sales training, clear face), `WvZot2OyWLo` and `uwpo02K55zw` (laptop and phone logos), `X-rZE9BVXDs` and `4Q-shS_wSqo` (shop names, faces), `33-4meHjqfg` (showing paintings, not guiding), `_9FfkGapX58` (shop sign). A type must have one entry in section A of `picks_added.py`: a second one is silently replaced by the later one.
- Totals after batch 89: 2,416 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Sports Equipment "Running shoes" (worn), Generator Supply "Generator sale" (a solar panel), Glass & Aluminum "Broken glass replacement" (blurry), IP Lawyer "Trademark registration" (boxes with drawings), Security Services (no guards shown), Cultural Guide "City walk" (untidy street), Law Firm "First consultation" (empty chairs), Physiotherapy "First assessment" (dark), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Public Health "Health worker training", Ethiopian Restaurant "Shiro".
- Batch 90 (2026-12-22, 39 searches): nine item photos. Glass & Aluminum "Broken glass replacement", a blurry workbench, is now a cracked pane in a wooden frame (`Uu5K-7gDBds`, Mick Haupt); Landscaping "Lawn and garden care", someone tending vegetable beds, with no lawn, is now a lawn mower on the grass of a flower garden (`ZmcOLTGdMbQ`, Marc Pell); Law Firm "First consultation", empty office chairs, is now two people going through documents at a table (`Mqc-m8kgxkg`, Amina Atar); Security Services "Event security", stacked metal barriers, is now two uniformed guards on patrol, seen from behind (`NVqoVfW7XyI`, Philip Myrtorp); Security Services "Guards for homes and offices", a front door with nobody there, is now a guard post at a gated entrance (`wt4fZOyiuwY`, Matthew Bybee); Cultural Guide "City walk", an untidy street, is now a small group walking past old, colourful houses (`I6jWUO4aIkk`, Annie Spratt); Web Development "Business website", code on a screen, is now colourful sketches of web pages (`D-_zRKxP9Rw`, Hal Gatewood); Teacher Training "Early childhood teaching", empty adult chairs, is now a kindergarten room with small tables and play houses (`S76pM9zZrAE`, Camila Mofsovich); Feed Mill "Dairy concentrate", cows eating fresh grass, not concentrate, is now cattle eating ground feed from a trough (`EMvo_ofE6jQ`, Reilly Cook). Two of them replace batch 89 photos that did not quite match their item. The first choices for Security Services were replaced after review: `YQ9aFeawqeo` (bystanders' faces) and `8FxJi5wuwKc` (a readable street address). Rejected at full size: `yCJ2Zmamqps` and `Xk7FF6LD8Cg` (shoe brands), `RBvab1wQmSw` (shoe brand), `i_6nBzkwqNs` (lettering on the shoe), `ZF4eTo3_gXc` (dirty shoes), `NIqT6AAffb0` (a casual shoe, not for running), `cglV-zTqd7k` (maker's name on the engine), `eVpZxkNY3bw` (a readable name in the logo sketches), `sQcFcFImSg8` (clear face), `ELqLNB26-18` and `D4jB19C9Eg8` (company account), `n3ChdGoXEYc`, `AKKhZqyLeJ4`, `XH8chLuj02g`, `zJYMJIrQYTE`, `uL9fpsfJhK0`, `_vsxnS-0eHk`, `MeTEZ0Uk99c`, `8DTIQ_Klxho` and `EQ-53WaTNC4` (organisation or business accounts), `eS-zdxJ6SjA` (faces, shop signs), `w0MNOldQXjo` (name badge).
- Totals after batch 90: 2,427 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Sports Equipment "Running shoes" (worn), Generator Supply "Generator sale" (a solar panel), IP Lawyer "Trademark registration" (boxes with drawings), Security Services "Guards for building sites" (a locked gate), Tourist Info "Guide booking" (a waterfall), Physiotherapy "First assessment" (dark), Teacher Training "Classroom management workshop" (a maths board, no class), Web Development "Website care" (code), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Public Health "Health worker training", Ethiopian Restaurant "Shiro".
- Batch 91 (2026-12-22, 36 searches): nine item photos. Sports Equipment "Running shoes", old, worn shoes, is now a new pair of plain sports shoes (`PiTfMhz1HiI`, Rauf Alvi); Tourist Info "Guide booking", a waterfall with no people, is now a group hiking in line through a green valley (`Ms_p0I5DQSM`, nika tchokhonelidze); STEM Robotics "Coding for kids", a code symbol on a plain background, is now a child's hands on a laptop (`zniM2Qqaxv4`, Vlad Deep); STEM Robotics "Holiday tech camp", an adult touching a robot hand, is now toy-brick robots on the floor with children behind (`dFpMNW0Z4FU`, Cedric Folliot); Real Estate Developer "Site visits", a dark skyline of cranes, is now people in helmets inside a building under construction (`qpdoTHwqkVc`, Glenov Brankovic); HR & Recruitment "Recruitment", someone signing papers, is now a handshake across an interview table (`qFSQFSmfZkA`, Mina Rad); Auto Parts & Garage "Car service", an engine with nobody working on it, is now a mechanic checking a car's oil (`xro1U863p64`, Erik Mclean); Marketing Agency "Social media management", a laptop showing a known social site, is now a phone on a tripod filming a product scene (`AJRZMx9XV7M`, Mona Jain); Mailing Service "Bulk mailing", flyers in a letter slot, is now many blank envelopes side by side (`uGcDWKN91Fs`, Joanna Kosinska). Rejected at full size: `_QvszySFByg` (used first, then replaced after review because motion blur hid the shoe), `dVahTuF8Y_o`, `0-90a4mjs4o` and `yeTOCAAGtg0` (shoe brands), `unr_EwrqN7Y` (a named rescue organisation), `nph4VqOgqck`, `J1VAByBz2fU`, `EbF44cX9PdI`, `CEmKlsok8xU` and `lZpaieF1Gew` (shoe brands or lettering), `24zAUw5c2R4` (a training mannequin that looks like a patient), `f9IsBfFTudM` (a builder, not a guard), `b1VDquOq90w` (clear face), `yhNVwsKTSaI` (a real transit map), `KWZMx4T8Y1k` (industrial pumps, no better than the current photo), `MTqaqBY6lfA` and `IEiAmhXehwE` (barcodes, printed company boxes), `v0kbxemxCX8` (a stationery shop), `rEqEQK_DFJE` (number plate), `5aiRb5f464A` (readable notes), `w00FkE6e8zE` and `q4-N9h6vx8w` (company or organisation accounts), `pyX20r3Z-1Y` (a metro station, not an airport), `juHayWuaaoQ` (an old Unsplash upload address that the app does not support).
- Totals after batch 91: 2,436 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Generator Supply "Generator sale" (a solar panel), IP Lawyer "Trademark registration" (boxes with drawings), Security Services "Guards for building sites" (a locked gate) and "Event security" (a snowy street, no event), Physiotherapy "First assessment" (dark), Teacher Training "Classroom management workshop" (a maths board, no class), Web Development "Website care" (code), Immigration "Document translation" (a page of English text), Airport Greet "Meet and greet" (a dark sign), Import/Export "Customs paperwork" (dark), Moving Service "Home move in the city" (house plants), Data Entry "Scanning and indexing" (wooden drawers), Marketing Agency "Campaign" (an English word), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Public Health "Health worker training", Ethiopian Restaurant "Shiro".
- Batch 92 (2026-12-22, 41 searches): nine item photos. Fish Farm "Tilapia, whole", live orange fish crowded together, is now a fresh catch of whole tilapia (`WkFEqQcynb4`, Aldward Castillo); Airport Greet "Meet and greet", a dark sign, is now a traveller walking with a suitcase (`lT_uN_5atEw`, Gabrielle Henderson); Water & Sanitation "Borehole and pump service", pipes on an indoor wall, is now a hand pump on a well (`woy8U7SnWCo`, Herbert Goetsch); Spa & Wellness "Couple package", a room with a single massage bed, is now a treatment room with two massage beds (`19ZWwQZDgMs`, Andreas Andreas Conrad); Teacher Training "Classroom management workshop", a maths board with no class, is now a class of students at their desks, seen from behind (`wjCYyd_KppE`, Zach Wear); Public Health "Health worker training", a stethoscope and pills, with no training shown, is now a group at a training session, seen from behind (`w1FwDvIreZU`, Sam Balye); Nursing School "Nursing diploma program", a graduation cap with nothing about nursing, is now a nurse in uniform with a stethoscope (`bNXOexRUDBQ`, Kristine Wook); Entrepreneurship "Start your business workshop", rows of empty chairs, is now people taking notes at a small workshop (`WFItslWB89M`, Douglas Lopez); Physiotherapy "First assessment", a very dark photo, is now hands checking a patient's wrist (`qxERVufuu8Y`, Andreas Andreas Conrad). Rejected at full size: `CVcIMnH_7so` (looks AI-made), `9Pspyy5lEMw` (a jacket, not a shirt), `pbM_RQ2Dnx4`, `BKYeLLB1OxI` and `DyM3Cv1r4I0` (brand labels), `XjlyFT-ibd0`, `XYGuytPoYHI`, `QWw_bNLBtM8`, `kUqqaRjJuw0`, `mKYf6jV-rYo`, `OxdnFg-I3Lc`, `0FTI9ceTUOc`, `V197_623ih8`, `POlu6snb-wQ` and `mfW6CofzRCM` (company or organisation accounts), `HIheRKI9mTs`, `vBg0dxwfIYM` and `LzBMjkvZfh8` (clear faces), `8UX9VsB16Ak` (looks like a render), `JyzeMA7e0R8` (an ambulance and airport signs), `0u4N4W-_TwY` (denim, not linen), `S6OvsSwm5sE` (boxes decorated with flowers), `cW1VBoBXQ2M` (dark), `BUXdQh53eis` (a telephone being wiped), `EAF5iyvJMLk` (hand soap).
- Totals after batch 92: 2,445 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), Data Entry "Scanning and indexing" (wooden drawers), Marketing Agency "Campaign" (an English word), IP Lawyer "Trademark registration" (boxes with drawings), Security Services "Guards for building sites" (a locked gate), Web Development "Website care" (code), Immigration and Translation "Document translation" (a page of English text), Import/Export "Customs paperwork" (dark), Cleaning Services "Office cleaning" (an empty corridor), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro".
- Batch 93 (22 Dec 2026): six item photos replaced. Translation "Document translation" (an English dictionary page, now speech bubbles in many languages), Immigration "Document translation" (an English dictionary page, now a wall of words in many languages), Data Entry "Scanning and indexing" (wooden card drawers, now an office printer and scanner), Boat Transport "Goods by boat" (a distant ferry with no goods visible, now a boat loaded with furniture), Cleaning Services "Office cleaning" (an empty corridor, now workers cleaning office windows), Marketing Agency "Campaign" (an English word, now a loudspeaker). Rejected: moving vans and generators with company names, an engine wash with a readable number plate and a recognisable face.
- Totals after batch 93: 2,451 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Security Services "Guards for building sites" (a locked gate), Web Development "Website care" (code), Import/Export "Customs paperwork" (dark), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro".
- Batch 94 (23 Dec 2026): eight item photos that were misleading or unclear are replaced: Test Prep Center "TOEFL preparation" (hands writing in a lined book with a red pencil), Adult Literacy "Next level reading" (an adult leafing through a book), Pharmacy & Drugstore "Digital thermometer" (a hand holding one), Perfume Shop "Oud oil 12 ml" (a small bottle of amber perfume oil), Mailing Service "Business address" (rows of numbered private mailboxes, black and white), Fashion & Clothing Store "Hand-woven cotton dress" (a loose woven dress seen from behind), Special Needs "First meeting with the family" (people talking over coffee at a table) and Study Abroad "First advice session" (a globe and books on a desk). Not used: a reader holding a readable copyrighted novel, an exam paper with a branded pen, a car engine wash with a readable number plate and face, and a farmer with a sprayer whose face is recognisable.
- Totals after batch 94: 2,459 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Security Services "Guards for building sites" (a locked gate), Web Development "Website care" (code), Import/Export "Customs paperwork" (dark), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro".
- Batch 95 (23 Dec 2026): seven item photos that were misleading or unclear are replaced: Fashion & Clothing Store "Hand-woven cotton dress" (a white cotton dress with embroidered flowers) and "Linen shirt" (a linen shirt being worn), Notary Public "Certified copies" (a sealed envelope and a seal stamp), Web Development "Website care" (sketches of website pages), Import/Export "Customs paperwork" (a tall stack of papers), Solar Energy "Solar water pump" (pumped water pouring into a field) and Security Services "Guards for building sites" (staff in safety vests at a site gate). Not used: moving photos posted by moving companies, a floor-cleaning photo that looks AI-made, and a form showing real personal data.
- Totals after batch 95: 2,466 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro".
- Batch 96 (23 Dec 2026): all item photos were checked again on overview sheets, and seven weak ones are replaced: Oncology Center "Second-opinion review" (brain scans on a tablet), Chiropractic "Posture assessment" (a model of the lower spine), Fish Market "Nile perch fillet (1 kg)" (fresh white fish fillets), Souvenir Shop "Handwoven scarf" (a row of colourful scarves), Safety Training "Workplace safety briefing" (yellow safety helmets), Visa Service "Visa extension help" (a passport held up in an airport) and Ambulance Service "Event standby" (a parked ambulance). Not used: solar pumps, group workshops and moving boxes posted by company accounts, generators with brand names, and photos with recognisable faces.
- Totals after batch 96: 2,473 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Law Firm "Contract review", Language School "Placement test" and Image Consultant "Team workshop" (blurry), Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro".
- Batch 97 (2026-12-23): eight weak item photos replaced. Law Firm "Contract review" (ilSnKT1IMxE, reading glasses on a printed document) and "Court representation" (YFz39MOmxnQ, a justice statue with a gavel), HR & Recruitment "HR policies" (xQsoV7Zf5iw, an office binder), Juice Bar "Spris" (Y0K2yZqLryk, layered yellow and red juice), Water & Sanitation "Water tank cleaning" (gRRFvq0ewaI, two green tanks beside a house), Cosmetic Dentistry "Veneers" (WvVW7mRaZE8, four veneers), Agrochemical "Insecticide, 1 L" (DXQ4ZGzGN5I, beetle larvae eating a potato leaf), Image Consultant "Team workshop" (nil1zgH28dc, fists together over a table). Rejected: WDf1tEzQ_SY (a carved "(R)" that may be an organisation's emblem), KzmhiJJ041M and RCQnbyQsnUg (smiles whose descriptions name dentists, so probably patients), mDmYTytLFMA (recognisable client, brand sticker), tj1kHwu7teQ (maker's name), 4_TYsMnML60 (number plates), h43DFZjMcDw (company account).
- Totals after batch 97: 2,481 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Language School "Placement test" (blurry), Barber Supply "Barber cape" (a whole barber shop), Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro".
- Batch 98 (2026-12-24): all item photos were checked again on overview sheets, and nine weak ones are replaced: Heavy Equipment "Dump truck hire" (mnHhOwTCBfU, a yellow dump truck crossing a stream), Roofing Contractor "New roof" (QxFmvKlsxas, a clay tile roof close up), Lake Cruise "Sunset cruise" (LNPMEcPdBcs, a covered tour boat on a lake at sunset), School Bus "Morning trip only" (apP7443MXIQ, the front of a yellow school bus), Security Consulting "CCTV planning" (caEbYI9b9iA, a security camera with sensors and a phone), Fertility Clinic "First consultation" (ai5uaJfRFxc, a doctor writing notes beside a stethoscope), Oilseed Farming "Niger seed (noug)" (9KxdouH-_lg, small black seeds in a wooden bowl), Exam Prep "Practice exams" (evixqxe715k, a pocket watch on handwritten maths work), Canteen Service "Lunch plate" (9iDRF3gVngk, a canteen tray with stews and flatbread). The seeds in 9KxdouH-_lg are cassia (sickle senna), which look like noug; no free noug photo was found. Rejected: cbEvoHbJnIE (exam brands on the pencil), ioenOdB5cHc (company name), Dg_vH-Biy9w (roofing company account), -L579XCtBiU and BzpifKdSbwU (machine makers' names), 8Sh_aGR5xGk and b61XI4EVnlU (faces), V37iTrYZz2E (oil brand), gM1f9RI-eIo (photographer's watermark). Batch 97's "Contract review" photo shows a printed document in Finnish, not clearly a contract; its description is corrected.
- Totals after batch 98: 2,490 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Language School "Placement test" (blurry), Barber Supply "Barber cape" (a whole barber shop), Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro", Air Cargo "Customs papers" and Exam Prep "Grade 8 exam preparation" (dark), Agri Supplies "Hand sprayer, 16 L" (tiny person), Car Battery "Car battery 45 Ah" (unclear).
- Batch 99 (2026-12-24): all About and gallery photos of the 300 types (1,118 different photos) were viewed on overview sheets for the first time, and ten weak photos are replaced: Fruit Orchard About photo (Mcwg75fwYkM, a grassy path between rows of apple trees), Fruit Orchard gallery photo (ux9s42fNbqQ, red apples on a branch), Flower Export About photo (7CMyXjVCFyI, rows of flowers in a greenhouse), Prefab Buildings gallery photo (NvRI_oL0hBY, a yellow container building), Prefab Buildings gallery photo (gVa3uv7dJoA, a small metal-clad house with lit windows), Insulation gallery photo (XVERSa4O3Pk, insulation wool between ceiling beams), Flooring Install gallery photo (j739OjALANg, wood-look floor planks close up), Waterproofing gallery photo (nbwmNehHvis, water drops standing on a sealed surface), Electronics & Appliances gallery photo (Wx23XPAlseI, a television in a bright living room), Language School "Placement test" (IhWYiwSxm8g, colourful letter tiles). Rejected: Gg-EIrKByYA (sprayer maker), Ac_6K-ELfJg and oXGlh4Dc-Do (company or brand names), vnKQAtJWt3A (app logos), OsSmT_aSpjA (sauna company), wmWfmaafetY (car make and plate), G6ZB_H9482A (brands), RLgk20TT_6Y and XUurJ1Ic5xQ (truck and maker names), JXyY3jRV9oI (software company), tw_2KG48-vg (forklift maker). Wikimedia Commons answered 429 (rate limit) to the noug search, so it is still to do.
- Totals after batch 99: 2,500 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Barber Supply "Barber cape" (a whole barber shop), Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro", Air Cargo "Customs papers" and Exam Prep "Grade 8 exam preparation" (dark), Agri Supplies "Hand sprayer, 16 L" (tiny person), Car Battery "Car battery 45 Ah" (unclear). Weak About and gallery photos still to replace: Truck Stop (container with a company name), Fitness Wear (a brand name on bottles; plain leggings), Call Center (empty meeting room, home desk), Medical Waste (empty corridor), Vehicle Tracking (paper map), Waterproofing (building site from above), Auto Body Repair (cluttered workshop).
- Batch 100 (2026-12-24): ten weak gallery photos replaced: Aviation Training (AuThlmVTXU0, the cockpit of an airliner on the ground, was avvyNj7FWb8), Aviation Training (hRz5UOB5nxw, a small plane's cockpit above the clouds, was _EIwgIWQh7A), Call Center (pYlBAu3de0w, rows of desks with computers, was 0sT9YhNgSEs), Medical Waste (J4OQbHc1p_0, a yellow waste bin beside an oxygen cylinder, was -olz676A3IU), Addiction Treatment (EClL92YshcE, two armchairs in a quiet room with a tissue box and a clock, was kubiNW8MceM), Vehicle Tracking (fa0W_PffNd4, a row of plain white vans seen from above, was yg8Cz-i5U30), Auto Body Repair (kE__1vnDxg4, a crashed red car on a recovery truck, was GsocPx8ziyg), Waterproofing (nmIpX-OGCG0, a coated flat roof seen from above, was PqRvLsjD_TU), Fitness Wear (eRINBXKOqIA, a runner in leggings and a sports jacket in a forest, was JD5eR11AMMY), Adult Literacy (xcvXS6wDCAY, an adult writing in a lined notebook, was 2LJ4rqK2qfU). Rejected: dbNjwSG_CR0 (readable book covers), evzaeJKXd6c (a hiking map with place names), 2TeWuR3bV4Q (street name and part of a face), R7-X7O0Wjcs (haulage company name), OUgc3QGknEc (map company logo), Ugnm0F4e00U (readable notices), WY_G4O1KanI (map app logo), OYtFO_heZ1Y (container company name), 8_G8U8tvDIw (3D render), faDGUvciHeo and bE6k8SQT2FQ (brand names), PhwbTwdZ3f4 (readable book titles), 2jp2V74sjnw (number plate), E-HfF2S0S8E and RdmLSJR-tq8 (company accounts), n9M39ecNXoU (car model name). Wikimedia Commons still answered 429 to the noug search.
- Totals after batch 100: 2,510 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Barber Supply "Barber cape" (a whole barber shop), Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro", Air Cargo "Customs papers" and Exam Prep "Grade 8 exam preparation" (dark), Agri Supplies "Hand sprayer, 16 L" (tiny person), Car Battery "Car battery 45 Ah" (unclear). Weak gallery photos still to replace: Truck Stop (container with a company name), Fitness Wear (a brand name on bottles), Call Center (home desk), Sleep Clinic (dark rooms, crumpled sheets), STEM Robotics (dark close-up), Body Sculpting (water fountain).
- Batch 101 (2026-12-24): twelve weak gallery photos replaced: Butcher Shop (b77VHP8osug, raw steaks beside a cleaver, was PG02K4OnvQo), Fish Farm (udVjzhI9gXs, round fish-farm nets in the sea, from above, was 0rHA9d_tS_U), Home Healthcare (c5YrwCxEwlc, a carer's hand checking a pulse beside a stethoscope, was IJ0KiXl4uys), Construction Company (i6V6diaf71A, hands laying a block wall with a trowel, was PqRvLsjD_TU), STEM Robotics (lsZbAa6FsyQ, a small robot car with camera eyes, was wSTCaQpiLtc), Business Registration (5kCKpKHvWt4, an Open sign on a shop door, was dww9tgI7x4Y), IP Lawyer (SUp2xgMvyXQ, a justice statue and a judge's gavel, was ZSPBhokqDMc), Irrigation (3f7AWW0YWAA, young plants beside drip pipes, was U5w3Z7fAy5Y), Tile & Flooring (vMBO4yopCFc, a patterned stone tile floor, was yg-nrRoZcw0), Body Sculpting (Q3t49sVquH0, a body measuring tape, was CsqHFS6ZXfM), Sleep Clinic (NLSC3rBjYPg, a bedside lamp and clock next to a bed, was F2SrBdv9swk), Sleep Clinic (Mw55efS-Ws0, a person asleep, seen from above, face hidden, was -R2uNyGmeM4). Rejected: l9vXx8aEYJ8 (maker's name on the knife), vN5s_G5SPkY (maker's name on the gauge), LdT9i38xEpU (maker's name on the instrument, part of a face), ZO-wUhH9_4A, mcHXDyANaMM, QsdV1KhCqys and PS_-DwoNUJ4 (company or organisation accounts), a_ldJ0EzbLI (lens maker's name), ijSX7T_JDwQ (a toy shop with packaging).
- Totals after batch 101: 2,522 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Barber Supply "Barber cape" (a whole barber shop), Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro", Air Cargo "Customs papers" and Exam Prep "Grade 8 exam preparation" (dark), Agri Supplies "Hand sprayer, 16 L" (tiny person), Car Battery "Car battery 45 Ah" (unclear). Weak gallery photos still to replace: Truck Stop (container with a company name), Fitness Wear (a brand name on bottles), Call Center (home desk), Sleep Clinic (dark main and first photos), Car Battery (a gear knob), Mental Health (a vase), Surveying (a fence), Speech Therapy and Test Prep Center (pencils), Virtual Assistant (blank papers), Generator Supply (few generators), Fertility Clinic (an empty hall).
- Batch 102 (2026-12-24): nine weak About and gallery photos replaced: Extension Services (b72oCteHMhg, maize growing on green hills, was zOVRgigQMQA), Organic Certification (GjGNs3P4NHI, bright green terraced fields, was zOVRgigQMQA), Mental Health (Zyx1bK9mqmA, a group of people joining hands, was 9IcKPSQ9G5Q), Public Speaking (rAoQn6kwv64, a microphone facing rows of red seats, was ujTIkY_OAas), Event Management (LETdkk7wHQk, a microphone in front of a crowd, was ujTIkY_OAas), Reflexology (shlQ0Y190No, bare feet beside a bowl of salts and petals, was aof9V5B3EmQ), Car Battery (Fd6osyVbtG4, a mechanic's hand with a spanner over an engine, was uOMG6m4-n1k), Virtual Assistant (weJ7qyjHYwk, a hand ticking off a checklist, was ck0i9Dnjtj0), Fertility Clinic (About) (OfxmdkoyeX4, a parent's hands holding a newborn's feet, was zwZpdhoTbU0). Rejected: sQN0N4_T6K0, 2MH5KECTvz8 and kRNZiGKtz48 (company or website accounts), QBGC0kEVAfk (part of a baby's face), bKGpAV4gFnc (maker's name on a case), h6pUcouJ9BA (readable printed pages), CtFk1YWtbyw and XUurJ1Ic5xQ (truck and maker names). When a gallery slot is replaced a second time, picks_added.py must keep one entry that points from the original photo to the newest one; two chained entries make the second run of add_items.py stop.
- Totals after batch 102: 2,531 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Barber Supply "Barber cape" (a whole barber shop), Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro", Air Cargo "Customs papers" and Exam Prep "Grade 8 exam preparation" (dark), Agri Supplies "Hand sprayer, 16 L" (tiny person), Car Battery "Car battery 45 Ah" (unclear). Weak gallery photos still to replace: Truck Stop (container with a company name), Fitness Wear (a brand name on bottles), Call Center (home desk), Sleep Clinic (dark main and first photos), Surveying (a fence), Speech Therapy and Test Prep Center (pencils), Generator Supply (few generators), Fish Farm (nets at sea; a pond or lake would suit Ethiopia better), Prefab Buildings (scaffolding).
- Batch 103 (2026-12-24): nine weak About and gallery photos replaced: Prefab Buildings (LZvVt26uIDU, a row of finished container cabins, was 9PPRYHTkpTw), Surveying (e3OEcvJ8g20, land plots and boundaries seen from the air, was iYwwVSw0k84), Speech Therapy (SsZDdH8scrE, colourful toy letters, was njxR9oAJ3wk), Test Prep Center (Y4pvI2pFkTY, rows of single desks in a bright classroom, was PT1rxWZ3lP0), Sleep Clinic (r8i3RwrVcRk, a bright, tidy bedroom, was 3oyeaivM_fE), Fish Farm (t4fAcYnJwBg, net pens on a lake beside a forest, was udVjzhI9gXs), Truck Stop (5a27fjK72AU, a truck against the setting sun, was xifUN_Mkf8Y), Religious Products (cSn7AH3W6Yg, an incense burner in front of icons and a cross, was HVZ7X-pXIgk), Sleep Clinic (About) (-Fe_er8ZTuU, a white bed and pillow in morning light, was DE9MM2voqKc). Rejected: 6h8R-RIgtT0, trgY_UHjuSg and knDLV24mQuQ (company names), qms-kprAgJM (readable number plate), lGrYPbLF4p4 and MK2ZSaI0W2k (maker's name), cbEvoHbJnIE (exam brand names), 0TlJ7ujCeK0 (brand and face), sKEnCyjEM_o, 5UmGkSKvH20 and hJMe1TDOBfw (company or shop accounts). When a slot is replaced a second time, put the first photo's id back in the library line before running add_items.py.
- Totals after batch 103: 2,540 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Barber Supply "Barber cape" (a whole barber shop), Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro", Air Cargo "Customs papers" and Exam Prep "Grade 8 exam preparation" (dark), Agri Supplies "Hand sprayer, 16 L" (tiny person), Car Battery "Car battery 45 Ah" (unclear). Weak gallery photos still to replace: Car Battery (engine repair, no battery shown), Fitness Wear (a brand name on bottles), Call Center (home desk), Generator Supply (few generators), Reflexology and Podiatry (feet with a red tint), Entrepreneurship (dark meeting photo), Insurance (planner).
- Batch 104 (2026-12-24): eight weak About and gallery photos replaced: Speech Therapy (5jtwRBB3CdI, a wooden tray of colourful Latin letters, was SsZDdH8scrE), Insurance (qhfxY3X6JV0, a bright pink umbrella among grey ones, was HAzwnsI9oEQ), Reflexology (qeuJczNo54w, feet in a bowl of water with flowers, was 5OXE3KjDEfI), Insulation (-na9wP3LxZw, walls being filled with insulation foam, was A6iKktKiiLk), IT Support (eVWWr6nmDf8, a network cabinet with yellow and green cables, was ekF932HpB4M), Horse Riding (8eQtSYA28sw, riders on horses under a blue sky, was -pP8Yy3ARaU), Public Health (Ks4RTBgQ_64, hands being washed with soap, was 6gx17HUt3Cg), Podiatry (About) (x_3gyC42btc, bare feet resting on a chair, was 5OXE3KjDEfI). Rejected: IhGonjnG148 (3D render), gzfIO69Q6eM (photographer's watermark), pXWsbIWgR8Q, dxwbYyuXkcU and _oy5VYpFe5Y (maker's name on the foil), T-IN5o3kxyA and YOKOlcQmF2M (company or organisation accounts), uwpo02K55zw and aEv8ednzJ2E (laptop logo, readable website), f7EQyJe2Tr8 (name badge), 0ot8vTbBKRg (hands, not feet).
- Totals after batch 104: 2,548 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Barber Supply "Barber cape" (a whole barber shop), Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro", Air Cargo "Customs papers" and Exam Prep "Grade 8 exam preparation" (dark), Agri Supplies "Hand sprayer, 16 L" (tiny person), Car Battery "Car battery 45 Ah" (unclear). Weak gallery photos still to replace: Car Battery (engine repair, no battery shown), Fitness Wear (a brand name on bottles), Call Center (home desk), Generator Supply (few generators), Entrepreneurship (dark meeting photo), Moving Service (two boxes against a dark wall), Public Health (pens in a laboratory, also used for Medical Waste), License Assistance (keys).
- Batch 105 (2026-12-24): seven weak gallery photos replaced: Cosmetic Dentistry (0H-wN7m9y0k, a tray of dental mirrors, was 8YUH8Jne5S0), Waterproofing (8r6USMoL_0s, rainwater running off a roof edge, was A6iKktKiiLk), Data Entry (LkUDmgMl9fA, hands typing at an office computer, was 2j0acCTvBWM), Bike Tour (JvEdepEZtb0, a mountain biker on a forest trail, was e0jQbe0tw3I), Test Prep Center (jfnSwATbriU, students at long tables in a library, was wpi3sDUrSEk), Call Center (y2bpSSuGR98, a headset on a keyboard, was qr4d407hSjo), Adult Literacy (TKk29MxSjAA, a hand writing on lined paper, was PT1rxWZ3lP0). Rejected: wCSCTTZqHbI (maker's name on the container), q6vYYDUjRkk (house number, truck lettering), wS40ELZROLE (face), Jv1swO4FghI and 5EwVJPJli-M (moving companies), GgmZ23grWNY and rEqEQK_DFJE (number plates), 8QttzdTGGV4 (house numbers), f0h8EIdTXWo (brand on the dial), 9fZuqBYlV1w, qLf_ML_Rfq8, iDqNlr1Y1_w, XYGuytPoYHI, LclE8PqL9qw, Ak5c5VTch5E and XjuKLGKIGds (company, brand-site or organisation accounts), fS3tGOkp0xY and 3LEt93lZJcE (brand marks).
- Totals after batch 105: 2,555 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Barber Supply "Barber cape" (a whole barber shop), Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro", Air Cargo "Customs papers" and Exam Prep "Grade 8 exam preparation" (dark), Agri Supplies "Hand sprayer, 16 L" (tiny person), Car Battery "Car battery 45 Ah" (unclear). Weak gallery photos still to replace: Car Battery (engine repair, no battery shown), Dermatology (a smear of cream), Fitness Wear (a brand name on bottles), Generator Supply (few generators), Entrepreneurship (dark meeting photo), Moving Service (two boxes against a dark wall), Public Health (pens in a laboratory, also used for Medical Waste), License Assistance (keys).
- Batch 106 (2026-12-24): six weak gallery photos replaced: Public Health (HftV5Xp2lkI, an arm with a plaster after a vaccination, was zsKFQs2kDpM), Auto Glass (oeA4k4u6AbI, a car with a cracked windscreen, was TmYgv1Su3l4), Dermatology (q0e3lThRGRo, cream on fingertips, was 4uN0JxJGRQE), Entrepreneurship (ykgLX_CwtDw, a hand pointing at business charts, was 7tXA8xwe4W4), Safety Training (IjFnqf3dPCM, a safety helmet, gloves, mask and vest, was 6gx17HUt3Cg), Occupational Therapy (5fEv4pG0f5Y, a hand holding an exercise ball, was z4fOSk2XFUA). Rejected: E-HfF2S0S8E (brand on the socks, clothing company), hHBZRcKkIKQ and VpxJzLOXBio (street and shop signs), -a_ASRim2Os (shirtless worker, printed boxes), 0vsaqp_K_9E and 2jp2V74sjnw (number plates), ni0tJgXpszA (number plate on a bus behind the guard), i1iqQRLULlg (mockup account), pbv-TLzhDkw (a sculptor's work, not skin care).
- Totals after batch 106: 2,561 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Barber Supply "Barber cape" (a whole barber shop), Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro", Air Cargo "Customs papers" and Exam Prep "Grade 8 exam preparation" (dark), Agri Supplies "Hand sprayer, 16 L" (tiny person), Car Battery "Car battery 45 Ah" (unclear). Weak gallery photos still to replace: Car Battery (engine repair, no battery shown), Fitness Wear (a brand name on bottles), Generator Supply (few generators), Moving Service (two boxes against a dark wall), License Assistance (keys), Waxing Salon (a smear of cream), Permanent Makeup (makeup brushes), Livestock Transport (unclear About photo), Security Services (an old gate).
- Batch 107 (2026-12-25): eight weak gallery photos and one About photo replaced: Desert Camp (6TGs-5GClWs, white tents and camels in the sand, was F07E5ak-Im8), Hostel (7-nlXvnjo7E, a dormitory with curtained bunk beds, was HQ7xRo6SQ6I), License Assistance (Sx2ivdqR9UE, give way and turn right signs beside a road, was 9iDicEWzyRs), Moving Service (omX8D-37Ghg, hands packing with bubble wrap, was DevJkLB3hWE), Nursing School (K0DMl4NmOPo, gloved hands giving an injection in an arm, was nGfxoclUgSI), Extension Services About (EkEdHarUPTs, a hand holding a young plant in a field, was FbD67XX9DgE), Waxing Salon (9GLjfo-TElQ, smooth legs beside a pool, was 4uN0JxJGRQE), Fitness Wear (erUC4fTtCuo, a mat, small weights and a folded pink cloth, was xn2Zh8b4yqw), Medical Waste (1SutQMy6UVU, three syringes, was zsKFQs2kDpM). Rejected: srO-NYTfRz8 (British road signs, some upside down), Pnhzg9cKsS4, A1cjN9tu9Ck, jbPWzyKPGbU and 1LC2OTrIKag (jumper cables, a review website's account), EjtsuumQeZY (3M tape), EKPk2Z9G6CU (maker's name on the pump), ydo0BoAAbhk (radio maker's name), 48xm3NIBdZ0 (brand on the bed linen), ypE9DgHdEYo (run-down room), Ib4dLgXdOEI, V3wfHJvQ14g, FnGty3_1Fz4 and xHZRW7J-9zU (company or organisation accounts), 2yGAiiKkvH8 (sports brand), 8I6s8h6XLq8 and xqI1g_Rq0wE (car beside the generator; stickers), f8TE7gwRlb8 (face), KFpC-9XlUuo (very dark, text on the gauge).
- Totals after batch 107: 2,570 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Barber Supply "Barber cape" (a whole barber shop), Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro", Air Cargo "Customs papers" and Exam Prep "Grade 8 exam preparation" (dark), Agri Supplies "Hand sprayer, 16 L" (tiny person), Car Battery "Car battery 45 Ah" (unclear). Weak gallery photos still to replace: Car Battery (engine repair, no battery shown), Generator Supply (few generators), Permanent Makeup (makeup brushes), Livestock Transport (unclear About photo), Security Services (an old gate), Insulation (roofs).
- **Batch 108 (25 Dec 2026):** nine weak or dark photos replaced; the first batch that starts with the large top photos. Top photos: Cooperative GzOACJPcl-Q (was 05XWRj91krc), Coffee Farm 3p8U2e7kAiM (was zOVRgigQMQA), Law Firm eX6LmQF2IpE (was jKU2NneZAbI), Occupational Therapy qzmPDJJOz4c (was 9yI8eQ9mdvY). About photos: Motorcycle Parts 1oOD85olaSU (was avdvkbKT_ps), Men's Salon _H1XXY96pqw (was dU6eE_j2My8). Gallery photos: Container Sales third RJPEfLuv6Ao (was wGR7OXAMeQE), Food Delivery third OVVsdKrjkEY (was ypZI_CA91M0), Agro-Processing second aMAoLRaZXZg (was 05XWRj91krc). `apply_batch.py` now also takes "hero" for a top photo. Rejected: business names on the vehicle geeZzrAXyMQ, 5HFUWHd5cTQ, OJuppt3ZBuA, 8BOfKQ0qUb0, o8I7_9ML9zY, OTg5irW-lsI (also asks for no commercial use); face or brand OhvkoOYlASk (one farmer looks at the camera; found in review), wIPKnB58QMw, D5YFyMUtcrw, UdOqQ9i3ouI, phUtWl8RyFE, gFn5wZ0QvgM, 5hCJ3agdc9c, Zv9Oh0dnDBs (laptop maker's name), R4NC2ChuZSc (chair maker's name), KHhGK51NNAA; company, university or organisation accounts Md0vGAPHVkc, Y6hwl3U1oiU, pvsS65iCGvg, eWnSMfxvpF4, HOZw3io2jzU, neeNJ-R1ey0, ibLWBsPPg3E, w2_RA1-3NaU, vJhPgzIuriM, cPC17BrFj4M, DZpc4UY8ZtY, 6sl88x150Xs, KFRS0B2q05I, qHo65Xyzcvo, 1H1LBKvD7ew (web address as name), 9UsJEL4vl0s; 3D render WkEBneSqO6I; not clearly coffee 6SR_l0zGPVQ; a drawing, not a form LinBaoLeO04.
- Totals after batch 108: 2,579 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Barber Supply "Barber cape" (a whole barber shop), Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro", Air Cargo "Customs papers" and Exam Prep "Grade 8 exam preparation" (dark), Agri Supplies "Hand sprayer, 16 L" (tiny person), Car Battery "Car battery 45 Ah" (unclear). Weak gallery photos still to replace: Car Battery (engine repair, no battery shown), Generator Supply (few generators), Permanent Makeup (makeup brushes), Livestock Transport (unclear About photo), Security Services (an old gate), Insulation (roofs). Dark or misleading top photos still to replace: Computer Training, Business Registration, Beverage Distributor, Moving Service, Food Truck (no truck; every truck photo found shows a business name) and Food Delivery (no delivery shown). Also Oil Distributor About (motorbikes) and Building Inspection second (blurred plan).
- **Batch 109 (25 Dec 2026):** nine wrong or dark photos replaced, after looking at the top, About and gallery photos of all 300 types. Top photos: Vegetable Farm 4pHBWzgLHiU (was 5R_aP1yvwdo), Prefab Buildings ZdEQ_JKizsU (was nhCPOp4A2Xo), Vehicle Import wGMm96WAq4E (was JIcR3-O8ko8), Computer Training 5nWgzq7srvo (was x04SkKlZ8ho), Permanent Makeup R5CX8XDQLV0 (was X-Jr_cTP2c4). About photo: Printing & Design XYh_17t1_pc (was YREw6bUXAT8). Gallery photos: Hostel first MbXiLijWy9w (was fTQUvZwZqtg), Vet Pharmacy first dw6tvK_PuxM (was BmCiNOJsnDM) and third kdgiNc0sDeI (was DmuqS6KTf6M). Rejected: readable names, labels or number plates relTaJltFrQ, jO0t9cFOGbc, h60tsArJPH4, mFUIel9hWos, GLdFbjaOvq8, 98avDXIZwYg (torn label), sSj0GHnkPkw, XcKeOMDXM5U, UGydbuGHTK0, Nl-SXO4FAHw, 3oUkD3QiNnc, A6BZj3PY7L4, 7x5V13744KM, FjVxfsAebBs (map with place names), 6-RhsUzKO6g; company or organisation accounts 2vM-hJbDwME, ZeitGGtlwzI, GroTDwJCVYw, eixanPDChGE, utMdPdGDc8M, mSCiBh0YUgo, UP7ZCldZOGY; looks computer-generated TdwYsTmA2Bc; toy faces on capsules xFiDBELQQbA.
- Totals after batch 109: 2,588 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Barber Supply "Barber cape" (a whole barber shop), Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro", Air Cargo "Customs papers" and Exam Prep "Grade 8 exam preparation" (dark), Agri Supplies "Hand sprayer, 16 L" (tiny person), Car Battery "Car battery 45 Ah" (unclear). Weak gallery photos still to replace: Car Battery (engine repair, no battery shown), Generator Supply (few generators), Permanent Makeup (makeup brushes), Livestock Transport (unclear About photo), Security Services (an old gate), Insulation (roofs). Dark or misleading top photos still to replace: Business Registration, Beverage Distributor, Moving Service, IP Lawyer, Food Truck (no truck; every truck photo found shows a business name) and Food Delivery (no delivery shown). About photos: Oil Distributor (motorbikes), Insurance, Travel Insurance and Vehicle Tracking (dark). Gallery: Building Inspection second (blurred plan), Permanent Makeup third (makeup brushes), Sports Academy first and Souvenir Shop third (dark).
- **Batch 110 (25 Dec 2026):** eight dark or unclear photos replaced. Top photo: Beverage Distributor Xlc8HG_FB2k (was sYa3Xs5WeRg). About photos: IP Lawyer ksstLi_hQ4M (was OPzWvgL-upY), Oil Distributor Rh8vxWHc5DA (was rlmzGu2maMg), Vehicle Tracking oPFybnBm-lc (was HJjc4uczOJU). Gallery photos: Building Inspection second cT1JowkAT38 (was syWixqLXjkQ), Food Delivery first PnCuMQITM3c (was NI6C6cfLfh8), Sports Academy first atSaEOeE8Nk (was 8-s5QuUBtyM), Souvenir Shop third vAFxysfR-kE (was ZZVDfKqkGJ0). Rejected: readable names, labels or number plates yQpa7mO7YoM, amZGVqf0cGw, EbpFjy7tYhE, AQPsmJWSDOE, F3wFUVxxuN0, ZdJCsyh9RMQ, 4T5QZuLRloA, Tnp0T58OmMs, TOmbwsrH4FA, V-WB68yvLgY, KbeiZcW5byM, MA4aW8ZOzLM, Vf4Wgp0vJdw, jm70AzcV5AQ, cds5wXQUJsM, 9HI8UJMSdZA; recognisable faces xmvXKDRpa9M; company or organisation accounts vWchRczcQwM, ikDsTxHn9-g; dark or unclear cPVj7QlcKyM, xFItahF3CY4, dDHbeLG9DkM.
- Totals after batch 110: 2,596 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Barber Supply "Barber cape" (a whole barber shop), Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro", Air Cargo "Customs papers" and Exam Prep "Grade 8 exam preparation" (dark), Agri Supplies "Hand sprayer, 16 L" (tiny person), Car Battery "Car battery 45 Ah" (unclear). Weak gallery photos still to replace: Car Battery (engine repair, no battery shown), Generator Supply (few generators), Permanent Makeup (makeup brushes), Livestock Transport (unclear About photo), Security Services (an old gate), Insulation (roofs). Dark or misleading top photos still to replace: Business Registration, Moving Service, IP Lawyer, Food Truck (no truck; every truck photo found shows a business name or number plate) and Food Delivery (no delivery shown). About photos: Insurance and Travel Insurance (dark). Gallery: Beverage Distributor second (unclear warehouse), Permanent Makeup third (makeup brushes) and Sports Academy third (dark).
- **Batch 111 (25 Dec 2026):** eight dark or unclear photos replaced. About photos: Insurance HNXi5znlb8U (was doplSDELX7E), Spa & Wellness GIjZ_p0ziNE (was NHLS5hOSH0c). Gallery photos: Motorcycle Parts third hLx0ruAdXsU (was 9eqnehkywxE), Lake Cruise third x5uyPHLRf9k (was vjGgvZiWfcM), Data Entry second 9meZsq21IwE (was LkUDmgMl9fA), Lab Supplies first 9_eMsFKGJiM (was ZenAAFEMx44), Horticulture third 4VngFekY4Jo (was BHtRJniKw7c), Sports Academy third 0wbYOLZwDPY (was QyLJpC8rChY). Rejected: readable names or labels AYlc19ADodk, Lb9NI5ChEZk, 9nt4mz5AxWk; company or organisation accounts veNb0DDegzE, lhQlJgOG1GI, altlOp0LX4o, EZSm8xRjnX0, DmgbTn2uAt0, 1qZQ_zsAXV0, xYkslknqt-E; unclear for the business 7MjXpkxFseU (a transformer, not a generator), eATfdp7mWd4.
- Totals after batch 111: 2,604 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Barber Supply "Barber cape" (a whole barber shop), Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro", Air Cargo "Customs papers" and Exam Prep "Grade 8 exam preparation" (dark), Agri Supplies "Hand sprayer, 16 L" (tiny person), Car Battery "Car battery 45 Ah" (unclear). Weak gallery photos still to replace: Car Battery (engine repair, no battery shown), Generator Supply (few generators), Permanent Makeup (makeup brushes), Livestock Transport (unclear About photo), Security Services (an old gate), Insulation (roofs). Dark or misleading top photos still to replace: Business Registration, Moving Service, IP Lawyer, Food Truck (no truck; every truck photo found shows a business name or number plate) and Food Delivery (no delivery shown). About photos: Travel Insurance and Teacher Training (dark). Gallery: Beverage Distributor second (unclear warehouse), Permanent Makeup third (makeup brushes) and Dermatology third (dark).
- **Batch 112 (25 Dec 2026):** eight dark, repeated or misleading photos replaced. Top photo: Street Food Aggregator 9tuLDya614I (was ZmL7Nfuv2aA). About photos: Teacher Training e8vpMwMXDqI (was hes6nUC1MVc), Eco-Lodge k3kTtbaUlUk (was x5aZicf1FJY), Baby & Maternity xlkuA0VQshU (was 5juo633uIEc), Concrete Cutting P6IqUKhatuM (was 8KfCR12oeUM). Gallery photos: Soil Testing first EyWS1pLgYzE (was TOyb9z2IVPQ), Security Services third jJYLXHPgwWs (was TuXr0bG9S54), Airport Greet third kl36cAYfE60 (was xPEnDaek7AA). Rejected: readable names or labels kdp_oA5DCPg, PAls1T5BCUc, em4mkYiN_54, Lu4oAzjEAdk, ugGJTkEgi0A, E30Dik5cHO8 (also "whitening" cream); company accounts e5Z_UvN_AKg, qU-AkT-q1uY, aaKzBzzwZkI, KhnRiIAgvsI; faces cXOmuS-iKPE; dark or unclear MKSlzjMVwpQ, lgl-iwhcQQM, 4RDfifiRG3M.
- Totals after batch 112: 2,612 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Barber Supply "Barber cape" (a whole barber shop), Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro", Air Cargo "Customs papers" and Exam Prep "Grade 8 exam preparation" (dark), Agri Supplies "Hand sprayer, 16 L" (tiny person), Car Battery "Car battery 45 Ah" (unclear). Weak gallery photos still to replace: Car Battery (engine repair, no battery shown), Generator Supply (few generators), Permanent Makeup (makeup brushes), Livestock Transport (unclear About photo), Security Services (an old gate), Insulation (roofs). Dark or misleading top photos still to replace: Business Registration, Moving Service, IP Lawyer, Food Truck (no truck; every truck photo found shows a business name or number plate) and Food Delivery (no delivery shown). About photos: Travel Insurance (dark) and IT Support (dark, with a product name on the device). Gallery: IT Support first, Religious School first, Makeup Agency second, Dermatology third and Safety Training first (dark), Body Sculpting third (sauna), Beverage Distributor second (unclear warehouse) and Permanent Makeup third (makeup brushes).
- **Batch 113 (25 Dec 2026):** nine dark or misleading photos replaced. About photos: IT Support w0aMCZIW6Qc (was dyUp7WPu5q4, which showed a product name), Travel Insurance 7BL-Sltaxa8 (was jXxdtXFEjcc), Agrochemical Z4QfrytvcDo (was hGzbN1vy_CA). Gallery photos: IT Support first tSJ6HVplkko (was PSpf_XgOM5w), Religious School first XQHdwzj8TD0 (was WrL6kj_HVgo), Makeup Agency second ykoOXI9njBA (was 2ph_5F1J8dc), Dermatology third Mc025PkuCRc (was GLl6_-L3fxM), Body Sculpting third T7HwkGByU6k (was K65M3GbRYq8), Auto Glass second LwQJN8PzKP0 (was 9GE5AHutk_w). Rejected: brand names or logos tSLKQ8e4-7c, TYTuor7lknw, 9zlj0JnBxHw, p0VP_TOAd5E; company or organisation accounts TN0dhAnylPI, 6rPvSpayHbw, v4z_2FyhQiI, TleOPgFSCbQ, cpOqg15-w-4, BBPaF51enAY, vUONc-YrcrU; faces HIMxqzV_4DE; readable page AMAIJdVcefU; text on the shirt l2f5TXCP2TE.
- Totals after batch 113: 2,621 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Barber Supply "Barber cape" (a whole barber shop), Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro", Air Cargo "Customs papers" and Exam Prep "Grade 8 exam preparation" (dark), Agri Supplies "Hand sprayer, 16 L" (tiny person), Car Battery "Car battery 45 Ah" (unclear). Weak gallery photos still to replace: Car Battery (engine repair, no battery shown), Generator Supply (few generators), Permanent Makeup (makeup brushes), Livestock Transport (unclear About photo), Security Services (an old gate), Insulation (roofs). Dark or misleading top photos still to replace: Business Registration, Moving Service, IP Lawyer, Food Truck (no truck; every truck photo found shows a business name or number plate) and Food Delivery (no delivery shown). Gallery: Safety Training first (untidy bag), Beverage Distributor second (unclear warehouse), Permanent Makeup third (makeup brushes), Addiction Treatment second and third (empty rooms) and Adult Literacy third (children's school supplies).
- **Batch 114 (26 Dec 2026):** eight dark, repeated or misleading photos replaced. Top photo: IP Lawyer zbQ5UaREHx4 (was zeH-ljawHtg). About photo: Religious School B6Jdnpy5UNY (was pT4Cot62pE4; the new one suits a school of any faith). Gallery photos: Safety Training first oTAK5Uc3uZY (was nGfxoclUgSI), Fertility Clinic first gdsV6uOPB1U (was 88hWw7er7r8), Addiction Treatment second FoxVv0_ep90 (was 9yI8eQ9mdvY) and third RY7BZjJflKw (was X5BWooeO4Cw), Adult Literacy third 333oj7zFsdg (was WiAxPadtLFQ), Beverage Distributor second UMgsYLI3if4 (was yqu6tJkSQ_k). Rejected: readable names, titles or number plates zvKx6ixUhWQ, wfdh-AgZCBI, 1Zllza16Ayc, YjjAU8eQjDc, dQJiFROxTvg, BQ95Oc7Nvvc, bVIpvMDkNKA, czTuLlcSAus, idZ8VzC23UY (also a company account); company accounts yCdPU73kGSc, 8jsYj8Euu98. Fine but unused: jPjDDCXnbhw (row of fire extinguishers; check the small tag), KJgkqQcdynQ, 9BlA8vech74, MqP5vi4IuSU, LjqARJaJotc.
- Totals after batch 114: 2,629 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Barber Supply "Barber cape" (a whole barber shop), Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro", Air Cargo "Customs papers" and Exam Prep "Grade 8 exam preparation" (dark), Agri Supplies "Hand sprayer, 16 L" (tiny person), Car Battery "Car battery 45 Ah" (unclear). Weak gallery photos still to replace: Car Battery (engine repair, no battery shown), Generator Supply (few generators), Permanent Makeup (makeup brushes), Livestock Transport (unclear About photo), Security Services (an old gate), Insulation (roofs). Dark or misleading top photos still to replace: Business Registration, Moving Service, Food Truck (no truck; every truck photo found shows a business name or number plate) and Food Delivery (no delivery shown). Religious School: the top photo and the first gallery photo suit a church school only. Gallery: Permanent Makeup third (makeup brushes) and Data Entry first (old card drawers).
- **Batch 115 (26 Dec 2026):** eight dark or unclear photos replaced after looking again at templates 1 to 112. Canteen Service top NNyOeAo3Ee0 (was E5X8AgPfkHk), Beauty School top 7HC5CX-SBDE (was RS49PbJ3st4) and About FLwX8eceHzg (was Yto_r4UeqSU), Beauty Equipment gallery 1 4vWUd2c9d40 (was ldC8xP2Z9lo), Elevator Services gallery 3 Y7COqhqKdjk (was YXZM_NSGf90), Airport Greet About Z5aJQwNe4AU (was qhNutmNU1pE), Aromatherapy About cWxrdv4sDfI (was 8QNjTDIlf-g), Auto Parts & Garage gallery 2 al01Ad0f_KI (was 9mxviB2BBOE). Rejected: TN4l3kusIls (company account, clothing logo), Mu-8Yr1d_5I (aircraft registration), CUNYHqQJ0Wk (agency account, registration), UpKHoF7fYUw (readable company sign), DpwWav9DhKk (company banners), h1oHtjLw6bo (rider's face, maker's name), e3pdZ99J2Uo (airline name), VJX7YO8nXtg (airline logo, vehicle numbers), JNuPhasKGbU (company account, brand names), Kuaf9ch8wiw (brand names), m8OEwd9bReA (company account), 7mP-53EEz9Y (letters on the cones), tb7DSRexOmE (organisation account, visible face), LU9v88hnCrE (TV brand sign), gtKcH3f5gh0 (airline names).
- Totals after batch 115: 2,637 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Barber Supply "Barber cape" (a whole barber shop), Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro", Air Cargo "Customs papers" and Exam Prep "Grade 8 exam preparation" (dark), Agri Supplies "Hand sprayer, 16 L" (tiny person), Car Battery "Car battery 45 Ah" (unclear). Weak gallery photos still to replace: Car Battery (engine repair, no battery shown), Generator Supply (few generators), Permanent Makeup (makeup brushes), Livestock Transport (unclear About photo), Security Services (an old gate), Insulation (roofs). Dark or misleading top photos still to replace: Moving Service (dark), Food Truck (no truck), Food Delivery (no delivery), Religious School (a church only), Airport Greet (silhouettes), Driving School (dark), Business Registration (dark), Engineering (dark bridge) and Auto Body Repair (black and white). Other weak places found in templates 1 to 112: Bicycle Shop About and gallery 1, Car Battery gallery 1 and 2, Courier Service gallery 1 and 3, Courier Franchise gallery 3, Event Management About, Driving School About (motorbikes), Farm Software gallery 1 and 2, Aromatherapy gallery 2. Templates 113 to 300 are still to be looked at again.
- **Batch 116 (26 Dec 2026):** eight dark, repeated or unclear photos replaced after looking again at templates 113 to 152. Horse Riding top mHJ9o0Xc7RU (was ucdh5HMkRMg), Gas Station gallery 1 H4GGjhkhwF0 (was OnmOFmwTlP0), Home Healthcare gallery 3 P1AGAowPnXc (was mwGrAl1X514), Irrigation gallery 1 j2pUzcLlqPM (was z4_bNziWTWE), Ice Supply gallery 2 ZeVowqkrWHg (was j3wA2YhMFhY), Hair Salon gallery 3 f9l94B3aois (was _Fy7Kq0w6OI), Herbal Beauty About gahZ43zBwQk (was 547axkKKNg4), Hospitality Training gallery 2 tCz5-nYSD0A (was bRuXAqt84ag). Rejected: 89Gk4jfj-Ko and CC8kc3ONwtk (gym equipment maker names), BK20Ws-wSFc and SzCDw39oW7s (maker's marks on the nozzle), g6BB5IMm2P8 (fuel brand logo), yv671qxkaiw (rider's face), 8SBwVZ54w1s (organisation account), YybJHvU-GOQ and Cg3fyYZMQ58 (company account), kSBWIerVYJs (company account), FqJrm8DwLEs (pencil brand, barcode), gHbFU-CiZ0U (possible flower business account), t2BRoXHo58w (possible maker's text).
- Totals after batch 116: 2,645 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Barber Supply "Barber cape" (a whole barber shop), Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro", Air Cargo "Customs papers" and Exam Prep "Grade 8 exam preparation" (dark), Agri Supplies "Hand sprayer, 16 L" (tiny person), Car Battery "Car battery 45 Ah" (unclear). Weak gallery photos still to replace: Car Battery (engine repair, no battery shown), Generator Supply (few generators), Permanent Makeup (makeup brushes), Livestock Transport (unclear About photo), Security Services (an old gate), Insulation (roofs). Dark or misleading top photos still to replace: Moving Service (dark), Food Truck (no truck), Food Delivery (no delivery), Religious School (a church only), Airport Greet (silhouettes), Driving School (dark), Business Registration (dark), Engineering (dark bridge) and Auto Body Repair (black and white). Other weak places found in templates 1 to 112: Bicycle Shop About and gallery 1, Car Battery gallery 1 and 2, Courier Service gallery 1 and 3, Courier Franchise gallery 3, Event Management About, Driving School About (motorbikes), Farm Software gallery 1 and 2, Aromatherapy gallery 2. In templates 113 to 152: Gas Station gallery 2 and 3 (night), Gym & Fitness gallery 1 (blurred) and 3 (dark), Immigration gallery 1 to 3 (dark), Home Healthcare gallery 2 (black and white), Graphic Design gallery 1 (blurred), HR & Recruitment About (dark), Funeral Services About (dark). Templates 153 to 300 are still to be looked at again.
- **Batch 117 (26 Dec 2026):** eight repeated, dark or unclear gallery photos replaced after looking again at templates 153 to 192. Natural Soap gallery 3 74ynifHQlPo (was gjXmZtw5VjI), Music Instruments gallery 2 -6f1cihOn3k (was kXK4dYneOpo), Men's Salon gallery 2 Sb5TuW7Nr1o (was AXurvQTtO3Y), Maternity Clinic gallery 2 Q14UHT-TI7Q (was vTknj2OxDVg), Oncology Center gallery 3 EKHB_4kEYzw (was rmWtVQN5RzU), Online Learning gallery 3 1lVi7PA5TwU (was cckf4TsHAuw), Mailing Service gallery 3 7Z4_ITHEUic (was xBqM6cfgP4U), Extension Services gallery 1 VmpL-3rZfHQ (was bQ9y93kdk4c). Rejected: im7unQC9fUQ (pipe company account), JWwNl7f_O6I (motorcycle maker's name), Xb_6OTCCnXo (brand on the mat), tX5JNBNSJic (car brand signs and product names), ZL2IGKEYUns (chair maker's name), nJv6xnlpNaA (pink ribbon means breast cancer only), k79pEH5HB84 (studio account, social media codes, portraits), D7ly5lUDTCY (drink brand and shop name), sS3qRFsKZlg (scissors maker's name).
- Totals after batch 117: 2,653 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Barber Supply "Barber cape" (a whole barber shop), Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro", Air Cargo "Customs papers" and Exam Prep "Grade 8 exam preparation" (dark), Agri Supplies "Hand sprayer, 16 L" (tiny person), Car Battery "Car battery 45 Ah" (unclear). Weak gallery photos still to replace: Car Battery (engine repair, no battery shown), Generator Supply (few generators), Permanent Makeup (makeup brushes), Livestock Transport (unclear About photo), Security Services (an old gate), Insulation (roofs). Dark or misleading top photos still to replace: Moving Service (dark), Food Truck (no truck), Food Delivery (no delivery), Religious School (a church only), Airport Greet (silhouettes), Driving School (dark), Business Registration (dark), Engineering (dark bridge) and Auto Body Repair (black and white). Other weak places found in templates 1 to 112: Bicycle Shop About and gallery 1, Car Battery gallery 1 and 2, Courier Service gallery 1 and 3, Courier Franchise gallery 3, Event Management About, Driving School About (motorbikes), Farm Software gallery 1 and 2, Aromatherapy gallery 2. In templates 113 to 152: Gas Station gallery 2 and 3 (night), Gym & Fitness gallery 1 (blurred) and 3 (dark), Immigration gallery 1 to 3 (dark), Home Healthcare gallery 2 (black and white), Graphic Design gallery 1 (blurred), HR & Recruitment About (dark), Funeral Services About (dark). In templates 153 to 192: Men's Grooming gallery 1 (black and white), Metal Fabrication gallery 3 (dark), Motorcycle Parts gallery 2 (dark), Notary Public top (dark), Medical Waste gallery 2 (an oxygen bottle), Lab Supplies gallery 3 (dark), License Assistance gallery 2 (dark), Language School gallery 1 (dark), Music Instruments About (a recording studio), Livestock Transport About. Templates 193 to 300 are still to be looked at again.
- **Batch 118 (26 Dec 2026):** eleven photos replaced after looking again at templates 193 to 232, starting with readable company and maker names. Patent Agent top 4eg-LQ5cGAE (was Na86iQQOAOQ), Patent Agent gallery 1 VSs1yWHiluA (was Gz5eVQzkNrs), Perfume Shop About -ZaKKlJUoHE (was xQwRvghauaU), Perfume Shop gallery 1 LgoehzzFAMA (was a5917t2ea8I), Photography Class gallery 2 TQWvE-pqoeU (was ZP6XO3aKIOE), Photo Tour gallery 3 K96ExtoqG5o (was duQ1ulzTJbM), Real Estate Appraisal About jkO_wMw4168 (was RVk8EwpRwNs), Religious Products gallery 1 gxpvsoBLpSs (was WrL6kj_HVgo), Pet Shop About dNJ-WUuLeMc (was CFGhfvULLME), Organic Certification gallery 1 hmoDcZnB7uw (was bQ9y93kdk4c), Public Speaking About 0RDBOAdnbWM (was ITF7fD0TSCY). Rejected: cei9HTZuNQE (clothing company account), -JxrCmKGOAw (perfume company account), zldLS6CTo-4 (brand on the shirt labels), 2wpx8Bl0mwM (studio account), UA1nd6-Dndw (school account, maker's sign on the stand), yTCOf1-kq9M (photo company account), ATsfm7X3TaI (repeats the prayer beads in the About photo), qshrUag8cGU (book title on the spine), 1xMG-yqR2GM (company account, pen brand).
- Totals after batch 118: 2,664 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Barber Supply "Barber cape" (a whole barber shop), Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro", Air Cargo "Customs papers" and Exam Prep "Grade 8 exam preparation" (dark), Agri Supplies "Hand sprayer, 16 L" (tiny person), Car Battery "Car battery 45 Ah" (unclear). Weak gallery photos still to replace: Car Battery (engine repair, no battery shown), Generator Supply (few generators), Permanent Makeup (makeup brushes), Livestock Transport (unclear About photo), Security Services (an old gate), Insulation (roofs). Dark or misleading top photos still to replace: Moving Service (dark), Food Truck (no truck), Food Delivery (no delivery), Religious School (a church only), Airport Greet (silhouettes), Driving School (dark), Business Registration (dark), Engineering (dark bridge) and Auto Body Repair (black and white). Other weak places found in templates 1 to 112: Bicycle Shop About and gallery 1, Car Battery gallery 1 and 2, Courier Service gallery 1 and 3, Courier Franchise gallery 3, Event Management About, Driving School About (motorbikes), Farm Software gallery 1 and 2, Aromatherapy gallery 2. In templates 113 to 152: Gas Station gallery 2 and 3 (night), Gym & Fitness gallery 1 (blurred) and 3 (dark), Immigration gallery 1 to 3 (dark), Home Healthcare gallery 2 (black and white), Graphic Design gallery 1 (blurred), HR & Recruitment About (dark), Funeral Services About (dark). In templates 153 to 192: Men's Grooming gallery 1 (black and white), Metal Fabrication gallery 3 (dark), Motorcycle Parts gallery 2 (dark), Notary Public top (dark), Medical Waste gallery 2 (an oxygen bottle), Lab Supplies gallery 3 (dark), License Assistance gallery 2 (dark), Language School gallery 1 (dark), Music Instruments About (a recording studio), Livestock Transport About. In templates 193 to 232: Permanent Makeup gallery 3 (makeup brushes), Personal Stylist gallery 3 (brand on the hanger), Photography Class gallery 1 (makers' names on the lenses), Pilgrimage Tour gallery 2 (black and white), Quantity Surveyor top (dark), Refrigerated Transport gallery 1 and 3 (maker's names), Religious Products gallery 2 (dark). Templates 233 to 300 are still to be looked at again.
- **Batch 119 (27 Dec 2026):** seven photos replaced after looking again at templates 233 to 300, which finishes the second look through all 300 templates. Tour Charter top w-PZuYE9RL4 (was 8LYjXVwBi3s), Travel Agency top PrdNTrIrG8w (was Z7zkKi0rbXM), Tattoo Studio About zvTFwgJv9hA (was UVdrN_Wi4P0), Taxi Service gallery 3 yRl71zl_7kU (was 47VpDiZzzEQ), Spice Farm gallery 1 oRrHRZeqy_Q (was _GA3iiDLryA), Seed Multiplication gallery 3 4KnaYSLHnAI (was ELlinjlfwL8), Soil Testing gallery 3 GgiGECTMLCw (was P-RqfTC6oRI). Rejected: 27F8fhC0I74 (the car is too small on a phone), OZhn6zYiVVE (partly readable lettering on a blanket), a0azQAbBhlM and IYm2PCy0f8c (globes with place names), TQWSvCfrogw and upp9D29VVdE (readable signs, taxis and plates), 51WcthkOfJE (bus maker's name), xVpco8gXFpY (number plate and maker's badge), gPBe1RKuGm4 (brand on the towel), eNxYF6cexYU (company account), av6VOttZMHs (media company account), 5tmItJfHkIc and Vp3oWLsPOss (marks on the padlocks), ELDALsvC16U (number plate), Q-e1-nxrRIc (a seedling in a flower pot looks like gardening).
- Totals after batch 119: 2,671 Unsplash photos in the library and 38 Commons or Flickr item photos; the shared-photo counts are unchanged from batch 79. Still weak: Barber Supply "Barber cape" (a whole barber shop), Generator Supply "Generator sale" (a solar panel), Moving Service "Home move in the city" (house plants), IP Lawyer "Trademark registration" (boxes with drawings), Cleaning Supplies "Floor cleaner 5 L" (a mop, no cleaner), Permanent Makeup "Consultation and patch test" (unclear), Oil Distributor "Cooking oil (20 L)", Container Sales "Container delivery", Pool Construction "Pumps and filters", Ethiopian Restaurant "Shiro", Air Cargo "Customs papers" and Exam Prep "Grade 8 exam preparation" (dark), Agri Supplies "Hand sprayer, 16 L" (tiny person), Car Battery "Car battery 45 Ah" (unclear). Weak gallery photos still to replace: Car Battery (engine repair, no battery shown), Generator Supply (few generators), Permanent Makeup (makeup brushes), Livestock Transport (unclear About photo), Security Services (an old gate), Insulation (roofs). Dark or misleading top photos still to replace: Moving Service (dark), Food Truck (no truck), Food Delivery (no delivery), Religious School (a church only), Airport Greet (silhouettes), Driving School (dark), Business Registration (dark), Engineering (dark bridge) and Auto Body Repair (black and white). Other weak places found in templates 1 to 112: Bicycle Shop About and gallery 1, Car Battery gallery 1 and 2, Courier Service gallery 1 and 3, Courier Franchise gallery 3, Event Management About, Driving School About (motorbikes), Farm Software gallery 1 and 2, Aromatherapy gallery 2. In templates 113 to 152: Gas Station gallery 2 and 3 (night), Gym & Fitness gallery 1 (blurred) and 3 (dark), Immigration gallery 1 to 3 (dark), Home Healthcare gallery 2 (black and white), Graphic Design gallery 1 (blurred), HR & Recruitment About (dark), Funeral Services About (dark). In templates 153 to 192: Men's Grooming gallery 1 (black and white), Metal Fabrication gallery 3 (dark), Motorcycle Parts gallery 2 (dark), Notary Public top (dark), Medical Waste gallery 2 (an oxygen bottle), Lab Supplies gallery 3 (dark), License Assistance gallery 2 (dark), Language School gallery 1 (dark), Music Instruments About (a recording studio), Livestock Transport About. In templates 193 to 232: Permanent Makeup gallery 3 (makeup brushes), Personal Stylist gallery 3 (brand on the hanger), Photography Class gallery 1 (makers' names on the lenses), Pilgrimage Tour gallery 2 (black and white), Quantity Surveyor top (dark), Refrigerated Transport gallery 1 and 3 (maker's names), Religious Products gallery 2 (dark). In templates 233 to 300: Tourist Car Rental top (black and white), Tattoo Studio top (dark), Sleep Clinic About (grey sheets), Security Services gallery 1 (an old gate), Study Abroad About (blurred map), Tire Shop gallery 1 (black and white), Tour Charter gallery 3 (night), Skin Care gallery 2 (small printed names), Vocational Training gallery 3 (only sparks), Visa Service gallery 1 (dark). All 300 templates have now been looked at twice.

## Wikimedia Commons photos (14 Dec 2026)

For items Unsplash has no usable photo for (mostly Ethiopian: krar, hand crosses, kitfo, beyaynetu, tej, teff,
Axum, the Lake Tana monasteries), photos come from Wikimedia Commons (owner, 14 Dec 2026; DECISIONS 2026-12-14,
licence rules Proposed). Google Images was rejected: most results are copyrighted, its licence filter only repeats
what each site claims, its API is paid after 100 searches a day, and scraping breaks its terms.

- **Licences:** public domain, CC0, CC BY and CC BY-SA only; never NC or ND; files flagged with restrictions
  (personality rights, trademarks) are skipped. The same viewing rules as above apply.
- **Credit:** author (linked to the file page), licence (linked) and "on Wikimedia Commons", in Studio's photo
  field, under the template cards and at the foot of the preview.
- **Addresses:** hotlinked from `upload.wikimedia.org` at a width Wikimedia serves (330, 500, 960, 1280, 1920; it
  refuses others), or the original when it is smaller, with `?nb-sample=1`.
- **An Unsplash photo always wins (outdated since 21 Dec 2026):** Commons photos fill only items without one. Since
  DECISIONS 2026-12-21 the clearest photo wins: to put a Commons photo in place of an Unsplash item photo, list the
  item in `picks_added.py` `D` first (see "Files" above for `add_items.py`).
- **Files:** `commons_photos.json` (each photo's record from the Commons API: file path, width, author, licence,
  licence address, file page), `scripts/picks_commons.py` (type → item → photo) and `scripts/commons_add.py`, which
  checks the licence, author, type, item and one-photo-per-type rule, then writes
  `frontend-next/lib/sampleCommonsPhotos.ts`. `gen.py` and `add_items.py` do not touch that file.
  Run from the repo root: `python3 -I note/2026-12-11-sample-photos/scripts/commons_add.py`.
- **Finding photos:** Commons' search engine answered "too busy" from this environment, so photos were taken from
  Commons categories ("Category:Krar", "Category:Kitfo"…) through the API, with a descriptive User-Agent and
  pauses that honour Wikimedia's rate limit (`retry-after`). No key is needed.
- **First Commons batch (14 Dec 2026): 21 items in 17 types, 21 photos**, each viewed first:
  Barber Supply "Clipper blades" (unbranded clippers); Butcher Shop "Minced beef (1 kg)"; Car Battery "Car battery
  70 Ah"; Cooking Classes "Ethiopian cooking class" (cleaning the stove); Desert Camp "Hut with bedding" (Afar
  village); Ethiopian Restaurant "Beyaynetu" and "Special kitfo"; Historical Tour and Tour Operator "Private tour"
  (Axum stelae); Lake Cruise "Island monasteries trip" (Lake Tana); Music Instruments "Krar" and Music School "Krar
  or masinko lessons" (museum krars); Pilgrimage Tour "Axum pilgrimage" and "Group pilgrimage"; Religious Products
  "Wooden cross for the home" and Souvenir Shop "Wooden cross" (Ethiopian hand crosses); Teff Farming "White teff
  (magna)", "Mixed teff (sergegna)" and "Teff by the kg"; Tej & Traditional "Tej (bottle)" and "Birz". Licences:
  CC BY-SA 3.0/4.0, CC BY 2.0/3.0, CC0 and public domain. Every address was loaded at 330 and 960 px.
- **Rejected after viewing or not found:** cement bags (all branded), fitfit/Ertib (no match), barber cape, camp
  bed, taekwondo and septic emptying (no category or no usable photo). The per-category tables below were written
  before this batch; the items above now have a photo.
- Totals after the first Commons batch: 190 items with a photo (169 Unsplash, 21 Commons); 2,057 Unsplash and 21
  Commons photos.

## Openverse and Flickr photos (15 Dec 2026)

For the items still without a photo, the owner asked to try Pexels and Pixabay. Pexels has paused new API keys;
Pixabay needs an owner account and key and forbids hotlinking (photos would have to be copied into our storage).
The owner chose Openverse first (DECISIONS 2026-12-15, Proposed): it searches openly licensed photos on Commons,
Flickr and other sites without a key.

- Same licences (public domain, CC0, CC BY, CC BY-SA) and viewing rules as the Commons photos. The earlier
  "an Unsplash photo always wins" rule is outdated: since 21 Dec 2026 the clearest photo wins, whatever the source
  (DECISIONS 2026-12-21). Every photo must show what the business does so that anyone can tell from the picture
  alone, be sharp and large enough for the hero size, carry no logos, brand text, watermarks, plates or faces as
  the subject, and be easy to describe in a short alt text.
- Commons results go through the Commons records; Flickr results are stored as `fl-<photo id>` records (server,
  id, secret, owner, width, author, licence, licence address, page) in `commons_photos.json`, chosen in
  `scripts/picks_commons.py`, and written by `scripts/commons_add.py` into `FLICKR_PHOTOS`.
- Flickr photos are hotlinked from `live.staticflickr.com` at a size Flickr serves (400, 640, 800 or 1024 px) and
  credited "author (licence) on Flickr", linked to the photo page.
- Photos were viewed through Openverse's thumbnail service. Flickr blocks direct downloads from this cloud
  environment, and Wikimedia rate-limited it, so a photo that could not be viewed at a good size was not chosen.

### Openverse batch results (15 Dec 2026)

43 items were searched. 12 items in 12 types now show a Flickr photo, each viewed at full size first; 202 items
have a sample photo in total (33 from Commons and Flickr).

| Type | Item | Photo (author, licence) |
|---|---|---|
| Music Instruments | Keyboard 61 keys | keyboard keys close-up (chocolatedazzles, CC BY 2.0) |
| Oil Distributor | Bulk order | stacked oil drums (Jnzl's Photos, CC BY 2.0) |
| Home Healthcare | Elderly care day | senior's hand holding a flower, face out of focus (agilemktg1, public domain) |
| Flooring Install | Floor levelling | freshly levelled screed floor (Bryn Pinzgauer, CC BY 2.0) |
| Livestock Transport | Small animals | goats in a pickup truck (Wonderlane, CC BY 2.0) |
| Container Sales | Fitting | fitted-out container workshop render (Jeremy Levine Design, CC BY 2.0) |
| Bicycle Shop | Children’s bicycle | red children's bicycle (Sebastiaan ter Burg, CC BY 2.0) |
| IP Lawyer | Copyright advice | gavel and law book (Visual Content, CC BY 2.0) |
| Security Consulting | Staff training | guard with earpiece, from behind (ollesvensson, CC BY 2.0) |
| Agrochemical | Herbicide, 1 L | tractor spraying a field (aqua.mech, CC BY 2.0) |
| Mountain Climb | Private expedition | Simien Mountains trail, hikers from behind (Rick McCharles, CC BY 2.0) |
| Image Consultant | Style guide | clothes on hangers (FeatheredTar, CC BY 2.0) |

Still without a photo (31), with the reason:

- No suitable result, or results failed the rules (readable brands or text, number plates, recognisable people or
  children, wrong subject): Pet Shop "Nail clipping"; Camera Rental "Wedding shoot kit", "Camera body"; Gas
  Station "Shop"; Car Care Products "Wash kit", "Fitting or installation"; Chemical Supplies "Industrial detergent
  20 L"; Real Estate Agency "Villa with garden, CMC"; Dermatology "Acne follow-up"; Speech Therapy "Parent
  guidance session"; Occupational Therapy "Home or school visit"; Medical Waste "Staff handling briefing"; Bottled
  Water "Office supply"; Water & Sanitation "Emergency septic emptying"; Graphic Design "Brand book"; Call Center
  "Outbound calls"; Vet Pharmacy "Dewormer"; Desert Camp "Camp bed"; Tourist Car Rental "Minibus with driver";
  Travel Insurance "Medical cover"; Hair Extensions "Extension removal"; Waxing Salon "Full leg wax".
- No results at all: Street Food Aggregator "Ertib"; Call Center "After-hours answering"; Vet Pharmacy "Wound
  spray"; Waxing Salon "Underarm wax".
- Possible Commons photos that could not be viewed because Wikimedia refused this environment (robot-policy 429,
  and 424 through Openverse): Hardware Store "Cement 50 kg"; Dermatology "Mole check"; Sports Academy
  "Taekwondo"; Barber Supply "Barber cape"; Beauty Equipment "Facial steamer". Retry them from an environment
  Wikimedia accepts, or skip them.

Second Openverse round (15 Dec 2026, Flickr only, new search words): 4 more items, each viewed at full size.
206 items have a sample photo in total.

| Type | Item | Photo (author, licence) |
|---|---|---|
| Dermatology | Acne follow-up | unbranded cream jar close-up (sunshinecity, CC BY 2.0) |
| Chemical Supplies | Industrial detergent 20 L | plain white jerry cans (laxmanrao1925, public domain) |
| Pet Shop | Nail clipping | dog's paw and nails (Tobyotter, CC BY 2.0) |
| Real Estate Agency | Villa with garden, CMC | house with lawn and garden in Harare, people small and not recognisable (Tips For Travellers, CC BY 2.0) |

Rejected in this round: camera bodies and the lens flat-lay (Sony, Canon, Tamron logos), the Commons cement truck
(brand readable on the bags at full size), a dermatoscope (brand logo); no usable result for car fitting, cement
or mole check. The remaining searches wait for Openverse's daily limit (1,000 anonymous searches a day) to reset.
Unsplash batches 4 to 10 (see "Item photos added") then filled the last 27. No named item is left without a
photo. The four weakest fits (Gas Station "Shop", Speech Therapy "Parent guidance session", Camera Rental
"Wedding shoot kit" and Sports Academy "Taekwondo") were replaced in batch 11. Still the first to replace with
the owner's own photos: Gas Station
"Shop" (a general shop, not one at a fuel station), Car Care Products "Car shampoo 1 L" (foam close-up) and the two roll-up banner items (now a rendered blank stand); the owner's
own photos would fit best. Sports Academy "Taekwondo" moved to a stage photo of a taekwondo team in batch 16. Ice Supply "Block ice" moved to a real
block of ice in batch 17.

Fourth Openverse round (15 Dec 2026): searches in Openverse's other collections (Nappy, Rawpixel, StockSnap,
WordPress photo directory) returned nothing usable for the last items. Nappy and Rawpixel had no matches; the
first run dropped every non-Flickr result because of a thumbnail filter in the curation script (fixed and rerun).
StockSnap and WordPress then returned camera and fuel-station photos, but only fuel pumps and branded stations
(Shell, BP, Texaco), no shop.

Third Openverse round (15 Dec 2026, Flickr only): 9 searches ran before the daily limit stopped it again. Nothing
passed: a camp cot inside a tent (a number plate readable through the window), a barbershop (signs and faces in
the mirror), a taekwondo match (recognisable children), cattle spraying (a brand label on the tank) and a cattle
injection (vaccination, not a wound spray).

### Photo sources checked (15 Dec 2026)

Every free source that could fill the last items, and what happened from this environment:

| Source | Licence | Result |
|---|---|---|
| Unsplash API (demo key) | Unsplash licence | In use; 50 searches an hour. Most remaining items fail on brand names (cameras, gas stations) or faces (therapy). |
| Wikimedia Commons | CC0, CC BY, CC BY-SA, public domain | In use for 21 items; most requests from this cloud environment now get 429 (robot policy). |
| Openverse (Flickr and others) | same | In use for 16 items; anonymous limit of 1,000 requests a day, reached twice today. A free API key raises it but needs an email address (owner action). |
| Europeana API (public demo key `api2demo`) | CC0, CC BY, CC BY-SA, public domain filter | Works; tried for 13 items. Mostly museum and archive photos (old buses, magazine covers, sponsor banners); nothing passed. |
| Smithsonian Open Access (`DEMO_KEY`) | CC0 | Demo key rate-limited (429); museum objects, unlikely to fit. |
| Library of Congress | mostly public domain | Reachable, keyless; historic photos only. |
| Unsplash production access | Unsplash licence | Free. The app owner applies on the Unsplash developer page; approval raises the limit from 50 searches an hour to thousands. Owner action; it would remove the main bottleneck. |
| Pexels | Pexels licence | API key issuance paused. |
| PxHere | labelled CC0 | Reachable, but results are poorly matched and many are reposts of other photographers' work, so the CC0 label cannot be trusted. Not used. |
| Pixabay | Pixabay licence | Needs an owner account and key; no permanent hotlinking, so copies must live in our storage (DECISIONS 2026-12-15). |
| StockSnap, ISO Republic, Kaboompics, Rawpixel | CC0 or free licences | Blocked from this environment (403 or a Cloudflare challenge); no public API. Not tried further: no browser spoofing. |
| Google Images | mixed, mostly copyrighted | Rejected (DECISIONS 2026-12-14). |
| Photos taken by the owner or a local photographer in Ethiopia | owner's own | Best way to replace the weakest fits listed above (Ethiopian context, no brands); needs the owner. |
| AI-generated images | depends on the tool | Not used: needs an owner decision (labelling as illustrations, tool terms, no real brands or people). |

The "Add a ..." placeholder items stay without a photo on purpose. Next option: Pixabay, which needs an owner
account and key and copies of the photos in our storage (DECISIONS 2026-12-15).

## Found in the local-stack check

Starter samples without an About section still got an About sample photo, and Studio uses the About (or first
gallery) photo as the site's share picture (`cover_image`). The owner could not see or remove it, so the server
would have refused to publish with "Share picture". Fixed: `withSamplePhotos` takes the sample's sections.
Browser check on the local stack (Coffee Farm, Starter): photos show in the template preview and Studio, each
labelled and credited; Publish is refused first for the sample contact details, then for the four sample photos;
after removing them the site publishes. A direct API call with a sample photo in a section, or as the share
picture, returns `409 sample_photos`.

## Per category


### Food & Beverage (219 photo places)

| Type | Photos (top / About / gallery / items) | Items without a photo |
|---|---|---|
| Ethiopian Restaurant | 7 (1 / 1 / 3 / 2) | Special kitfo, Beyaynetu, Shiro |
| Pizza & Italian | 8 (1 / 1 / 3 / 3) | Soft drink |
| Chinese & Asian | 8 (1 / 1 / 3 / 3) | Sweet and sour chicken |
| Vegan Restaurant | 9 (1 / 1 / 3 / 4) | — |
| Coffee Shop | 9 (1 / 1 / 3 / 4) | Chechebsa |
| Lounge & Café | 9 (1 / 1 / 3 / 4) | — |
| Food Truck | 7 (1 / 1 / 3 / 2) | Veggie wrap, Soft drink |
| Juice Bar | 9 (1 / 1 / 3 / 4) | — |
| Smoothie Bar | 9 (1 / 1 / 3 / 4) | — |
| Ice Cream Shop | 9 (1 / 1 / 3 / 4) | — |
| Bakery & Pastry | 8 (1 / 1 / 3 / 3) | Dabo |
| Craft Brewery | 7 (1 / 1 / 3 / 2) | Ginger soda, Beef sliders |
| Tej & Traditional | 6 (1 / 1 / 3 / 1) | Tej (bottle), Birz, Shiro |
| Catering Business | 8 (1 / 1 / 3 / 3) | — |
| Food Delivery | 7 (1 / 1 / 3 / 2) | Fasting lunch box, Bottled water |
| Meal Prep Service | 9 (1 / 1 / 3 / 4) | — |
| Canteen Service | 8 (1 / 1 / 3 / 3) | — |
| Street Food Aggregator | 7 (1 / 1 / 3 / 2) | Ertib, Kolo |
| Cooking Classes | 7 (1 / 1 / 3 / 2) | Ethiopian cooking class |
| Butcher Shop | 7 (1 / 1 / 3 / 2) | Minced beef (1 kg) |
| Fish Market | 6 (1 / 1 / 3 / 1) | Nile perch fillet (1 kg), Fish for gulash (1 kg) |
| Honey & Organic | 6 (1 / 1 / 3 / 1) | White honey, Teff flour (5 kg) |
| Spice Shop | 6 (1 / 1 / 3 / 1) | Mitmita (250 g), Shiro powder (1 kg) |
| Snacks Brand | 6 (1 / 1 / 3 / 1) | Kolo (250 g), Snack box (12 packs) |
| Beverage Distributor | 5 (1 / 1 / 3 / 0) | Soft drinks (crate of 24), Bottled water (pack of 12), Juice (case of 12) |
| Coffee Export | 8 (1 / 1 / 3 / 3) | — |
| Oil Distributor | 6 (1 / 1 / 3 / 1) | Cooking oil (20 L), Bulk order |
| Bottled Water | 6 (1 / 1 / 3 / 1) | Water 20 L, Office supply |
| Ice Supply | 6 (1 / 1 / 3 / 1) | Block ice, Event supply |
| Restaurant Supply | 6 (1 / 1 / 3 / 1) | Chef knives set, Takeaway boxes (100) |

**Why some items have no photo:** Ethiopian dishes and ingredients (special kitfo, shiro, beyaynetu, tej, birz, kolo, mitmita, white honey, teff flour) had no Unsplash photo that clearly showed that exact dish or product; a near-miss would mislabel it.

### Hospitality & Tourism (215 photo places)

| Type | Photos (top / About / gallery / items) | Items without a photo |
|---|---|---|
| Hotel & Guesthouse | 8 (1 / 1 / 3 / 3) | — |
| Resort & Spa | 8 (1 / 1 / 3 / 3) | — |
| Eco-Lodge | 7 (1 / 1 / 3 / 2) | Family tukul |
| Bed & Breakfast | 7 (1 / 1 / 3 / 2) | Airport pickup |
| Hostel | 7 (1 / 1 / 3 / 2) | Laundry |
| Campground | 7 (1 / 1 / 3 / 2) | Campfire and dinner |
| Safari Lodge | 7 (1 / 1 / 3 / 2) | Walking safari |
| Desert Camp | 6 (1 / 1 / 3 / 1) | Camp bed, Hut with bedding |
| Wedding Venue | 8 (1 / 1 / 3 / 3) | — |
| Hotel Restaurant | 6 (1 / 1 / 3 / 1) | Lunch set menu, Fasting platter |
| Tour Operator | 10 (1 / 1 / 6 / 2) | Private tour |
| Cultural Guide | 7 (1 / 1 / 3 / 2) | Private guiding |
| Historical Tour | 7 (1 / 1 / 3 / 2) | Private tour |
| Coffee Tour | 8 (1 / 1 / 3 / 3) | — |
| Photo Tour | 7 (1 / 1 / 3 / 2) | Market photo tour |
| Bird Watching | 7 (1 / 1 / 3 / 2) | Endemics trip |
| Pilgrimage Tour | 6 (1 / 1 / 3 / 1) | Axum pilgrimage, Group pilgrimage |
| Balloon Tour | 8 (1 / 1 / 3 / 3) | — |
| Horse Riding | 8 (1 / 1 / 3 / 3) | — |
| Bike Tour | 7 (1 / 1 / 3 / 2) | City bike tour |
| Lake Cruise | 7 (1 / 1 / 3 / 2) | Island monasteries trip |
| Rafting | 8 (1 / 1 / 3 / 3) | — |
| Helicopter Tour | 8 (1 / 1 / 3 / 3) | — |
| Mountain Climb | 7 (1 / 1 / 3 / 2) | Private expedition |
| Tourist Info | 7 (1 / 1 / 3 / 2) | Guide booking |
| Tourist Car Rental | 6 (1 / 1 / 3 / 1) | Minibus with driver, Airport transfer |
| Travel Insurance | 5 (1 / 1 / 3 / 0) | Trip cover, Medical cover, Group cover |
| Visa Service | 6 (1 / 1 / 3 / 1) | e-Visa help, Visa extension help |
| Airport Greet | 8 (1 / 1 / 3 / 3) | — |
| Souvenir Shop | 7 (1 / 1 / 3 / 2) | Wooden cross |

**Why some items have no photo:** Site-specific trips (Axum, the Lake Tana island monasteries), Ethiopian endemic birds, a family tukul and plain services (laundry, minibus) had no accurate photo, or only photos with recognisable people or branded buses.

### Beauty & Personal Care (238 photo places)

| Type | Photos (top / About / gallery / items) | Items without a photo |
|---|---|---|
| Hair Salon | 9 (1 / 1 / 3 / 4) | Gift set |
| Men's Salon | 7 (1 / 1 / 3 / 2) | Kids haircut |
| Men's Grooming | 10 (1 / 1 / 3 / 5) | — |
| Barber Supply | 6 (1 / 1 / 3 / 1) | Barber cape, Clipper blades |
| Hair Extensions | 9 (1 / 1 / 3 / 4) | Extension removal |
| Wig Shop | 8 (1 / 1 / 3 / 3) | Wig styling, Wig fitting |
| Skin Care | 9 (1 / 1 / 3 / 4) | Gift set |
| Nail Studio | 9 (1 / 1 / 3 / 4) | Gift set |
| Lash Extensions | 8 (1 / 1 / 3 / 3) | — |
| Permanent Makeup | 6 (1 / 1 / 3 / 1) | Consultation and patch test, Touch-up visit |
| Waxing Salon | 7 (1 / 1 / 3 / 2) | Gift set, Full leg wax, Underarm wax |
| Henna Art | 9 (1 / 1 / 3 / 4) | Henna powder |
| Bridal Services | 8 (1 / 1 / 3 / 3) | — |
| Makeup Agency | 8 (1 / 1 / 3 / 3) | — |
| Tattoo Studio | 8 (1 / 1 / 3 / 3) | — |
| Massage Therapy | 8 (1 / 1 / 3 / 3) | — |
| Aromatherapy | 10 (1 / 1 / 3 / 5) | — |
| Reflexology | 8 (1 / 1 / 3 / 3) | — |
| Body Sculpting | 6 (1 / 1 / 3 / 1) | Consultation, Follow-up visit |
| Weight Loss | 6 (1 / 1 / 3 / 1) | First consultation, Weekly check-in |
| Cosmetic Dentistry | 8 (1 / 1 / 3 / 3) | — |
| Perfume Shop | 7 (1 / 1 / 3 / 2) | Gift set |
| Natural Soap | 8 (1 / 1 / 3 / 3) | — |
| Herbal Beauty | 8 (1 / 1 / 3 / 3) | — |
| Beauty Box | 8 (1 / 1 / 3 / 3) | — |
| Beauty Equipment | 7 (1 / 1 / 3 / 2) | Facial steamer |
| Fitness Wear | 8 (1 / 1 / 3 / 3) | — |
| Personal Stylist | 8 (1 / 1 / 3 / 3) | — |
| Image Consultant | 8 (1 / 1 / 3 / 3) | Style guide, Team workshop |
| Beauty School | 8 (1 / 1 / 3 / 3) | — |

**Why some items have no photo:** Gift sets, barber capes, waxing areas, henna powder, facial steamers and consultations: the candidates showed faces, brand packaging or the wrong thing.

### Business & Commerce (210 photo places)

| Type | Photos (top / About / gallery / items) | Items without a photo |
|---|---|---|
| Fashion & Clothing Store | 7 (1 / 1 / 3 / 2) | Netela scarf |
| Jewelry Shop | 7 (1 / 1 / 3 / 2) | Silver Meskel cross |
| Cosmetics Store | 9 (1 / 1 / 3 / 4) | Matte lipstick |
| Baby & Maternity | 7 (1 / 1 / 3 / 2) | Baby carrier, Maternity dress |
| Thrift Store | 7 (1 / 1 / 3 / 2) | Denim jacket (pre-loved) |
| Luggage Store | 7 (1 / 1 / 3 / 2) | Travel backpack |
| Textile & Fabric | 8 (1 / 1 / 3 / 3) | Habesha kemis fabric |
| Electronics & Appliances | 5 (1 / 1 / 3 / 0) | Smartphone 128 GB, 43" LED TV, Blender 1.5 L, Delivery and installation, Repair |
| Furniture & Decor | 8 (1 / 1 / 3 / 3) | — |
| Bookshop & Stationery | 6 (1 / 1 / 3 / 1) | Grade 12 exam guide, Amharic novel |
| Toys & Children | 7 (1 / 1 / 3 / 2) | Picture book |
| Sports Equipment | 9 (1 / 1 / 3 / 4) | Football jersey, Bike service |
| Music Instruments | 7 (1 / 1 / 3 / 2) | Krar, Keyboard 61 keys, Repair and set-up |
| Pet Shop | 7 (1 / 1 / 3 / 2) | Dog food 10 kg, Cat litter 5 L, Nail clipping |
| Gift Shop | 5 (1 / 1 / 3 / 0) | Gift box, Personalised mug, Custom gift hamper |
| Camera Rental | 7 (1 / 1 / 3 / 2) | Video light kit, Wedding shoot kit, Camera body |
| Religious Products | 6 (1 / 1 / 3 / 1) | Baptism gift set, Wooden cross for the home, Prayer book |
| Pharmacy & Drugstore | 8 (1 / 1 / 3 / 3) | — |
| Supermarket & Grocery | 5 (1 / 1 / 3 / 0) | Teff flour 5 kg, Cooking oil 3 L, Fresh milk 1 L |
| Cleaning Supplies | 7 (1 / 1 / 3 / 2) | Laundry soap 3 kg |
| Gas Station | 9 (1 / 1 / 3 / 4) | Tyre air and repair, Shop |
| Auto Parts & Garage | 9 (1 / 1 / 3 / 4) | Car battery 70Ah, Brake check |
| Hardware Store | 7 (1 / 1 / 3 / 2) | Cement 50 kg, Fitting or installation, Add a service |
| Car Care Products | 7 (1 / 1 / 3 / 2) | Car shampoo 1 L, Wash kit, Fitting or installation, Add a service |
| Chemical Supplies | 6 (1 / 1 / 3 / 1) | Industrial detergent 20 L, Water treatment chemicals, Safety data sheets, Delivery to your site |
| Wholesale Supplier | 6 (1 / 1 / 3 / 1) | Rice, 50 kg bag, Soft drinks, crate of 24 |
| Import/Export | 7 (1 / 1 / 3 / 2) | Customs paperwork |
| Office Supplies | 8 (1 / 1 / 3 / 3) | — |
| Printing & Branding | 5 (1 / 1 / 3 / 0) | Business cards, Roll-up banner, Branded T-shirts and caps, Add a job you printed |
| Real Estate Agency | 7 (1 / 1 / 3 / 2) | Villa with garden, CMC |

**Why some items have no photo:** Ethiopian goods (teff flour, krar, silver Meskel cross, netela, habesha kemis fabric, Amharic books, Grade 12 guides), branded electronics (TVs, blenders, phones) and branded packs (oil, milk, pet food, car shampoo) showed logos, text or the wrong product.

### Health & Medical (218 photo places)

| Type | Photos (top / About / gallery / items) | Items without a photo |
|---|---|---|
| Medical Clinic | 8 (1 / 1 / 3 / 3) | — |
| Dental Clinic | 7 (1 / 1 / 3 / 2) | Filling |
| Eye Care & Optical | 7 (1 / 1 / 3 / 2) | Add a frame, Contact lenses, Contact lens fitting |
| Maternity Clinic | 8 (1 / 1 / 3 / 3) | — |
| Oncology Center | 7 (1 / 1 / 3 / 2) | Follow-up visit |
| Dermatology | 5 (1 / 1 / 3 / 0) | Add a product, Skin consultation, Acne follow-up, Mole check |
| Pediatric Clinic | 7 (1 / 1 / 3 / 2) | Growth check-up |
| Fertility Clinic | 7 (1 / 1 / 3 / 2) | Follow-up visit |
| Sleep Clinic | 7 (1 / 1 / 3 / 2) | Add a device or mask, Follow-up visit |
| Podiatry | 7 (1 / 1 / 3 / 2) | Insoles fitting |
| Mental Health | 8 (1 / 1 / 3 / 3) | — |
| Physiotherapy | 7 (1 / 1 / 3 / 2) | Home visit |
| Speech Therapy | 7 (1 / 1 / 3 / 2) | Parent guidance session |
| Occupational Therapy | 7 (1 / 1 / 3 / 2) | Home or school visit |
| Chiropractic | 8 (1 / 1 / 3 / 3) | — |
| Addiction Treatment | 8 (1 / 1 / 3 / 3) | — |
| Gym & Fitness | 8 (1 / 1 / 3 / 3) | — |
| Spa & Wellness | 7 (1 / 1 / 3 / 2) | Couple package |
| Nutrition Coaching | 7 (1 / 1 / 3 / 2) | Follow-up session |
| Herbal Medicine | 7 (1 / 1 / 3 / 2) | Add a tea or herb, Follow-up visit |
| Diagnostic Lab | 8 (1 / 1 / 3 / 3) | — |
| Lab Supplies | 10 (1 / 1 / 3 / 5) | Delivery to your lab |
| Blood Bank | 8 (1 / 1 / 3 / 3) | — |
| Medical Waste | 5 (1 / 1 / 3 / 0) | Collection from clinics, Sharps containers, Staff handling briefing |
| Home Healthcare | 7 (1 / 1 / 3 / 2) | Elderly care day |
| Ambulance Service | 8 (1 / 1 / 3 / 3) | — |
| Veterinary Clinic | 7 (1 / 1 / 3 / 2) | Farm visit |
| Safety Training | 6 (1 / 1 / 3 / 1) | Fire safety training, Workplace safety briefing |
| Medical Tourism | 8 (1 / 1 / 3 / 3) | — |
| Public Health | 7 (1 / 1 / 3 / 2) | Community health talk |

**Why some items have no photo:** Dermatology and medical-waste items, follow-up visits and contact lenses: candidates showed patients' faces, brands or nothing specific to the service.

### Professional Services (230 photo places)

| Type | Photos (top / About / gallery / items) | Items without a photo |
|---|---|---|
| Law Firm | 8 (1 / 1 / 3 / 3) | — |
| IP Lawyer | 7 (1 / 1 / 3 / 2) | Copyright advice |
| Patent Agent | 8 (1 / 1 / 3 / 3) | — |
| Immigration | 8 (1 / 1 / 3 / 3) | — |
| Notary Public | 8 (1 / 1 / 3 / 3) | — |
| Business Registration | 9 (1 / 1 / 3 / 4) | — |
| Accounting & Tax | 8 (1 / 1 / 3 / 3) | — |
| Financial Advisor | 8 (1 / 1 / 3 / 3) | — |
| Insurance | 8 (1 / 1 / 3 / 3) | — |
| Real Estate Appraisal | 7 (1 / 1 / 3 / 2) | Machinery valuation |
| Quantity Surveyor | 8 (1 / 1 / 3 / 3) | — |
| Marketing Agency | 8 (1 / 1 / 3 / 3) | Add a project |
| Printing & Design | 6 (1 / 1 / 3 / 1) | Banner and roll-up, Branded T-shirts, Add a project |
| Graphic Design | 7 (1 / 1 / 3 / 2) | Brand book, Add a project |
| Web Development | 8 (1 / 1 / 3 / 3) | Add a project |
| Voice Over | 8 (1 / 1 / 3 / 3) | Add a project |
| Translation | 8 (1 / 1 / 3 / 3) | Add a project |
| Architecture Firm | 8 (1 / 1 / 3 / 3) | Add a project |
| Engineering | 7 (1 / 1 / 3 / 2) | Site supervision, Add a project |
| Environmental | 8 (1 / 1 / 3 / 3) | Add a project |
| Security Consulting | 7 (1 / 1 / 3 / 2) | Staff training, Add a project |
| IT Support | 7 (1 / 1 / 3 / 2) | Computer repair, Add a project |
| HR & Recruitment | 8 (1 / 1 / 3 / 3) | — |
| Virtual Assistant | 8 (1 / 1 / 3 / 3) | — |
| Call Center | 6 (1 / 1 / 3 / 1) | Outbound calls, After-hours answering |
| Mailing Service | 8 (1 / 1 / 3 / 3) | — |
| Data Entry | 8 (1 / 1 / 3 / 3) | — |
| Event Management | 8 (1 / 1 / 3 / 3) | Add an event |
| Wedding Planner | 8 (1 / 1 / 3 / 3) | Add an event |
| Funeral Services | 7 (1 / 1 / 3 / 2) | Mourning tent and chairs |

**Why some items have no photo:** HR, after-hours or outbound calls, mourning tents, patents and brand books are services with no honest single photo; candidates were faces, screens of text or logos.

### Education (229 photo places)

| Type | Photos (top / About / gallery / items) | Items without a photo |
|---|---|---|
| Kindergarten | 8 (1 / 1 / 3 / 3) | — |
| Special Needs | 8 (1 / 1 / 3 / 3) | — |
| Religious School | 8 (1 / 1 / 3 / 3) | — |
| Adult Literacy | 8 (1 / 1 / 3 / 3) | — |
| Summer Camp | 8 (1 / 1 / 3 / 3) | — |
| Exam Prep | 8 (1 / 1 / 3 / 3) | — |
| Test Prep Center | 7 (1 / 1 / 3 / 2) | SAT preparation |
| Language School | 8 (1 / 1 / 3 / 3) | — |
| Online Learning | 8 (1 / 1 / 3 / 3) | — |
| Study Abroad | 8 (1 / 1 / 3 / 3) | — |
| Scholarship Info | 8 (1 / 1 / 3 / 3) | — |
| Driving School | 8 (1 / 1 / 3 / 3) | — |
| Vocational Training | 7 (1 / 1 / 3 / 2) | Electrical installation |
| Nursing School | 8 (1 / 1 / 3 / 3) | — |
| Aviation Training | 6 (1 / 1 / 3 / 1) | Ground handling course, Ticketing and reservations |
| Hospitality Training | 8 (1 / 1 / 3 / 3) | — |
| Computer Training | 8 (1 / 1 / 3 / 3) | — |
| Teacher Training | 8 (1 / 1 / 3 / 3) | — |
| Agri Training | 7 (1 / 1 / 3 / 2) | Vegetable growing |
| Culinary School | 7 (1 / 1 / 3 / 2) | Ethiopian cuisine short course |
| Music School | 7 (1 / 1 / 3 / 2) | Krar or masinko lessons |
| Art School | 8 (1 / 1 / 3 / 3) | — |
| Sports Academy | 7 (1 / 1 / 3 / 2) | Taekwondo |
| Photography Class | 8 (1 / 1 / 3 / 3) | — |
| STEM Robotics | 8 (1 / 1 / 3 / 3) | — |
| Entrepreneurship | 7 (1 / 1 / 3 / 2) | Mentoring session |
| Public Speaking | 7 (1 / 1 / 3 / 2) | Presentation practice |
| Parenting Workshop | 8 (1 / 1 / 3 / 3) | — |
| School Supply | 7 (1 / 1 / 3 / 2) | School uniforms |
| Educational Toys | 8 (1 / 1 / 3 / 3) | — |

**Why some items have no photo:** Krar and masinko lessons, taekwondo, an Ethiopian cuisine course, uniforms, aviation ground handling and ticketing, SAT, mentoring and presentation practice: no accurate photo without a recognisable student or text.

### Transport & Logistics (235 photo places)

| Type | Photos (top / About / gallery / items) | Items without a photo |
|---|---|---|
| Taxi Service | 8 (1 / 1 / 3 / 3) | — |
| Bajaj Service | 8 (1 / 1 / 3 / 3) | — |
| School Bus | 8 (1 / 1 / 3 / 3) | — |
| Airport Shuttle | 8 (1 / 1 / 3 / 3) | — |
| Tour Charter | 8 (1 / 1 / 3 / 3) | — |
| Car Rental | 8 (1 / 1 / 3 / 3) | — |
| Travel Agency | 8 (1 / 1 / 3 / 3) | — |
| Courier Service | 8 (1 / 1 / 3 / 3) | — |
| Courier Franchise | 7 (1 / 1 / 3 / 2) | International documents |
| Moving Service | 8 (1 / 1 / 3 / 3) | — |
| Air Cargo | 8 (1 / 1 / 3 / 3) | — |
| Boat Transport | 8 (1 / 1 / 3 / 3) | — |
| Fuel Transport | 8 (1 / 1 / 3 / 3) | — |
| Livestock Transport | 7 (1 / 1 / 3 / 2) | Small animals |
| Refrigerated Transport | 8 (1 / 1 / 3 / 3) | — |
| Port Handling | 8 (1 / 1 / 3 / 3) | — |
| Container Sales | 8 (1 / 1 / 3 / 3) | Fitting |
| Vehicle Import | 7 (1 / 1 / 3 / 2) | Import on order, Add the make and model |
| Vehicle Leasing | 7 (1 / 1 / 3 / 2) | Pick-up lease |
| Bicycle Shop | 7 (1 / 1 / 3 / 2) | Children’s bicycle |
| Auto Body Repair | 8 (1 / 1 / 3 / 3) | — |
| Tire Shop | 9 (1 / 1 / 3 / 4) | — |
| Car Wash | 8 (1 / 1 / 3 / 3) | — |
| Motorcycle Parts | 8 (1 / 1 / 3 / 3) | — |
| Car Battery | 7 (1 / 1 / 3 / 2) | Car battery 70 Ah |
| Auto Glass | 8 (1 / 1 / 3 / 3) | — |
| License Assistance | 8 (1 / 1 / 3 / 3) | — |
| Roadside Help | 8 (1 / 1 / 3 / 3) | — |
| Vehicle Tracking | 8 (1 / 1 / 3 / 3) | — |
| Truck Stop | 8 (1 / 1 / 3 / 3) | Meals for drivers, Shower and rest room |

**Why some items have no photo:** A children's bicycle, a 70 Ah car battery, truck-stop meals and showers, small animals in transport, air-cargo extras, international courier documents and vehicles on order: candidates showed brands, faces or a different thing.

### Construction & Trade (234 photo places)

| Type | Photos (top / About / gallery / items) | Items without a photo |
|---|---|---|
| Construction Company | 8 (1 / 1 / 3 / 3) | Add a finished project |
| Real Estate Developer | 8 (1 / 1 / 3 / 3) | Add a finished project, Add a unit, for example Block B, 3-bedroom |
| Roofing Contractor | 7 (1 / 1 / 3 / 2) | Gutters and downpipes, Add a finished project |
| Prefab Buildings | 7 (1 / 1 / 3 / 2) | Prefab house, Add a finished project |
| Pool Construction | 8 (1 / 1 / 3 / 3) | Add a finished project |
| Demolition | 8 (1 / 1 / 3 / 3) | Add a finished project |
| Scaffolding | 8 (1 / 1 / 3 / 3) | Add a finished project |
| Concrete Cutting | 7 (1 / 1 / 3 / 2) | Floor sawing, Add a finished project |
| Architect & Interior | 8 (1 / 1 / 3 / 3) | Add a finished project |
| Surveying | 8 (1 / 1 / 3 / 3) | Add a finished project |
| Building Inspection | 8 (1 / 1 / 3 / 3) | Add a finished project |
| Plumbing & Electrical | 8 (1 / 1 / 3 / 3) | Add a finished project |
| Glass & Aluminum | 8 (1 / 1 / 3 / 3) | Add a finished project |
| Tile & Flooring | 8 (1 / 1 / 3 / 3) | Tile fitting |
| Flooring Install | 7 (1 / 1 / 3 / 2) | Floor levelling, Add a finished project |
| Metal Fabrication | 8 (1 / 1 / 3 / 3) | Add a finished project |
| Insulation | 7 (1 / 1 / 3 / 2) | Wall insulation, Add a finished project |
| Waterproofing | 8 (1 / 1 / 3 / 3) | Add a finished project |
| Paint Shop | 8 (1 / 1 / 3 / 3) | — |
| Landscaping | 8 (1 / 1 / 3 / 3) | Add a finished project |
| Solar Energy | 8 (1 / 1 / 3 / 3) | Add a finished project |
| Generator Supply | 8 (1 / 1 / 3 / 3) | Add a finished project |
| Elevator Services | 8 (1 / 1 / 3 / 3) | Add a finished project |
| Heavy Equipment | 8 (1 / 1 / 3 / 3) | — |
| Event Equipment | 8 (1 / 1 / 3 / 3) | — |
| Fire Safety | 8 (1 / 1 / 3 / 3) | — |
| Cleaning Services | 8 (1 / 1 / 3 / 3) | — |
| Security Services | 8 (1 / 1 / 3 / 3) | — |
| Water & Sanitation | 7 (1 / 1 / 3 / 2) | Emergency septic emptying |
| Waste Management | 8 (1 / 1 / 3 / 3) | — |

**Why some items have no photo:** Emergency septic work, safety items, floor levelling and sawing, wall insulation, showers, gutters and downpipes had no accurate photo; the "Add a finished project" portfolio placeholders are left empty on purpose so the owner adds their own work.

### Agriculture & Farming (222 photo places)

| Type | Photos (top / About / gallery / items) | Items without a photo |
|---|---|---|
| Farm Producer | 8 (1 / 1 / 3 / 3) | — |
| Coffee Farm | 11 (1 / 1 / 6 / 3) | — |
| Flower Export | 7 (1 / 1 / 3 / 2) | Bouquets for local buyers |
| Spice Farm | 7 (1 / 1 / 3 / 2) | Korarima (Ethiopian cardamom) |
| Fruit Orchard | 7 (1 / 1 / 3 / 2) | Mangoes |
| Vegetable Farm | 8 (1 / 1 / 3 / 3) | — |
| Teff Farming | 5 (1 / 1 / 3 / 0) | White teff (magna), Mixed teff (sergegna), Teff by the kg |
| Oilseed Farming | 7 (1 / 1 / 3 / 2) | Sesame for local buyers |
| Cereal Farming | 8 (1 / 1 / 3 / 3) | — |
| Horticulture | 8 (1 / 1 / 3 / 3) | — |
| Poultry Farm | 8 (1 / 1 / 3 / 3) | — |
| Fish Farm | 7 (1 / 1 / 3 / 2) | Tilapia fillet |
| Goat & Sheep | 7 (1 / 1 / 3 / 2) | Delivery to your home, Add an animal, for example Menz ram |
| Cattle Ranch | 8 (1 / 1 / 3 / 3) | Add an animal, for example Borana bull |
| Beekeeping | 7 (1 / 1 / 3 / 2) | White honey |
| Dairy Processing | 6 (1 / 1 / 3 / 1) | Yoghurt (ergo), Butter (kibe) |
| Veterinary Services | 6 (1 / 1 / 3 / 1) | Emergency farm visit, Vaccination day |
| Vet Pharmacy | 6 (1 / 1 / 3 / 1) | Dewormer, Wound spray |
| Agri Supplies | 8 (1 / 1 / 3 / 3) | — |
| Farm Machinery | 8 (1 / 1 / 3 / 3) | — |
| Irrigation | 8 (1 / 1 / 3 / 3) | — |
| Seed Multiplication | 8 (1 / 1 / 3 / 3) | — |
| Agrochemical | 6 (1 / 1 / 3 / 1) | Herbicide, 1 L, Fungicide, 1 kg |
| Feed Mill | 8 (1 / 1 / 3 / 3) | — |
| Agro-Processing | 8 (1 / 1 / 3 / 3) | — |
| Organic Certification | 7 (1 / 1 / 3 / 2) | Group certification for cooperatives |
| Soil Testing | 8 (1 / 1 / 3 / 3) | — |
| Farm Software | 7 (1 / 1 / 3 / 2) | Free demo |
| Cooperative | 8 (1 / 1 / 3 / 3) | — |
| Extension Services | 6 (1 / 1 / 3 / 1) | Training for farmer groups, Business plan for your farm |

**Why some items have no photo:** Ethiopian produce and processed goods (teff grain types, korarima, white honey, kibe butter, ergo, tilapia fillet, noug as such), branded farm inputs (fertiliser bags, agrochemicals, feed, vet drugs), live-animal placeholders ("Add an animal") and vet services with animals on a table (pets only on Unsplash) had no accurate photo. Teff fields and grain are shown with a field and close-up grain photo, never claimed as teff in an item.

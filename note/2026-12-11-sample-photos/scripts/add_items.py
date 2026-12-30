#!/usr/bin/env python3
# SUPERSEDED (30 Dec 2026) by add_items.mjs, kept as a record. Do not run or edit; see ../README.md "How it is built".
"""Add the item photos (A), hero overrides (H), About overrides (B) and gallery replacements (G) in
picks_added.py to the generated library, in place, and removes the Unsplash item photos listed in D
(so that a clearer Wikimedia Commons or Flickr photo in picks_commons.py can show instead; DECISIONS
2026-12-21).

gen.py rebuilds the whole library from picks.py and the cached Unsplash search
results, which are not kept in Git. This script needs no cache: each added
photo's record (image address, photographer, download link) is in
../added_photos.json. It is safe to run again; it changes nothing the second time.

Checks (the run stops and changes nothing if one fails):
- the business type exists in the library;
- the image path is a plain photo path and its ixid has the shared prefix;
- a photo is used at most once per type (hero, About, gallery and items together).

Writes frontend-next/lib/samplePhotoLibrary.ts and samplePhotoCredits.ts, and
$S/pings.json (download links of the added photos) when S is set, for ping.py.
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
LIB = f'{REPO}/frontend-next/lib/samplePhotoLibrary.ts'
CRED = f'{REPO}/frontend-next/lib/samplePhotoCredits.ts'
PREFIX = 'M3wxMTU5MzQ2fDB8MXxzZWFyY2h8'

ns = {}
exec(open(f'{HERE}/picks_added.py').read(), ns)
A = ns['A']
H = ns.get('H', {})
B = ns.get('B', {})  # About-photo overrides, same rules as H
G = ns.get('G', {})  # gallery replacements: type -> {old photo id: 'id:new photo id'}
D = ns.get('D', {})  # Unsplash item photos to remove: type -> [item name], replaced in picks_commons.py
REC = json.load(open(os.path.join(HERE, '..', 'added_photos.json')))


def js(s):
    return json.dumps(s, ensure_ascii=False)


src = open(LIB).read()
cred = open(CRED).read()

# PHOTOS block
m = re.search(r'const PHOTOS: Record<string, string> = \{\n(.*?)\n\};\n', src, re.S)
photos = dict(json.loads('{' + m.group(1).rstrip(',') + '}'))
# SAMPLE_PHOTO_LIBRARY block, one type per line
lm = re.search(r'export const SAMPLE_PHOTO_LIBRARY: Record<string, TypeSamplePhotos> = \{\n(.*?)\n\};\n', src, re.S)
lib = {}
for line in lm.group(1).split('\n'):
    t, body = re.match(r'  ("(?:[^"\\]|\\.)*"): (\{.*\}),$', line).groups()
    lib[json.loads(t)] = json.loads(re.sub(r'(?<=[{,] )(hero|about|gallery|items):', r'"\1":', body))
# credits block
cm = re.search(r'= \{\n(.*?)\n\};', cred, re.S)
credits = {}
for line in cm.group(1).split('\n'):
    k, name, user = re.match(r'  ("[^"]+"): \{ name: ("(?:[^"\\]|\\.)*"), username: ("[^"]+") \},$', line).groups()
    credits[json.loads(k)] = (json.loads(name), json.loads(user))

errors, pings, added = [], {}, 0
for t, items in A.items():
    if t not in lib:
        errors.append(f'unknown type {t!r}')
        continue
    e = lib[t]
    for item, ref in items.items():
        if item in D.get(t, ()):
            continue  # removed below; the item's photo comes from picks_commons.py
        assert ref.startswith('id:'), ref
        uid = ref[3:]
        r = REC[uid]
        mm = re.match(r'https://images\.unsplash\.com/((?:flagged/)?([A-Za-z0-9_-]+))\?ixid=([A-Za-z0-9_-]+)', r['raw'])
        path, pid, ixid = mm.group(1), mm.group(2), mm.group(3)
        if not ixid.startswith(PREFIX) or not pid.startswith('photo-'):
            errors.append(f'{t} / {item}: not a plain photo address')
            continue
        its = e.setdefault('items', {})
        if its.get(item) == uid:
            continue
        used = [e.get('hero'), e.get('about'), *e.get('gallery', []), *[v for k, v in its.items() if k != item]]
        if uid in used:
            errors.append(f'{t} / {item}: photo {uid} is already used in this type')
            continue
        its[item] = uid
        photos.setdefault(uid, f'{path}|{ixid[len(PREFIX):]}')  # keep the ixid already in use
        credits[pid] = (r['name'], r['username'])
        pings[uid] = r['download_location']
        added += 1

# Hero (H) and About (B) overrides: same checks as items; the photo must not be used elsewhere in the type.
heroes = abouts = 0
for slot, t, ref in [('hero', t, r) for t, r in H.items()] + [('about', t, r) for t, r in B.items()]:
    if t not in lib:
        errors.append(f'unknown type {t!r}')
        continue
    assert ref.startswith('id:'), ref
    uid = ref[3:]
    r = REC[uid]
    mm = re.match(r'https://images\.unsplash\.com/((?:flagged/)?([A-Za-z0-9_-]+))\?ixid=([A-Za-z0-9_-]+)', r['raw'])
    path, pid, ixid = mm.group(1), mm.group(2), mm.group(3)
    if not ixid.startswith(PREFIX) or not pid.startswith('photo-'):
        errors.append(f'{t} / {slot}: not a plain photo address')
        continue
    e = lib[t]
    if e.get(slot) == uid:
        continue
    other = 'about' if slot == 'hero' else 'hero'
    used = [e.get(other), *e.get('gallery', []), *e.get('items', {}).values()]
    if uid in used:
        errors.append(f'{t} / {slot}: photo {uid} is already used in this type')
        continue
    e[slot] = uid
    photos.setdefault(uid, f'{path}|{ixid[len(PREFIX):]}')
    credits[pid] = (r['name'], r['username'])
    pings[uid] = r['download_location']
    if slot == 'hero':
        heroes += 1
    else:
        abouts += 1

# Gallery replacements (G): swap one gallery photo for another, in the same position.
galleries = 0
for t, repl in G.items():
    if t not in lib:
        errors.append(f'unknown type {t!r}')
        continue
    e = lib[t]
    gal = e.get('gallery', [])
    for old, ref in repl.items():
        assert ref.startswith('id:'), ref
        uid = ref[3:]
        if uid in gal and old not in gal:
            continue  # already replaced
        if old not in gal:
            errors.append(f'{t} / gallery: photo {old} is not in the gallery')
            continue
        r = REC[uid]
        mm = re.match(r'https://images\.unsplash\.com/((?:flagged/)?([A-Za-z0-9_-]+))\?ixid=([A-Za-z0-9_-]+)', r['raw'])
        path, pid, ixid = mm.group(1), mm.group(2), mm.group(3)
        if not ixid.startswith(PREFIX) or not pid.startswith('photo-'):
            errors.append(f'{t} / gallery: not a plain photo address')
            continue
        used = [e.get('hero'), e.get('about'), *gal, *e.get('items', {}).values()]
        if uid in used:
            errors.append(f'{t} / gallery: photo {uid} is already used in this type')
            continue
        gal[gal.index(old)] = uid
        photos.setdefault(uid, f'{path}|{ixid[len(PREFIX):]}')
        credits[pid] = (r['name'], r['username'])
        pings[uid] = r['download_location']
        galleries += 1

# Removed Unsplash item photos (D): the item keeps its name; commons_add.py gives it a Commons or Flickr photo.
dropped = 0
for t, names in D.items():
    if t not in lib:
        errors.append(f'unknown type {t!r}')
        continue
    for item in names:
        if lib[t].get('items', {}).pop(item, None):
            dropped += 1
    if 'items' in lib[t] and not lib[t]['items']:
        del lib[t]['items']

if errors:
    sys.exit('\n'.join(errors))

P = '\n'.join(f'  {js(k)}: {js(photos[k])},' for k in sorted(photos))
rows = []
for t, e in lib.items():
    parts = [f'{k}: {js(e[k])}' for k in ('hero', 'about') if k in e]
    if 'gallery' in e:
        parts.append('gallery: [' + ', '.join(js(x) for x in e['gallery']) + ']')
    if e.get('items'):
        parts.append('items: { ' + ', '.join(f'{js(a)}: {js(b)}' for a, b in e['items'].items()) + ' }')
    rows.append(f'  {js(t)}: {{ ' + ', '.join(parts) + ' },')
src = src[:m.start(1)] + P + src[m.end(1):]
lm = re.search(r'export const SAMPLE_PHOTO_LIBRARY: Record<string, TypeSamplePhotos> = \{\n(.*?)\n\};\n', src, re.S)
src = src[:lm.start(1)] + '\n'.join(rows) + src[lm.end(1):]
open(LIB, 'w').write(src)
C = '\n'.join(f'  {js(k)}: {{ name: {js(n)}, username: {js(u)} }},' for k, (n, u) in sorted(credits.items()))
cm = re.search(r'= \{\n(.*?)\n\};', cred, re.S)
open(CRED, 'w').write(cred[:cm.start(1)] + C + cred[cm.end(1):])
if os.environ.get('S'):
    # Merge with the queue already there, so an earlier batch's photos are not dropped before ping.py runs.
    pf = f"{os.environ['S']}/pings.json"
    queued = json.load(open(pf)) if os.path.exists(pf) else {}
    queued.update(pings)
    json.dump(queued, open(pf, 'w'), indent=0)
print(f'{added} item photos added; {heroes} hero photos replaced; {abouts} About photos replaced; '
      f'{galleries} gallery photos replaced; {dropped} item photos removed; '
      f'{len(photos)} photos in the library')

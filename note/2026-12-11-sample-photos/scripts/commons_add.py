#!/usr/bin/env python3
# SUPERSEDED (30 Dec 2026) by commons_add.mjs, kept as a record. Do not run or edit; see ../README.md "How it is built".
"""Write the Wikimedia Commons and Flickr sample photos into frontend-next/lib/sampleCommonsPhotos.ts.

Inputs (both in Git):
- picks_commons.py: C[type][item] = 'wm-<page id>' (Commons) or 'fl-<photo id>' (Flickr, found
  through Openverse), the photo chosen after viewing it;
- ../commons_photos.json: each photo's record (Commons: file path, width, author, licence,
  licence address, file page; Flickr: server, id, secret, owner, width, author, licence,
  licence address, photo page), saved when it was chosen.

Checks (the run stops and changes nothing if one fails):
- the licence is public domain, CC0, CC BY or CC BY-SA (never NC or ND; DECISIONS
  2026-12-14 "Wikimedia Commons sample photos");
- the record has an author and, except for public domain and CC0, a licence address;
- the business type exists in the library, and the item has no Unsplash photo there;
- a photo is used at most once per type (with the type's Unsplash photos).

It is safe to run again; it changes nothing the second time.
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
LIB = f'{REPO}/frontend-next/lib/samplePhotoLibrary.ts'
OUT = f'{REPO}/frontend-next/lib/sampleCommonsPhotos.ts'
LICENCE = re.compile(r'^(Public domain|CC0( 1\.0)?|CC BY(-SA)? (1\.0|2\.0|2\.5|3\.0|4\.0))$')
NO_URL_NEEDED = re.compile(r'^(Public domain|CC0( 1\.0)?)$')
PATH = re.compile(r'^[0-9a-f]/[0-9a-f]{2}/[^/?#\s]+\.(jpe?g|png)$', re.I)
FLICKR = re.compile(r'^fl-(\d+)$')

ns = {}
exec(open(f'{HERE}/picks_commons.py').read(), ns)
C = ns['C']
REC = json.load(open(os.path.join(HERE, '..', 'commons_photos.json')))


def js(s):
    return json.dumps(s, ensure_ascii=False)


src = open(LIB).read()
lm = re.search(r'export const SAMPLE_PHOTO_LIBRARY: Record<string, TypeSamplePhotos> = \{\n(.*?)\n\};\n', src, re.S)
lib = {}
for line in lm.group(1).split('\n'):
    t, body = re.match(r'  ("(?:[^"\\]|\\.)*"): (\{.*\}),$', line).groups()
    lib[json.loads(t)] = json.loads(re.sub(r'(?<=[{,] )(hero|about|gallery|items):', r'"\1":', body))

errors, photos, flickr, items = [], {}, {}, {}
for t, picks in C.items():
    if t not in lib:
        errors.append(f'unknown type {t!r}')
        continue
    e = lib[t]
    used = {e.get('hero'), e.get('about'), *e.get('gallery', []), *e.get('items', {}).values()}
    norm_items = {k.lower() for k in e.get('items', {})}
    for item, pid in picks.items():
        r = REC.get(pid)
        if not r:
            errors.append(f'{t} / {item}: no record for {pid}')
            continue
        if item.lower() in norm_items:
            errors.append(f'{t} / {item}: already has an Unsplash photo')
        if pid in used:
            errors.append(f'{t} / {item}: photo {pid} is already used in this type')
        used.add(pid)
        if not LICENCE.match(r['license']):
            errors.append(f'{pid}: licence {r["license"]!r} is not allowed')
        if not r['author'].strip():
            errors.append(f'{pid}: no author')
        if not NO_URL_NEEDED.match(r['license']) and not r['licenseUrl'].startswith('https://creativecommons.org/'):
            errors.append(f'{pid}: no licence address')
        fm = FLICKR.match(pid)
        if fm:
            if r.get('id') != fm[1] or not re.fullmatch(r'\d+', str(r.get('server'))) or not re.fullmatch(r'[0-9a-f]+', str(r.get('secret'))) or not str(r.get('owner', '')).strip():
                errors.append(f'{pid}: incomplete Flickr record')
            flickr[pid] = r
        elif not PATH.match(r.get('path', '')):
            errors.append(f'{pid}: unexpected file path {r.get("path")!r}')
        else:
            photos[pid] = r
        items.setdefault(t, {})[item] = pid

if errors:
    sys.exit('\n'.join(errors))

P = '\n'.join(
    f'  {js(k)}: {{ path: {js(r["path"])}, width: {int(r["width"])}, author: {js(r["author"])}, '
    f'license: {js(r["license"])}, licenseUrl: {js(r["licenseUrl"])} }},'
    for k, r in sorted(photos.items()))
F = '\n'.join(
    # Flickr's own names for the parts of the photo's public address.
    f'  {js(k)}: {{ ' + ''.join(f'{part}: {js(str(r[part]))}, ' for part in ('server', 'id', 'secret', 'owner')) +
    f'width: {min(1024, int(r["width"]))}, author: {js(r["author"])}, license: {js(r["license"])}, licenseUrl: {js(r["licenseUrl"])} }},'
    for k, r in sorted(flickr.items()))
I = '\n'.join(
    f'  {js(t)}: {{ ' + ', '.join(f'{js(a)}: {js(b)}' for a, b in sorted(v.items())) + ' },'
    for t, v in sorted(items.items()))
out = open(OUT).read()
out = re.sub(r'(export const COMMONS_PHOTOS: Record<string, CommonsPhoto> = \{\n)(.*?)(\};\n)', lambda m: m.group(1) + (P + '\n' if P else '') + m.group(3), out, count=1, flags=re.S)
out = re.sub(r'(export const FLICKR_PHOTOS: Record<string, FlickrPhoto> = \{\n)(.*?)(\};\n)', lambda m: m.group(1) + (F + '\n' if F else '') + m.group(3), out, count=1, flags=re.S)
out = re.sub(r'(export const COMMONS_ITEMS: Record<string, Record<string, string>> = \{\n)(.*?)(\};\n)', lambda m: m.group(1) + (I + '\n' if I else '') + m.group(3), out, count=1, flags=re.S)
open(OUT, 'w').write(out)
print(f'{sum(len(v) for v in items.values())} items, {len(photos)} Commons photos, {len(flickr)} Flickr photos')

#!/usr/bin/env python3
# SUPERSEDED (30 Dec 2026) by apply_batch.mjs, kept as a record. Do not run or edit; see ../README.md "How it is built".
"""Add one batch of gallery, About or top-photo replacements to picks_added.py and added_photos.json.

  apply_batch.py <rows.json>     (S = the working folder used by review.py)

rows.json: {"batch": 107, "rows": [["Type", slot, "search-slug", index, "photo id", "what it shows now", "what it showed"], ...]}
slot is 1-3 for a gallery place, "about", or "hero" for the top photo. Run add_items.py afterwards. A place that was replaced before keeps
one entry (first photo -> newest photo), and the library is set back to that first photo so add_items.py can swap it.
Stops without changing anything if a row does not match. Start from a clean checkout of the four files.
"""
import json, os, re, sys
S, HERE = os.environ['S'], os.path.dirname(os.path.abspath(__file__))
P, R = f'{HERE}/picks_added.py', f'{HERE}/../added_photos.json'
L = os.path.abspath(f'{HERE}/../../../frontend-next/lib/samplePhotoLibrary.ts')
job = json.load(open(sys.argv[1]))
picks, lib, rec = open(P).read(), open(L).read(), json.load(open(R))
ns = {}
exec(picks, ns)


def block(name):
    a = re.search(rf'^{name} = \{{\n', picks, re.M).end()
    return a, picks.index('\n}', a) + 1


for t, slot, slug, i, uid, now, was in job['rows']:
    r = json.load(open(f'{S}/cache/{slug}.json'))['results'][i]
    assert r['id'] == uid, f'{t}: {slug}:{i} is {r["id"]}, not {uid}'
    assert f'"{uid}"' not in lib, f'{uid} is already in the library'
    line = re.search(r'^  "%s": \{ hero.*$' % re.escape(t), lib, re.M)[0]
    rec[uid] = {'raw': r['urls']['raw'], 'name': r['user']['name'], 'username': r['user']['username'],
                'download_location': r['links']['download_location'], 'search': slug}
    name = {'hero': 'H', 'about': 'B'}.get(slot, 'G')
    a, b = block(name)
    body = picks[a:b]
    if name != 'G':
        old = re.search(slot + r': "([\w-]+)"', line)[1]
    else:
        old = re.findall(r'"([\w-]+)"', re.search(r'gallery: \[(.*?)\]', line)[1])[slot - 1]
    note = f'  # Was "{old}", {was}: now {now} (batch {job["batch"]}).\n'
    entry = re.search(r'^  "%s": .*$' % re.escape(t), body, re.M)
    if name != 'G':
        if entry:
            body = body[:entry.start()] + note + f'  "{t}": "id:{uid}",' + body[entry.end():]
        else:
            body = note + f'  "{t}": "id:{uid}",\n' + body
    else:
        have = dict(ns['G'].get(t, {}))
        first = next((k for k, v in have.items() if v == f'id:{old}'), old)
        have[first] = f'id:{uid}'
        ns['G'][t] = have
        new = f'  {json.dumps(t)}: {json.dumps(have)},'
        body = body[:entry.start()] + note + new + body[entry.end():] if entry else note + new + '\n' + body
        if first != old:
            back = line.replace(f'"{old}"', f'"{first}"', 1)
            lib = lib.replace(line, back)
    picks = picks[:a] + body + picks[b:]
    print(f'{t} {slot}: {old} -> {uid}')
exec(picks, {})
open(P, 'w').write(picks)
open(L, 'w').write(lib)
json.dump(rec, open(R, 'w'), indent=1, ensure_ascii=False)
open(R, 'a').write('\n')

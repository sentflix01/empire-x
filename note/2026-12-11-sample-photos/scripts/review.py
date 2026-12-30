#!/usr/bin/env python3
# SUPERSEDED (30 Dec 2026) by review.mjs, kept as a record. Do not run or edit; see ../README.md "How it is built".
"""Search, look at and compare sample photos. Set S to a working folder outside Git first.

  review.py search <sheet> "query 1" "query 2" ...   one Unsplash request per new query; contact sheet of unused photos
  review.py zoom <sheet> slug:idx ...                large views, with photographer, portfolio and bio
  review.py crop <sheet> slug:idx:x0,y0,x1,y1 ...    enlarged parts (fractions 0-1) to check text, plates and faces
  review.py types <sheet> "Type" ...                 the photos each template uses now (top, About, gallery)

Photos already in the library, and ids mentioned in README.md or picks_added.py, are hidden or marked USED.
Sheets go to $S/rev/<sheet>.jpg, search results to $S/cache/.
"""
import concurrent.futures as cf, io, json, os, re, subprocess, sys, urllib.parse
from PIL import Image, ImageDraw

S = os.environ['S']
HERE = os.path.dirname(os.path.abspath(__file__))
LIB = os.path.join(HERE, '..', '..', '..', 'frontend-next', 'lib', 'samplePhotoLibrary.ts')
UA = 'SamplePhotoCuration/1.0'
for d in ('cache', 'thumbs', 'rev'):
    os.makedirs(f'{S}/{d}', exist_ok=True)
lib = open(LIB).read()
known = lib + open(f'{HERE}/../README.md').read() + open(f'{HERE}/picks_added.py').read()


def slug(q):
    return re.sub(r'[^a-z0-9]+', '-', q.lower()).strip('-')


def picture(url, name):
    f = f'{S}/thumbs/{name}.jpg'
    if not os.path.exists(f) or os.path.getsize(f) < 500:
        subprocess.run(['curl', '-sS', '-L', '-A', UA, '-o', f, url], check=True)
    return Image.open(f).convert('RGB')


def sheet(name, cells, w, h, cols):
    rows = max(1, -(-len(cells) // cols))
    im = Image.new('RGB', (cols * (w + 6), rows * (h + 20)))
    d = ImageDraw.Draw(im)
    for i, (label, p) in enumerate(cells):
        x, y = (i % cols) * (w + 6), (i // cols) * (h + 20)
        p.thumbnail((w, h))
        d.text((x + 2, y + 2), label, fill='yellow')
        im.paste(p, (x, y + 16))
    im.save(f'{S}/rev/{name}.jpg', quality=85)
    print(f'{S}/rev/{name}.jpg')


def results(s):
    return json.load(open(f'{S}/cache/{s}.json'))['results']


def search(name, queries, per=9):
    cells = []
    for q in queries:
        s = slug(q)
        p = f'{S}/cache/{s}.json'
        if not os.path.exists(p):
            url = 'https://api.unsplash.com/search/photos?' + urllib.parse.urlencode(
                {'query': q, 'per_page': 30, 'content_filter': 'high', 'orientation': 'landscape'})
            r = subprocess.run(['curl', '-sS', '-i', '-A', UA, '-H', 'Accept-Version: v1', url], capture_output=True).stdout
            body = r[r.rfind(b'\r\n\r\n') + 4:]
            rem = re.findall(rb'(?i)x-ratelimit-remaining:\s*(\d+)', r)
            if rem:
                open(f'{S}/cache/_remaining', 'w').write(rem[-1].decode())
            try:
                assert 'results' in json.loads(body)
            except Exception:
                sys.exit(f'{q}: search failed: {body[:200]!r}')
            open(p, 'wb').write(body)
        free = [(i, r) for i, r in enumerate(results(s)) if r['id'] not in known][:per]
        cells += [(f'{s}:{i}', r) for i, r in free]
        cells += [('', None)] * (per - len(free))
    with cf.ThreadPoolExecutor(8) as ex:
        ims = list(ex.map(lambda c: picture(c[1]['urls']['small'], c[1]['id'] + '_s') if c[1] else Image.new('RGB', (4, 4)), cells))
    sheet(name, [(c[0], i) for c, i in zip(cells, ims)], 210, 145, per)
    print('requests left this hour:', open(f'{S}/cache/_remaining').read())


def big(ref):
    s, i = ref.split(':')[:2]
    r = results(s)[int(i)]
    return r, picture(r['urls']['raw'] + '&w=2400&q=85&fm=jpg', r['id'] + '_b')


def zoom(name, refs):
    with cf.ThreadPoolExecutor(6) as ex:
        got = list(ex.map(big, refs))
    for ref, (r, _) in zip(refs, got):
        u = r['user']
        print(ref, r['id'], 'USED' if r['id'] in known else 'free', '|', u['name'], '|', u.get('portfolio_url'), '|', (u.get('bio') or '').replace('\n', ' ')[:140])
    sheet(name, [(f"{ref} {r['id']}", im.copy()) for ref, (r, im) in zip(refs, got)], 640, 460, 3)


def crop(name, refs):
    cells = []
    for ref in refs:
        s, i, box = ref.split(':')
        im = big(f'{s}:{i}')[1]
        x0, y0, x1, y1 = map(float, box.split(','))
        c = im.crop((int(x0 * im.width), int(y0 * im.height), int(x1 * im.width), int(y1 * im.height)))
        k = min(620 / c.width, 430 / c.height)
        cells.append((ref, c.resize((int(c.width * k), int(c.height * k)))))
    sheet(name, cells, 620, 430, 3)


def types(name, names):
    paths = dict(re.findall(r'^\s*"([\w-]+)": "([^"|]+)\|', lib, re.M))
    cells = []
    for t in names:
        line = re.search(r'^  "%s": \{ hero.*' % re.escape(t), lib, re.M)[0]
        ids = [re.search(k + r': "([\w-]+)"', line)[1] for k in ('hero', 'about')] + re.findall(r'"([\w-]+)"', re.search(r'gallery: \[(.*?)\]', line)[1])[:3]
        cells += [(f'{t[:18]} {k}', u) for k, u in zip(('top', 'About', 'g1', 'g2', 'g3'), ids)]
    with cf.ThreadPoolExecutor(8) as ex:
        ims = list(ex.map(lambda c: picture(f'https://images.unsplash.com/{paths[c[1]]}?w=400&q=70&fm=jpg', c[1] + '_t'), cells))
    sheet(name, [(c[0], i) for c, i in zip(cells, ims)], 230, 155, 5)


if __name__ == '__main__':
    {'search': search, 'zoom': zoom, 'crop': crop, 'types': types}[sys.argv[1]](sys.argv[2], sys.argv[3:])

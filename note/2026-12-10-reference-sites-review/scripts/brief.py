#!/usr/bin/env python3
"""Side-by-side brief per business type: what each reference site showed a
visitor (capture.mjs output) and what our template gives a no-code owner
(ourside.json, dumped from frontend-next/lib starter content).
  python3 brief.py <captureDir> <ourside.json> <outDir>
Writes one Markdown file per category and summary.json."""
import json, sys, os, glob, re, collections

cap_dir, our_path, out_dir = sys.argv[1:4]
os.makedirs(out_dir, exist_ok=True)
our = json.load(open(our_path))
ours = {t['type']: t for t in our['types']}
caps = collections.defaultdict(list)
for f in sorted(glob.glob(os.path.join(cap_dir, '[0-9][0-9][0-9].json'))):
    d = json.load(open(f))
    caps[d['type']].append(d)

BLOCK = re.compile(r'access denied|has been denied|been blocked|just a moment|attention required|verify you are (a )?human|are you a robot|captcha|request unsuccessful|pardon our interruption|forbidden', re.I)
def state(d):
    if d.get('error'): return 'not reached: ' + d['error'][:80]
    x = d.get('desktop') or {}
    if not d.get('blocked') and x.get('textLen', 9999) < 1500 and BLOCK.search(x.get('title', '') + ' ' + x.get('text', '')): d['blocked'] = True
    if d.get('blocked'): return f"blocked by the site ({d.get('status')})"
    return f"opened ({d.get('status')})"

def feats(d):
    f = dict((d.get('desktop') or {}).get('features') or {})
    for p in d.get('inner') or []:
        for k, v in (p.get('features') or {}).items(): f.setdefault(k, v)
    return f

def section_items(fd):
    keys = [k for k, v in fd.items() if isinstance(v, list) and v and isinstance(v[0], dict)]
    out = {}
    for k in keys:
        out[k] = [x.get('name') or x.get('title') or x.get('question') or x.get('zone') or '' for x in fd[k]][:6]
    return out

summary = []
by_cat = collections.defaultdict(list)
for t in our['types']:
    by_cat[t['category']].append(t)
for cat, types in by_cat.items():
    lines = [f'# {cat}: reference sites vs our template\n']
    for t in types:
        name = t['type']
        lines.append(f"## {t['n']}. {name} ({t['subcategory']})\n")
        row = {'n': t['n'], 'category': cat, 'type': name, 'sites': []}
        for d in caps.get(name, []):
            f = feats(d)
            row['sites'].append({'id': d['id'], 'name': d['name'], 'state': state(d), 'features': sorted(f)})
            lines.append(f"**{d['name']}** <{d['url']}> — {state(d)}{' ⚠' if d.get('lessSure') else ''}")
            if d.get('desktop') and not d.get('blocked') and not d.get('error'):
                x = d['desktop']
                lines.append(f"- title: {x['title'][:100]}")
                lines.append(f"- menu: {' · '.join(x['nav'][:30])}")
                lines.append(f"- headings: {' · '.join(x['headings'][:20])}")
                lines.append(f"- buttons: {' · '.join(x['buttons'][:25])}")
                if x['fields']: lines.append(f"- fields: {' · '.join(x['fields'][:15])}")
                lines.append(f"- features: {', '.join(f'{k}={v!r}' for k, v in sorted(f.items()))}")
                for p in d.get('inner') or []:
                    if p.get('error'): lines.append(f"- inner {p['kind']} ({p['link']}): error"); continue
                    lines.append(f"- inner {p['kind']} «{p['link']}» {p['url'][:90]}: h: {' · '.join(p['headings'][:10])} | b: {' · '.join(p['buttons'][:12])}" + (f" | fields: {' · '.join(p['fields'][:10])}" if p['fields'] else ''))
                m = d.get('mobile') or {}
                if m and not m.get('error'):
                    lines.append(f"- phone: sideways={m.get('sideways')} sticky={m.get('stickyActions')}")
            lines.append('')
        fr, pr = t.get('free') or {}, t.get('premium') or {}
        fd = (pr or fr).get('formData', {})
        lines.append(f"**Our template** — free: {', '.join(fr.get('activeSections', []))} · premium: {', '.join(pr.get('activeSections', []))}")
        lines.append(f"- hero: {fd.get('subtitle','')!r} cta={fd.get('cta','')!r}{' call' if fd.get('heroCall') or fd.get('call') else ''}")
        for k, v in section_items(fd).items():
            lines.append(f"- {k}: {' · '.join(map(str, v))}")
        lines.append('')
        row['ours'] = {'free': fr.get('activeSections', []), 'premium': pr.get('activeSections', [])}
        summary.append(row)
    slug = re.sub(r'[^a-z]+', '-', cat.lower()).strip('-')
    open(os.path.join(out_dir, f'{slug}.md'), 'w', errors='replace').write('\n'.join(lines))
json.dump(summary, open(os.path.join(out_dir, 'summary.json'), 'w'), indent=1)
st = collections.Counter(s['state'].split(':')[0].split(' (')[0] for r in summary for s in r['sites'])
print(dict(st), 'types', len(summary))

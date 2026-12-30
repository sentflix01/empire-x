#!/usr/bin/env python3
# SUPERSEDED (30 Dec 2026) by us.mjs, kept as a record. Do not run or edit; see ../README.md "How it is built".
"""Cached Unsplash search + contact sheet.  usage: us.py "<query>" [orientation] [page]
Prints remaining rate limit; writes cache/<slug>.json and sheets/<slug>.jpg"""
import sys, json, os, re, subprocess, urllib.parse, concurrent.futures as cf
from PIL import Image, ImageDraw, ImageFont
import os
S=os.environ['S']  # working folder: cache/, thumbs/, sheets/ (not in Git)
def slug(q): return re.sub(r'[^a-z0-9]+','-',q.lower()).strip('-')
def api(url):
    hf=f'{S}/cache/_h.txt'; bf=f'{S}/cache/_b.json'
    code=subprocess.run(['curl','-s','-D',hf,'-o',bf,'-w','%{http_code}','-H','Accept-Version: v1',url],capture_output=True,text=True).stdout
    head=open(hf).read(); rem=re.findall(r'(?i)x-ratelimit-remaining:\s*(\d+)',head)
    return code,(rem[-1] if rem else '?'),open(bf).read()
def search(q,orient=None,page=1):
    key=slug(q)+(f'--{orient}' if orient else '')+(f'--p{page}' if page>1 else '')
    p=f'{S}/cache/{key}.json'
    if not os.path.exists(p):
        params={'query':q,'per_page':30,'content_filter':'high','page':page}
        if orient: params['orientation']=orient
        code,rem,body=api('https://api.unsplash.com/search/photos?'+urllib.parse.urlencode(params))
        print('API',code,'remaining',rem, file=sys.stderr)
        if code!='200': sys.exit('error '+body[:200])
        open(p,'w').write(body)
        open(f'{S}/cache/_remaining','w').write(rem)
    data=json.load(open(p))
    res=data['results']
    def get(r):
        f=f"{S}/thumbs/{r['id']}.jpg"
        if not os.path.exists(f):
            subprocess.run(['curl','-s','-o',f,r['urls']['thumb']])
        return f
    with cf.ThreadPoolExecutor(10) as ex: files=list(ex.map(get,res))
    W,H,cols=220,165,6
    rows=(len(res)+cols-1)//cols or 1
    sheet=Image.new('RGB',(cols*W,rows*(H+14)),'white'); d=ImageDraw.Draw(sheet)
    for i,(r,f) in enumerate(zip(res,files)):
        try: im=Image.open(f).convert('RGB'); im.thumbnail((W-4,H-4))
        except Exception: continue
        x,y=(i%cols)*W,(i//cols)*(H+14)
        sheet.paste(im,(x+2,y+2)); d.rectangle([x+2,y+2,x+26,y+18],fill='black'); d.text((x+5,y+4),str(i),fill='yellow')
        d.text((x+2,y+H),(r.get('alt_description') or '')[:36],fill='black')
    out=f'{S}/sheets/{key}.jpg'; sheet.save(out,quality=70)
    print(out)
if __name__=='__main__':
    search(sys.argv[1], sys.argv[2] if len(sys.argv)>2 and sys.argv[2] else None, int(sys.argv[3]) if len(sys.argv)>3 else 1)

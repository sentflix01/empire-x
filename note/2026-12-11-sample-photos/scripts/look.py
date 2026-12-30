# SUPERSEDED (30 Dec 2026) by look.mjs, kept as a record. Do not run or edit; see ../README.md "How it is built".
import sys,json,subprocess,os
from PIL import Image, ImageDraw
import os
S=os.environ['S']  # working folder: cache/, thumbs/, sheets/ (not in Git)
refs=sys.argv[2:]; out=sys.argv[1]; ims=[]
for r in refs:
    slug,i=r.split('#'); res=json.load(open(f'{S}/cache/{slug}.json'))['results'][int(i)]
    f=f"{S}/thumbs/{res['id']}_s.jpg"
    if not os.path.exists(f): subprocess.run(['curl','-s','-o',f,res['urls']['small']])
    im=Image.open(f).convert('RGB'); im.thumbnail((400,400)); ims.append((r,im))
cols=3; W,H=410,420; rows=(len(ims)+cols-1)//cols
sh=Image.new('RGB',(cols*W,rows*H),'white'); d=ImageDraw.Draw(sh)
for k,(r,im) in enumerate(ims):
    x,y=(k%cols)*W,(k//cols)*H; sh.paste(im,(x,y+14)); d.text((x+2,y+1),r,fill='black')
sh.save(out,quality=75); print(out)

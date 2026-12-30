#!/usr/bin/env python3
# SUPERSEDED (30 Dec 2026) by rebuild_pings.mjs, kept as a record. Do not run or edit; see ../README.md "How it is built".
"""Rebuild the ping queue ($S/pings.json) from frontend-next/lib/samplePhotoLibrary.ts alone.
Each entry is the photo's download_location: photos/<id>/download?ixid=<full ixid>.
Use when the scratchpad is lost; with no pinged.txt every photo is pinged again (harmless)."""
import json,os,re,sys
S=os.environ['S']
src=open(sys.argv[1] if len(sys.argv)>1 else 'frontend-next/lib/samplePhotoLibrary.ts').read()
prefix=re.search(r'const IXID_PREFIX = "([^"]*)"',src).group(1)
pings={pid:f'https://api.unsplash.com/photos/{pid}/download?ixid={prefix}{ix}'
       for pid,ix in re.findall(r'^\s*"([\w-]+)": "[^"|]+\|([^"]+)",$',src,re.M)}
os.makedirs(S,exist_ok=True)
json.dump(pings,open(f'{S}/pings.json','w'),indent=0)
print(len(pings),'photos queued')

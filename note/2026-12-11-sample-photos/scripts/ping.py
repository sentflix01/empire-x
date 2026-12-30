#!/usr/bin/env python3
# SUPERSEDED (30 Dec 2026) by ping.mjs, kept as a record. Do not run or edit; see ../README.md "How it is built".
"""Call each chosen photo's download_location once (Unsplash guidelines), keeping RESERVE requests
of the hourly limit free for searches. State: pinged.txt (ids done). Runs until done or MAXSEC."""
import json,subprocess,time,os,re,sys
import os
S=os.environ['S']; RESERVE=int(sys.argv[1]) if len(sys.argv)>1 else 12; MAXSEC=6900
start=time.time()
def done(): return set(open(f'{S}/pinged.txt').read().split()) if os.path.exists(f'{S}/pinged.txt') else set()
while time.time()-start<MAXSEC:
    pings=json.load(open(f'{S}/pings.json')); todo=[k for k in pings if k not in done()]
    if not todo: print('all pinged',flush=True); break
    rem=open(f'{S}/cache/_remaining').read().strip() if os.path.exists(f'{S}/cache/_remaining') else '50'
    if rem.isdigit() and int(rem)<=RESERVE:
        time.sleep(240); 
        # probe cheaply: nothing to probe without spending; assume window refreshes, reset marker after 20 min
        if os.path.getmtime(f'{S}/cache/_remaining')<time.time()-1200: open(f'{S}/cache/_remaining','w').write('50')
        continue
    k=todo[0]
    code=subprocess.run(['curl','-s','-D',f'{S}/cache/_ph.txt','-o','/dev/null','-w','%{http_code}','-H','Accept-Version: v1',pings[k]],capture_output=True,text=True).stdout
    h=open(f'{S}/cache/_ph.txt').read(); r=re.findall(r'(?i)x-ratelimit-remaining:\s*(\d+)',h)
    if r: open(f'{S}/cache/_remaining','w').write(r[-1])
    if code=='200':
        open(f'{S}/pinged.txt','a').write(k+'\n'); print('ok',k,'remaining',r[-1] if r else '?',flush=True)
    elif code=='403' or code=='429':
        open(f'{S}/cache/_remaining','w').write('0'); print('limited',flush=True)
    else:
        print('fail',k,code,flush=True); time.sleep(5)
    time.sleep(2)

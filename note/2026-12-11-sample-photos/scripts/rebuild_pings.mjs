#!/usr/bin/env node
// Rebuild the ping queue ($S/pings.json) from frontend-next/lib/samplePhotoLibrary.ts alone.
// Each entry is the photo's download_location: photos/<id>/download?ixid=<full ixid>.
// Use when the working folder is lost; with no pinged.txt every photo is pinged again (harmless).
//   usage: rebuild_pings.mjs [library file]
import fs from 'node:fs';
import { LIB, read, workFolder } from './common.mjs';

const S = workFolder();
const src = read(process.argv[2] ?? LIB);
const prefix = /const IXID_PREFIX = "([^"]*)"/.exec(src)[1];
const pings = Object.fromEntries([...src.matchAll(/^\s*"([\w-]+)": "[^"|]+\|([^"]+)",$/gm)]
  .map(([, id, ixid]) => [id, `https://api.unsplash.com/photos/${id}/download?ixid=${prefix}${ixid}`]));
fs.mkdirSync(S, { recursive: true });
fs.writeFileSync(`${S}/pings.json`, JSON.stringify(pings, null, 1));
console.log(Object.keys(pings).length, 'photos queued');

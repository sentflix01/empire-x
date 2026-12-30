#!/usr/bin/env node
// Call each chosen photo's download_location once (Unsplash guidelines), keeping RESERVE requests of the
// hourly limit free for searches. State: $S/pinged.txt (ids done). Runs until done or MAXSEC.
//   usage: ping.mjs [RESERVE]   (12 when left out)
import fs from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { curl, fail, read, readJson, remaining, workFolder } from './common.mjs';

const S = workFolder();
const RESERVE = Number(process.argv[2] ?? 12);
if (!Number.isInteger(RESERVE) || RESERVE < 0) fail(`not a number of requests: ${process.argv[2]}`);
const MAXSEC = 6900;
const MARK = `${S}/cache/_remaining`;
const start = Date.now();
fs.mkdirSync(`${S}/cache`, { recursive: true });
const done = () => new Set(fs.existsSync(`${S}/pinged.txt`) ? read(`${S}/pinged.txt`).split(/\s+/) : []);

while (Date.now() - start < MAXSEC * 1000) {
  const pings = readJson(`${S}/pings.json`);
  const finished = done();
  const id = Object.keys(pings).find((k) => !finished.has(k));
  if (!id) {
    console.log('all pinged');
    break;
  }
  const left = fs.existsSync(MARK) ? read(MARK).trim() : '50';
  if (/^\d+$/.test(left) && Number(left) <= RESERVE) {
    await sleep(240_000);
    // Nothing to probe without spending a request: assume the hourly window refreshed after 20 minutes.
    if (fs.statSync(MARK, { throwIfNoEntry: false })?.mtimeMs < Date.now() - 1_200_000) fs.writeFileSync(MARK, '50');
    continue;
  }
  const headers = `${S}/cache/_ph.txt`;
  fs.writeFileSync(headers, '');
  // When curl itself fails, it still prints the code (000), which is reported as a failure below.
  const code = String(await curl('-s', '-D', headers, '-o', '/dev/null', '-w', '%{http_code}', '-H', 'Accept-Version: v1', pings[id])
    .catch((e) => e.stdout ?? ''));
  const now = remaining(read(headers));
  if (now) fs.writeFileSync(MARK, now);
  if (code === '200') {
    fs.appendFileSync(`${S}/pinged.txt`, `${id}\n`);
    console.log('ok', id, 'remaining', now ?? '?');
  } else if (code === '403' || code === '429') {
    fs.writeFileSync(MARK, '0');
    console.log('limited');
  } else {
    console.log('fail', id, code);
    await sleep(5000);
  }
  await sleep(2000);
}

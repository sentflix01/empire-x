// Checks every URL in sites.csv. Needs Node 18+.
// Run from the repo root: node note/template-reference-sites/check-links.mjs
// Prints only links that look broken. 401/403/405/429 count as up: the site
// answered but blocks scripts, so open those in a browser if unsure.
import { readFileSync } from 'node:fs';

function parseCsv(text) {
  const rows = []; let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

const [header, ...rows] = parseCsv(readFileSync(new URL('sites.csv', import.meta.url), 'utf8'));
const col = (name) => header.indexOf(name);
const links = rows.map((r) => ({ type: r[col('business_type')], url: r[col('url')], unsure: r[col('less_sure')] === 'yes' }));
if (process.argv.includes('--dry-run')) { console.log(`${links.length} links parsed`, links[0], links.at(-1)); process.exit(0); }

const upButBlocking = new Set([401, 403, 405, 429]);
let broken = 0;
async function check({ type, url, unsure }) {
  try {
    const res = await fetch(url, {
      redirect: 'follow', signal: AbortSignal.timeout(20000),
      headers: { 'user-agent': 'Mozilla/5.0 (link check)', accept: 'text/html' },
    });
    if (!res.ok && !upButBlocking.has(res.status)) { broken++; console.log(`${res.status}\t${type}\t${url}${unsure ? '\t⚠' : ''}`); }
  } catch (e) {
    broken++; console.log(`ERR\t${type}\t${url}\t${e.cause?.code ?? e.name}${unsure ? '\t⚠' : ''}`);
  }
}
for (let i = 0; i < links.length; i += 20) await Promise.all(links.slice(i, i + 20).map(check));
console.log(`\n${links.length} checked, ${broken} look broken.`);

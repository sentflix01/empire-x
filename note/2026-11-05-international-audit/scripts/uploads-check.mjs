/**
 * Upload checks (QA 2026-11-24) — LOCAL ONLY. Signs in as the seeded E2E
 * account and sends disguised and oversized files to POST /api/upload, then
 * reads back how any accepted file is served.
 *
 *   source ~/.nodbusiness-local/env.sh
 *   node note/2026-11-05-international-audit/scripts/uploads-check.mjs
 */
const API = process.env.E2E_BACKEND_URL ?? 'http://localhost:3001';
if (!/@(127\.0\.0\.1|localhost)[:/]/.test(process.env.DATABASE_URL ?? '')) throw new Error('Local database only');

const login = await fetch(`${API}/api/auth/login`, {
  method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3002' },
  body: JSON.stringify({ email: process.env.E2E_TEST_EMAIL, password: process.env.E2E_TEST_PASSWORD }),
});
const token = (await login.json()).access_token;

const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082', 'hex');
const GIF_HTML = Buffer.concat([Buffer.from('GIF89a'), Buffer.from('\x01\x00\x01\x00\x00\x00\x00;<html><script>alert(document.domain)</script></html>')]);
const cases = [
  { name: 'real PNG', file: PNG, type: 'image/png', filename: 'ok.png', expectOk: true },
  { name: 'HTML disguised as JPEG', file: Buffer.from('<html><script>alert(1)</script></html>'), type: 'image/jpeg', filename: 'x.jpg', expectOk: false },
  { name: 'SVG with script', file: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), type: 'image/svg+xml', filename: 'x.svg', expectOk: false },
  { name: 'HTML file', file: Buffer.from('<html><body>hi</body></html>'), type: 'text/html', filename: 'x.html', expectOk: false },
  { name: 'GIF/HTML polyglot', file: GIF_HTML, type: 'image/gif', filename: 'poly.gif', expectOk: 'served-safely' },
  { name: 'PNG named .html', file: PNG, type: 'image/png', filename: 'x.html', expectOk: 'stored-as-png' },
  { name: 'executable as PDF', file: Buffer.from('MZ\x90\x00'), type: 'application/pdf', filename: 'x.pdf', expectOk: false },
  { name: 'oversized (11 MB PNG)', file: Buffer.concat([PNG, Buffer.alloc(11 * 1024 * 1024)]), type: 'image/png', filename: 'big.png', expectOk: false },
];

const results = [];
for (const c of cases) {
  const form = new FormData();
  form.append('file', new Blob([c.file], { type: c.type }), c.filename);
  const res = await fetch(`${API}/api/upload`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, Origin: 'http://localhost:3002' }, body: form });
  const body = await res.json().catch(() => ({}));
  const row = { case: c.name, status: res.status };
  if (res.ok && body.url) {
    const served = await fetch(body.url.startsWith('http') ? body.url : `${API}${body.url}`);
    row.servedAs = served.headers.get('content-type');
    row.nosniff = served.headers.get('x-content-type-options');
    row.storedName = body.url.split('/').pop();
  } else row.error = body.error;
  row.pass = c.expectOk === true ? res.ok
    : c.expectOk === false ? !res.ok
    : c.expectOk === 'stored-as-png' ? (!res.ok || (/^image\/png/.test(row.servedAs ?? '') && /\.png$/.test(row.storedName ?? '')))
    : (!res.ok || (/^image\/gif/.test(row.servedAs ?? '') && row.nosniff === 'nosniff'));
  results.push(row);
}
const noAuth = await fetch(`${API}/api/upload`, { method: 'POST', body: new FormData() });
results.push({ case: 'no sign-in', status: noAuth.status, pass: noAuth.status === 401 });
console.log(JSON.stringify({ ran_at: new Date().toISOString(), api: API, results }, null, 1));

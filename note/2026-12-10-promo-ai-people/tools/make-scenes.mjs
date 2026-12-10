/**
 * Free "people" shots: animated, illustrated characters (Selam, café owner;
 * Abel, office worker) in Ethiopian settings, each holding a phone whose
 * screen is solid #00FF00. compose.mjs keys the green and plays the real app
 * recording inside. Drawn in SVG, animated frame by frame with Playwright,
 * encoded with the system ffmpeg: no paid service, no GPU.
 *
 * Writes ../people/<shot id>.mp4 for every shot in ../shots.json and sets the
 * shot's "screenBox" so compose.mjs puts the app exactly on the phone.
 * Usage (from frontend-next/): node ../note/2026-12-10-promo-ai-people/tools/make-scenes.mjs [shot1,shot3]
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { spawn } from 'node:child_process';

const kit = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const root = path.resolve(kit, '../..');
const { chromium } = createRequire(path.join(root, 'frontend-next/package.json'))('playwright');
const cfgPath = path.join(kit, 'shots.json');
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
const ONLY = process.argv[2] ? process.argv[2].split(',') : null;
const W = 1080, H = 1920, FPS = 30;
// The phone screen in every scene (same proportions as the 390×844 recordings).
const SCREEN = { x: 470, y: 470, width: 540, height: 1170 };
fs.mkdirSync(path.join(kit, 'people'), { recursive: true });

// Who, where and what moves in each shot.
const SCENES = {
  shot1: { who: 'selam', place: 'cafe', mood: 'smile', props: ['cups'] },
  shot2: { who: 'selam', place: 'cafe', mood: 'focus', props: ['macchiatos'] },
  shot3: { who: 'abel', place: 'minibus', mood: 'curious', props: [] },
  shot4: { who: 'abel', place: 'minibus', mood: 'smile', props: ['tap'] },
  shot5: { who: 'abel', place: 'office', mood: 'smile', props: ['laptop', 'tap'] },
  shot6: { who: 'selam', place: 'cafe', mood: 'happy', props: ['buzz', 'cups'] },
};

const html = `<!doctype html><html><head><style>
  html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:#000}
  svg{display:block}
</style></head><body>
<svg id="s" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="cafeWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6d7a7"/><stop offset="1" stop-color="#e9b77a"/></linearGradient>
    <linearGradient id="officeWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dbeafe"/><stop offset="1" stop-color="#bfdbfe"/></linearGradient>
    <linearGradient id="busWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0f2fe"/><stop offset="1" stop-color="#93c5fd"/></linearGradient>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7dd3fc"/><stop offset="1" stop-color="#e0f2fe"/></linearGradient>
    <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a16207"/><stop offset="1" stop-color="#713f12"/></linearGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fde68a" stop-opacity=".9"/><stop offset="1" stop-color="#fde68a" stop-opacity="0"/></radialGradient>
    <clipPath id="busWin"><rect x="40" y="120" width="1000" height="560" rx="60"/></clipPath>
  </defs>
  <g id="bg"></g>
  <g id="person"></g>
  <g id="phone"></g>
  <g id="hand"></g>
  <g id="fx"></g>
</svg>
<script>
const SCREEN = ${JSON.stringify(SCREEN)};
const SK = { selam: '#7b4a2a', abel: '#6a3d22' };
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k);

function background(place, t) {
  if (place === 'cafe') {
    const steam = [0, 1, 2].map((i) => {
      const k = ((t * 0.35 + i / 3) % 1);
      return '<path d="M ' + (150 + i * 46) + ' ' + (330 - k * 140) + ' q 18 -30 0 -60 q -18 -30 0 -60" stroke="rgba(255,255,255,' + (0.6 * (1 - k)).toFixed(2) + ')" stroke-width="10" fill="none" stroke-linecap="round"/>';
    }).join('');
    return '<rect width="1080" height="1920" fill="url(#cafeWall)"/>' +
      // shelves with cups and a jebena
      '<rect x="0" y="230" width="1080" height="18" fill="#92400e"/><rect x="0" y="440" width="1080" height="18" fill="#92400e"/>' +
      [80, 200, 320, 700, 820, 940].map((x, i) => '<rect x="' + x + '" y="' + (i < 3 ? 180 : 390) + '" width="70" height="50" rx="10" fill="' + ['#fef3c7', '#fff', '#fde68a'][i % 3] + '" stroke="#b45309" stroke-width="4"/>').join('') +
      // jebena (coffee pot)
      '<g transform="translate(560 300)"><ellipse cx="0" cy="60" rx="58" ry="70" fill="#1f2937"/><rect x="-14" y="-40" width="28" height="60" fill="#1f2937"/><path d="M 40 30 q 60 -10 70 -70" stroke="#1f2937" stroke-width="16" fill="none" stroke-linecap="round"/><path d="M -50 40 q -40 10 -30 50" stroke="#1f2937" stroke-width="12" fill="none"/></g>' +
      // window glow and sign
      '<circle cx="900" cy="150" r="160" fill="url(#glow)"/>' +
      '<g transform="translate(720 40)"><rect width="300" height="110" rx="22" fill="#7c2d12"/><text x="150" y="72" text-anchor="middle" font-family="Georgia,serif" font-size="46" fill="#fde68a" font-weight="700">Selam Café</text></g>' +
      // espresso machine with steam
      '<g transform="translate(60 330)"><rect width="260" height="200" rx="26" fill="#9ca3af"/><rect x="20" y="20" width="220" height="70" rx="14" fill="#4b5563"/><circle cx="70" cy="55" r="16" fill="#f59e0b"/><circle cx="130" cy="55" r="16" fill="#10b981"/></g>' + steam +
      // counter
      '<rect x="0" y="1560" width="1080" height="360" fill="url(#wood)"/><rect x="0" y="1540" width="1080" height="34" rx="8" fill="#b45309"/>';
  }
  if (place === 'office') {
    return '<rect width="1080" height="1920" fill="url(#officeWall)"/>' +
      '<rect x="620" y="80" width="400" height="300" rx="24" fill="#e0f2fe" stroke="#93c5fd" stroke-width="10"/><path d="M 820 80 v 300 M 620 230 h 400" stroke="#93c5fd" stroke-width="8"/>' +
      '<g transform="translate(70 130)"><rect width="200" height="260" rx="16" fill="#fff" stroke="#cbd5e1" stroke-width="6"/><rect x="30" y="40" width="140" height="14" rx="7" fill="#93c5fd"/><rect x="30" y="80" width="110" height="14" rx="7" fill="#cbd5e1"/><rect x="30" y="120" width="130" height="14" rx="7" fill="#cbd5e1"/></g>' +
      '<g transform="translate(360 210)"><path d="M 30 140 q 0 -120 40 -140 q 40 20 40 140 z" fill="#16a34a"/><rect x="20" y="140" width="100" height="90" rx="14" fill="#ea580c"/></g>' +
      '<rect x="0" y="1580" width="1080" height="340" fill="#e2e8f0"/><rect x="0" y="1560" width="1080" height="30" fill="#94a3b8"/>';
  }
  // minibus: blue-and-white interior, the city sliding past the window
  const off = -(t * 140) % 600;
  let city = '';
  for (let i = -1; i < 4; i++) {
    const x = off + i * 600;
    city += '<rect x="' + (x + 40) + '" y="330" width="160" height="350" fill="#cbd5e1"/><rect x="' + (x + 230) + '" y="250" width="120" height="430" fill="#94a3b8"/><rect x="' + (x + 380) + '" y="380" width="190" height="300" fill="#e2e8f0"/>' +
      '<circle cx="' + (x + 520) + '" cy="560" r="70" fill="#4ade80"/><rect x="' + (x + 512) + '" y="600" width="16" height="80" fill="#854d0e"/>';
  }
  return '<rect width="1080" height="1920" fill="url(#busWall)"/>' +
    '<g clip-path="url(#busWin)"><rect x="40" y="120" width="1000" height="560" fill="url(#sky)"/>' + city + '<rect x="40" y="620" width="1000" height="60" fill="#64748b"/></g>' +
    '<rect x="40" y="120" width="1000" height="560" rx="60" fill="none" stroke="#1e40af" stroke-width="22"/>' +
    '<rect x="0" y="700" width="1080" height="70" fill="#1d4ed8"/><rect x="0" y="770" width="1080" height="30" fill="#fff"/>' +
    '<rect x="0" y="1500" width="1080" height="420" fill="#1e3a8a"/>';
}

function person(who, mood, t) {
  const skin = SK[who];
  const breathe = Math.sin(t * 2.2) * 6;
  const tilt = Math.sin(t * 0.9) * 3 + (mood === 'curious' ? 5 : 0);
  // blink for 0.12 s every ~3 s
  const blink = (t % 3.1) < 0.12 ? 0.15 : 1;
  const hx = 235, hy = 600 + breathe * 0.5;
  const shirt = who === 'selam' ? '#f97316' : '#2563eb';
  const apron = who === 'selam';
  let hair, extra = '';
  if (who === 'selam') {
    // afro with a patterned headband (tilf)
    hair = '<circle cx="' + hx + '" cy="' + (hy - 40) + '" r="165" fill="#1c1917"/>' +
      '<path d="M ' + (hx - 150) + ' ' + (hy - 70) + ' q 150 -60 300 0" stroke="#16a34a" stroke-width="30" fill="none"/>' +
      '<path d="M ' + (hx - 150) + ' ' + (hy - 70) + ' q 150 -60 300 0" stroke="#facc15" stroke-width="10" fill="none" stroke-dasharray="20 18"/>';
    extra = '<circle cx="' + (hx - 112) + '" cy="' + (hy + 30) + '" r="10" fill="#facc15"/><circle cx="' + (hx + 112) + '" cy="' + (hy + 30) + '" r="10" fill="#facc15"/>';
  } else {
    hair = '<path d="M ' + (hx - 118) + ' ' + (hy - 20) + ' q -6 -140 118 -150 q 124 10 118 150 q -40 -60 -118 -62 q -78 2 -118 62 z" fill="#1c1917"/>';
    extra = '<path d="M ' + (hx - 95) + ' ' + (hy + 40) + ' q 95 110 190 0 q -10 70 -95 80 q -85 -10 -95 -80 z" fill="#1c1917" opacity=".9"/>';
  }
  const mouth = mood === 'focus'
    ? '<path d="M ' + (hx - 26) + ' ' + (hy + 62) + ' q 26 8 52 0" stroke="#3b1d0e" stroke-width="8" fill="none" stroke-linecap="round"/>'
    : mood === 'happy'
      ? '<path d="M ' + (hx - 44) + ' ' + (hy + 50) + ' q 44 46 88 0 z" fill="#fff" stroke="#3b1d0e" stroke-width="7" stroke-linejoin="round"/>'
      : mood === 'curious'
        ? '<ellipse cx="' + (hx + 6) + '" cy="' + (hy + 64) + '" rx="14" ry="11" fill="#3b1d0e"/>'
        : '<path d="M ' + (hx - 40) + ' ' + (hy + 52) + ' q 40 36 80 0" stroke="#3b1d0e" stroke-width="9" fill="none" stroke-linecap="round"/>';
  const brow = mood === 'curious' ? -14 : 0;
  const face =
    '<ellipse cx="' + hx + '" cy="' + hy + '" rx="118" ry="132" fill="' + skin + '"/>' +
    '<ellipse cx="' + (hx - 120) + '" cy="' + (hy + 10) + '" rx="18" ry="28" fill="' + skin + '"/><ellipse cx="' + (hx + 120) + '" cy="' + (hy + 10) + '" rx="18" ry="28" fill="' + skin + '"/>' +
    // eyes look down-right at the phone
    '<ellipse cx="' + (hx - 42) + '" cy="' + (hy - 6) + '" rx="17" ry="' + (19 * blink) + '" fill="#fff"/><ellipse cx="' + (hx + 42) + '" cy="' + (hy - 6) + '" rx="17" ry="' + (19 * blink) + '" fill="#fff"/>' +
    '<circle cx="' + (hx - 36) + '" cy="' + (hy - 2) + '" r="' + (10 * blink) + '" fill="#1c1917"/><circle cx="' + (hx + 48) + '" cy="' + (hy - 2) + '" r="' + (10 * blink) + '" fill="#1c1917"/>' +
    '<path d="M ' + (hx - 66) + ' ' + (hy - 42 + brow) + ' q 24 -14 48 0 M ' + (hx + 18) + ' ' + (hy - 42 + brow) + ' q 24 -14 48 0" stroke="#1c1917" stroke-width="9" fill="none" stroke-linecap="round"/>' +
    '<path d="M ' + (hx + 4) + ' ' + (hy + 4) + ' q 12 26 -6 32" stroke="#4a2511" stroke-width="7" fill="none" stroke-linecap="round"/>' +
    '<ellipse cx="' + (hx - 70) + '" cy="' + (hy + 38) + '" rx="22" ry="12" fill="#f472b6" opacity=".25"/><ellipse cx="' + (hx + 74) + '" cy="' + (hy + 38) + '" rx="22" ry="12" fill="#f472b6" opacity=".25"/>' + mouth;
  const torsoTop = 760 + breathe;
  const torso =
    '<rect x="' + (hx - 40) + '" y="' + (hy + 110) + '" width="80" height="70" fill="' + skin + '"/>' +
    '<path d="M ' + (hx - 205) + ' 1920 L ' + (hx - 190) + ' ' + (torsoTop + 60) + ' Q ' + hx + ' ' + (torsoTop - 40) + ' ' + (hx + 190) + ' ' + (torsoTop + 60) + ' L ' + (hx + 215) + ' 1920 Z" fill="' + shirt + '"/>' +
    (who === 'abel' ? '<path d="M ' + (hx - 40) + ' ' + (torsoTop + 2) + ' L ' + hx + ' ' + (torsoTop + 80) + ' L ' + (hx + 40) + ' ' + (torsoTop + 2) + '" fill="#fff"/>' : '') +
    (apron ? '<path d="M ' + (hx - 120) + ' ' + (torsoTop + 150) + ' h 240 v 900 h -240 z" fill="#fef3c7"/><path d="M ' + (hx - 90) + ' ' + (torsoTop + 150) + ' q -10 -120 30 -160 M ' + (hx + 90) + ' ' + (torsoTop + 150) + ' q 10 -120 -30 -160" stroke="#fef3c7" stroke-width="16" fill="none"/><circle cx="' + hx + '" cy="' + (torsoTop + 320) + '" r="34" fill="#f97316"/><text x="' + hx + '" y="' + (torsoTop + 334) + '" text-anchor="middle" font-family="Georgia,serif" font-size="38" fill="#fff" font-weight="700">S</text>' : '');
  return '<g transform="rotate(' + tilt + ' ' + hx + ' ' + (hy + 160) + ')">' + hair + face + extra + '</g>' + torso;
}

function phone(t, buzz) {
  const s = SCREEN;
  const shake = buzz ? Math.sin(t * 70) * (t % 2 < 0.6 ? 7 : 0) : 0;
  const bob = Math.sin(t * 1.6) * 4;
  return '<g transform="translate(' + shake + ' ' + bob + ')">' +
    '<rect x="' + (s.x - 26) + '" y="' + (s.y - 30) + '" width="' + (s.width + 52) + '" height="' + (s.height + 60) + '" rx="76" fill="#111827"/>' +
    '<rect x="' + (s.x - 26) + '" y="' + (s.y - 30) + '" width="' + (s.width + 52) + '" height="' + (s.height + 60) + '" rx="76" fill="none" stroke="#374151" stroke-width="6"/>' +
    '<rect x="' + s.x + '" y="' + s.y + '" width="' + s.width + '" height="' + s.height + '" rx="50" fill="#00ff00" shape-rendering="crispEdges"/>' +
    '</g>';
}

/** The arm and palm, drawn behind the phone. */
function handBack(who, t) {
  const skin = SK[who];
  const s = SCREEN;
  const bob = Math.sin(t * 1.6) * 4;
  const sleeve = who === 'selam' ? '#f97316' : '#2563eb';
  const px = s.x + 150, py = s.y + s.height + 36;
  return '<g transform="translate(0 ' + bob + ')">' +
    '<path d="M 395 880 Q 390 1500 ' + (px - 40) + ' ' + (py + 60) + '" stroke="' + sleeve + '" stroke-width="128" fill="none" stroke-linecap="round"/>' +
    '<path d="M 392 1260 Q 400 1560 ' + (px - 40) + ' ' + (py + 60) + '" stroke="' + skin + '" stroke-width="96" fill="none" stroke-linecap="round"/>' +
    '<ellipse cx="' + px + '" cy="' + py + '" rx="150" ry="96" fill="' + skin + '"/>' +
    '</g>';
}

/** Thumb on the left edge and fingertips round the right edge, in front of the phone (never on the screen). */
function handFront(who, t, tapping) {
  const skin = SK[who];
  const dark = who === 'selam' ? '#6b3f23' : '#5a3219';
  const s = SCREEN;
  const bob = Math.sin(t * 1.6) * 4;
  const tap = tapping ? Math.max(0, Math.sin(t * 5.2)) * 18 : 0;
  const thumb = '<g transform="rotate(' + (-8 - tap * 0.6) + ' ' + (s.x - 20) + ' ' + (s.y + s.height - 80) + ')">' +
    '<rect x="' + (s.x - 70) + '" y="' + (s.y + s.height - 330) + '" width="66" height="260" rx="33" fill="' + skin + '"/>' +
    '<rect x="' + (s.x - 62) + '" y="' + (s.y + s.height - 322) + '" width="50" height="58" rx="24" fill="' + dark + '" opacity=".35"/></g>';
  const tips = [0, 1, 2, 3].map((i) =>
    '<rect x="' + (s.x + s.width - 4) + '" y="' + (s.y + s.height - 300 + i * 64) + '" width="58" height="54" rx="27" fill="' + skin + '"/>').join('');
  return '<g transform="translate(0 ' + bob + ')">' + tips + thumb + '</g>';
}

function props(list, t) {
  let out = '';
  if (list.includes('cups') || list.includes('macchiatos')) {
    const n = list.includes('macchiatos') ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const x = 90 + i * 150;
      out += '<g transform="translate(' + x + ' 1450)"><path d="M 0 0 h 110 l -12 110 h -86 z" fill="rgba(255,255,255,.85)" stroke="#e5e7eb" stroke-width="5"/><rect x="6" y="40" width="98" height="64" fill="#92400e"/><rect x="6" y="14" width="98" height="30" fill="#fef3c7"/>' +
        '<path d="M 40 -10 q 14 -26 0 -52" stroke="rgba(255,255,255,' + (0.4 + 0.3 * Math.sin(t * 3 + i)).toFixed(2) + ')" stroke-width="8" fill="none" stroke-linecap="round"/></g>';
    }
  }
  if (list.includes('laptop')) {
    out += '<g transform="translate(40 1380)"><rect width="330" height="200" rx="14" fill="#334155"/><rect x="16" y="16" width="298" height="168" rx="8" fill="#60a5fa"/><rect x="-30" y="200" width="390" height="22" rx="8" fill="#475569"/></g>';
  }
  if (list.includes('buzz') && (t % 2) < 0.6) {
    const s = SCREEN;
    out += '<path d="M ' + (s.x + s.width + 40) + ' ' + (s.y + 120) + ' q 20 30 0 60 M ' + (s.x + s.width + 62) + ' ' + (s.y + 100) + ' q 34 50 0 100" stroke="#f59e0b" stroke-width="10" fill="none" stroke-linecap="round"/>' +
      '<path d="M ' + (s.x - 70) + ' ' + (s.y + 120) + ' q -20 30 0 60" stroke="#f59e0b" stroke-width="10" fill="none" stroke-linecap="round"/>';
  }
  return out;
}

window.render = (scene, t) => {
  const q = (id) => document.getElementById(id);
  q('bg').innerHTML = background(scene.place, t);
  q('person').innerHTML = person(scene.who, scene.mood, t) + handBack(scene.who, t);
  q('phone').innerHTML = phone(t, scene.props.includes('buzz'));
  q('hand').innerHTML = handFront(scene.who, t, scene.props.includes('tap'));
  q('fx').innerHTML = props(scene.props, t);
};
</script></body></html>`;

const browser = await chromium.launch(process.env.PROMO_CHROMIUM ? { executablePath: process.env.PROMO_CHROMIUM } : {});
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await page.setContent(html);
for (const shot of cfg.shots) {
  if (ONLY && !ONLY.includes(shot.id)) continue;
  const scene = SCENES[shot.id];
  if (!scene) { console.log(`skip ${shot.id}: no scene`); continue; }
  const d = shot.duration ?? shot.screen.duration;
  const frames = Math.round(d * FPS);
  const out = path.join(kit, 'people', `${shot.id}.mp4`);
  // High-quality intermediate: full-colour 4:4:4 so the green edge keys cleanly.
  const ff = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
    '-c:v', 'libx264', '-crf', '14', '-preset', 'medium', '-pix_fmt', 'yuv444p', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let f = 0; f < frames; f++) {
    await page.evaluate(([sc, t]) => window.render(sc, t), [scene, f / FPS]);
    const png = await page.screenshot({ type: 'png' });
    if (!ff.stdin.write(png)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  await new Promise((r, j) => ff.on('close', (c) => (c === 0 ? r() : j(new Error(`ffmpeg exited ${c}`)))));
  shot.screenBox = { ...SCREEN };
  console.log(`${shot.id}: ${frames} frames → ${path.relative(kit, out)}`);
}
await browser.close();
fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2) + '\n');

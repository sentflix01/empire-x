/*
 * Real app screens in the animated promo videos.
 *
 * The stills are screenshots of the real app (scripts/promo/real/capture*.mjs:
 * a 360 x 640 phone at 2x, so a still is the app screen 1:1, in units). A
 * shot made with realShot() keeps everything that makes the drawn videos
 * smooth: the engine's camera (cam), the gliding hand with taps and
 * callouts, title cards and subtitles. Only the drawn screen is replaced:
 * its stills cross-fade (or slide, like a scroll) at the given times.
 *
 *   realShot({
 *     dur: 7, title: 'stCafe', step: 1, captions: [[0.2, 4, 'st1']], land: 'st1',
 *     frames: [[0, 'st-studio/a'], [2.6, 'st-studio/b'], [5, 'st-studio/d', { slide: 'up', dist: 300 }]],
 *     hand: [[1.2, ...tap('st-studio', 'line')], [1.8, ...tap('st-studio', 'line'), true, 'type']],
 *     cam: [[0, 1, 180, 320], [2, 1.2, 180, 560]],
 *   })
 *
 * frames: [startTime, 'folder/still', { fade = 0.35 s, slide: 'up' | 'left', dist, pin: [top, bottom] }]
 *   A still fades in at its time and covers the one before. With `slide`, it
 *   comes in from below (up) or from the right (left) by `dist` units while
 *   the one before moves out the same way, as when the page scrolls. `pin`
 *   keeps the fixed top bar and bottom menu (heights in units) still meanwhile.
 * tap(folder, name): where the capture tapped, [x, y] in units.
 * scrolled(folder, a, b): how far the page scrolled from still a to still b.
 * Needs common.js, engine.js and ../real/shots/taps.js first.
 */
/* eslint-disable */
(function () {
const { prog, easeInOut } = window.PROMO;
const BASE = '../real/shots/';

function tap(folder, name) {
  const p = (window.REAL_TAPS || {})[folder]?.[name];
  if (!p) throw new Error(`No captured tap ${folder}/${name}: run the capture script.`);
  return p;
}

/** How far the page scrolled between two stills of a folder (for a slide's dist). */
function scrolled(folder, from, to) {
  const t = (window.REAL_TAPS || {})[folder] || {};
  if (t[`${from}:y`] == null || t[`${to}:y`] == null) throw new Error(`No scroll positions for ${folder}/${from}, ${to}.`);
  return t[`${to}:y`] - t[`${from}:y`];
}

let uid = 0;
function realShot(spec) {
  const id = `rs${uid++}`;
  const frames = spec.frames.map(([t, src, o = {}], i) => ({ i, t, src, fade: o.fade ?? (o.slide ? 0.6 : 0.35), slide: o.slide, dist: o.dist ?? (o.slide === 'left' ? 360 : 640), pin: o.pin }));
  const img = (f, extra = '') => `<image href="${BASE}${f.src}.webp" x="0" y="0" width="360" height="640" preserveAspectRatio="xMidYMin slice"${extra}/>`;
  // A sliding still's content band: everything but its own top bar and bottom menu.
  const band = (f) => `<clipPath id="${id}-${f.i}-m"><rect y="${f.pin[0]}" width="360" height="${640 - f.pin[0] - f.pin[1]}"/></clipPath>`;
  const markup = frames.map((f) => `<g data-k="rs${f.i}" opacity="0">${img(f)}</g>${f.pin ? band(f) : ''}${f.pin ? `
    <clipPath id="${id}-${f.i}-t"><rect width="360" height="${f.pin[0]}"/></clipPath>
    <clipPath id="${id}-${f.i}-b"><rect y="${640 - f.pin[1]}" width="360" height="${f.pin[1]}"/></clipPath>` : ''}`).join('')
    // The fixed top bar and bottom menu stay still while the page slides under them (drawn last, on top).
    + frames.filter((f) => f.pin).map((f) => `<g data-k="pin${f.i}" opacity="0">${img(f, ` clip-path="url(#${id}-${f.i}-t)"`)}${img(f, ` clip-path="url(#${id}-${f.i}-b)"`)}</g>`).join('');
  const into = (f, lt) => (f.i === 0 ? 1 : easeInOut(prog(lt, f.t, f.t + f.fade)));
  const shift = (f, a) => (f.slide === 'left' ? [f.dist * a, 0] : [0, f.dist * a]);
  return {
    ...spec,
    bg: spec.bg || '#ffffff',
    markup: `${markup}${spec.extra || ''}`,
    draw(lt, root) {
      frames.forEach((f, i) => {
        const el = root.querySelector(`[data-k="rs${i}"]`);
        const a = into(f, lt);
        const next = frames[i + 1];
        const b = next ? into(next, lt) : 0;
        const pinEl = f.pin && root.querySelector(`[data-k="pin${i}"]`);
        if (pinEl) pinEl.setAttribute('opacity', a > 0 && a < 1 ? 1 : 0);
        // While this still slides in, or the next one pushes it out, it shows without its own
        // bars (the clip is in the still's own, moving coordinates; the pinned bars cover the rest).
        const wrap = root.querySelector(`[data-k="rs${i}"]`);
        const clip = f.pin && f.slide && a > 0 && a < 1 ? f : next && next.pin && next.slide && b > 0 && b < 1 ? next : null;
        if (clip) wrap.setAttribute('clip-path', `url(#${id}-${clip.i}-m)`); else wrap.removeAttribute('clip-path');
        if (a <= 0 || b >= 1) { el.setAttribute('opacity', 0); return; }
        // Coming in: from below / the right. Going out: pushed by the next still if it slides.
        const [ix, iy] = f.slide ? shift(f, 1 - a) : [0, 0];
        const [ox, oy] = next && next.slide ? shift(next, -b) : [0, 0];
        el.setAttribute('transform', `translate(${(ix + ox).toFixed(2)} ${(iy + oy).toFixed(2)})`);
        el.setAttribute('opacity', (f.slide ? 1 : a).toFixed(3));
      });
      spec.drawExtra && spec.drawExtra(lt, root);
    },
  };
}

window.REAL = { realShot, tap, scrolled };
})();

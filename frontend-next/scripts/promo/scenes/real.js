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
 * More motion (audience videos, 14 Dec), all optional on a frame:
 *   pan: [t0, t1, y0, y1]  a TALL still (a full-page screenshot) glides from
 *        scroll y0 to y1 between t0 and t1 (eased), like a real scroll. With
 *        pin + bars: 'folder/still' (a screen-sized still), the top bar and
 *        bottom menu stay still on top while the page moves under them.
 *   seq: { n, fps = 24 }   a real screen recording: stills folder/0001 ... n,
 *        played from the frame's time at fps, holding the last picture.
 *   push: true             the next page slides in from the right over the
 *        old one, which moves a little to the left (as the app navigates).
 *   sheet: y               a bottom sheet: the still's part below y rises
 *        from the bottom while the part above fades in (the dimmed page).
 * tap(folder, name): where the capture tapped, [x, y] in units.
 * scrolled(folder, a, b): how far the page scrolled from still a to still b.
 * Needs common.js, engine.js and ../real/shots/taps.js first.
 */
/* eslint-disable */
(function () {
const { prog, easeInOut, lerp } = window.PROMO;
const BASE = '../real/shots/';
const tapsOf = (folder) => (window.REAL_TAPS || {})[folder] || {};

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
  const frames = spec.frames.map(([t, src, o = {}], i) => {
    const slide = o.push ? 'left' : o.slide;
    const [folder, name] = src.split('/');
    const tall = o.pan ? tapsOf(folder)[`${name}:height`] : 640;
    if (o.pan && !tall) throw new Error(`No page height for ${src}: capture it with { full: true }.`);
    return { i, t, src, fade: o.fade ?? (o.push ? 0.5 : o.sheet ? 0.45 : slide ? 0.6 : 0.35), slide, push: !!o.push, sheet: o.sheet,
      dist: o.dist ?? (slide === 'left' ? 360 : 640), pin: o.pin, pan: o.pan, bars: o.bars, tall, seq: o.seq };
  });
  const img = (f, extra = '', src = f.src, h = 640) => `<image href="${BASE}${src}.webp" x="0" y="0" width="360" height="${h}" preserveAspectRatio="xMidYMin slice"${extra}/>`;
  /** What a frame shows: one still, a tall still that pans, or a recording (every picture stacked, one shown). */
  const body = (f) => {
    if (f.seq) return Array.from({ length: f.seq.n }, (_, j) => `<g data-q="${j}" opacity="${j ? 0 : 1}">${img(f, '', `${f.src}/${String(j + 1).padStart(4, '0')}`)}</g>`).join('');
    if (f.pan) {
      const band = `<clipPath id="${id}-${f.i}-p"><rect y="${f.pin ? f.pin[0] : 0}" width="360" height="${640 - (f.pin ? f.pin[0] + f.pin[1] : 0)}"/></clipPath>`;
      const bars = f.bars && f.pin ? `<clipPath id="${id}-${f.i}-bt"><rect width="360" height="${f.pin[0]}"/></clipPath><clipPath id="${id}-${f.i}-bb"><rect y="${640 - f.pin[1]}" width="360" height="${f.pin[1]}"/></clipPath>`
        + img(f, ` clip-path="url(#${id}-${f.i}-bt)"`, f.bars) + img(f, ` clip-path="url(#${id}-${f.i}-bb)"`, f.bars) : '';
      return `${band}<g clip-path="url(#${id}-${f.i}-p)"><g data-pan="1">${img(f, '', f.src, f.tall)}</g></g>${bars}`;
    }
    if (f.sheet != null) {
      return `<clipPath id="${id}-${f.i}-st"><rect width="360" height="${f.sheet}"/></clipPath><clipPath id="${id}-${f.i}-sb"><rect y="${f.sheet}" width="360" height="${640 - f.sheet}"/></clipPath>`
        + `<g data-sh="top">${img(f, ` clip-path="url(#${id}-${f.i}-st)"`)}</g><g data-sh="sheet"><g clip-path="url(#${id}-${f.i}-sb)">${img(f)}</g></g>`;
    }
    return img(f);
  };
  // A sliding still's content band: everything but its own top bar and bottom menu.
  const band = (f) => `<clipPath id="${id}-${f.i}-m"><rect y="${f.pin[0]}" width="360" height="${640 - f.pin[0] - f.pin[1]}"/></clipPath>`;
  const markup = frames.map((f) => `<g data-k="rs${f.i}" opacity="0">${body(f)}</g>${f.pin && !f.pan ? band(f) : ''}${f.pin && !f.pan ? `
    <clipPath id="${id}-${f.i}-t"><rect width="360" height="${f.pin[0]}"/></clipPath>
    <clipPath id="${id}-${f.i}-b"><rect y="${640 - f.pin[1]}" width="360" height="${f.pin[1]}"/></clipPath>` : ''}`).join('')
    // The fixed top bar and bottom menu stay still while the page slides under them (drawn last, on top).
    + frames.filter((f) => f.pin && !f.pan).map((f) => `<g data-k="pin${f.i}" opacity="0">${img(f, ` clip-path="url(#${id}-${f.i}-t)"`)}${img(f, ` clip-path="url(#${id}-${f.i}-b)"`)}</g>`).join('');
  const into = (f, lt) => (f.i === 0 ? 1 : easeInOut(prog(lt, f.t, f.t + f.fade)));
  const shift = (f, a) => (f.slide === 'left' ? [f.dist * a, 0] : [0, f.dist * a]);
  // A pushed page leaves slowly (parallax), so the eye follows the new one.
  const out = (next, b) => (next.push ? [-0.3 * next.dist * b, 0] : shift(next, -b));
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
        const [ox, oy] = next && next.slide ? out(next, b) : [0, 0];
        el.setAttribute('transform', `translate(${(ix + ox).toFixed(2)} ${(iy + oy).toFixed(2)})`);
        el.setAttribute('opacity', (f.slide || f.sheet != null ? 1 : a).toFixed(3));
        if (f.sheet != null) {
          el.querySelector('[data-sh="top"]').setAttribute('opacity', a.toFixed(3));
          el.querySelector('[data-sh="sheet"]').setAttribute('transform', `translate(0 ${((640 - f.sheet) * (1 - a)).toFixed(2)})`);
        }
        if (f.pan) {
          const [t0, t1, y0, y1] = f.pan;
          const y = lerp(y0, y1, easeInOut(prog(lt, t0, t1)));
          el.querySelector('[data-pan]').setAttribute('transform', `translate(0 ${(-y).toFixed(2)})`);
        }
        if (f.seq) {
          const j = Math.max(0, Math.min(f.seq.n - 1, Math.floor((lt - f.t) * (f.seq.fps || 24))));
          el.querySelectorAll('[data-q]').forEach((q) => q.setAttribute('opacity', Number(q.dataset.q) === j ? 1 : 0));
        }
      });
      spec.drawExtra && spec.drawExtra(lt, root);
    },
  };
}

window.REAL = { realShot, tap, scrolled };
})();

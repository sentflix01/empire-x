/*
 * Feature clip "Try it first" (try.html, 22 Dec 2026), about 45 s:
 * look around as a guest with no account, switch the app to Amharic, and
 * let the Page guide show a page step by step.
 *
 * Every screen is the real app (scripts/promo/real/capture-try.mjs, demo
 * data from real/seed.mjs); every tap is where the capture tapped.
 * Left out (DECISIONS 2026-12-22, Feature clips): Try demo (needs the
 * private Demo storage), Install as an app (the browser's own menu) and the
 * AI chat (no AI provider on the capture stack; answers are not faked).
 *
 *   guest   t-guest   landing → Or explore as a guest → businesses → Visit → Continue as guest → the shop
 *   lang    t-lang2   bottom-bar Settings → Language → አማርኛ → the feed in Amharic
 *   guide   t-guide   the ? button → Next, Next, Next → close
 * Needs copy.js, common.js, engine.js, ../real/shots/taps.js and real.js first.
 */
/* eslint-disable */
(function () {
const { realShot, tap: T, scrolled } = window.REAL;
const BARS = [57, 66];
const STILL = [[0, 1, 180, 320]];
function frames(list) {
  return list.map(([t, src, o = {}], i) => {
    if (!o.scroll) return [t, src, o];
    const [folder, b] = src.split('/');
    const [pf, a] = list[i - 1][1].split('/');
    const dist = pf === folder ? scrolled(folder, a, b) : 0;
    const { scroll, ...rest } = o;
    return [t, src, dist ? { slide: 'up', dist, pin: BARS, ...rest } : rest];
  });
}
const shot = (spec) => realShot({ ...spec, frames: frames(spec.frames), cam: spec.cam || STILL });
const G = (n) => T('t-guest', n), L = (n) => T('t-lang2', n), P = (n) => T('t-guide', n);

const hook = () => shot({
  dur: 3, hook: 'try',
  frames: [[0, 't-guest/b']],
  cam: [[0, 1.08, 180, 300], [3, 1, 180, 320]],
});

const guest = () => shot({
  dur: 14, title: 'tGuest', step: 1,
  captions: [[0.2, 3.6, 'tra'], [3.7, 7.4, 'trb'], [7.5, 10.8, 'trc'], [10.9, 14, 'trd']],
  frames: [[0, 't-guest/a'], [1.4, 't-guest/b', { push: true }], [4.0, 't-guest/c', { scroll: true }], [5.8, 't-guest/d'],
    [7.6, 't-guest/e'], [9.6, 't-guest/f', { push: true }], [11.8, 't-guest/g', { scroll: true }]],
  hand: [[0.6, ...G('guest'), true, 'tExplore'], [3.2, 270, 520, false, 'scroll'], [6.8, ...G('visit'), true, 'tVisit'],
    [8.6, ...G('continue'), true, 'tContinue'], [11.0, 270, 520, false], [13.4, 270, 560]],
});

const lang = () => shot({
  dur: 10, title: 'tLang', step: 2,
  captions: [[0.2, 3.0, 'tre'], [3.1, 5.2, 'trf'], [5.3, 10, 'trg']],
  frames: [[0, 't-lang2/a'], [1.4, 't-lang2/a2'], [3.0, 't-lang2/b', { sheet: 140 }], [5.0, 't-lang2/c']],
  hand: [[0.6, ...L('settings'), true, 'tSettings'], [2.2, ...L('row'), true, 'tLanguage'], [3.9, ...L('am'), true, 'tAmharic'], [8.8, 270, 560]],
  cam: [[0, 1, 180, 320], [5.6, 1, 180, 320], [6.6, 1.25, 180, 250], [9.2, 1.25, 180, 250], [10, 1, 180, 320]],
});

const guide = () => shot({
  dur: 12, title: 'tGuide', step: 3,
  captions: [[0.2, 2.4, 'trh'], [2.5, 6.4, 'tri'], [6.5, 9.6, 'trj'], [9.7, 12, 'trk']],
  frames: [[0, 't-guide/a'], [1.4, 't-guide/b1'], [3.6, 't-guide/b2'], [5.8, 't-guide/b3'], [8.0, 't-guide/c'], [10.0, 't-guide/d']],
  hand: [[0.6, ...P('open'), true, 'tGuideBtn'], [2.8, ...P('next1'), true, 'tNext'], [5.0, ...P('next2'), true],
    [7.2, ...P('next3'), true], [9.3, ...P('done'), true, 'tClose'], [11.4, 270, 560]],
});

const endCard = () => shot({
  dur: 4.5, endCard: 'try',
  frames: [[0, 't-guest/b']],
});

window.TRY_SHOTS = { hook, guest, lang, guide, endCard };
})();

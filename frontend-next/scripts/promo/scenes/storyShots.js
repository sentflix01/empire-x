/*
 * The Selam Café story (story.html), about 55 s: one real loop of
 * Nodbusiness in the real app, from a website edit to a paid order.
 * Every screen is a still of the real app (scripts/promo/real/capture-story.mjs);
 * the motion is the engine's (realShot in real.js). Words: copy.js (cap.st*).
 *
 *   stStudio  1  Selam types a new line on her website; Preview shows it
 *   stOffer   1  she posts today's offer with a photo
 *   stFeed    2  Abel sees it on his home feed
 *   stReact   2  he reacts with one tap
 *   stOrder   3  he orders two macchiatos and pays the café directly
 *   stNotify  4  Selam sees the new order
 *   stEnd        the end card (no people)
 * Needs copy.js, common.js, engine.js, shots.js, ../real/shots/taps.js and real.js first.
 */
/* eslint-disable */
(function () {
const { realShot, tap, scrolled } = window.REAL;
const { C, prog, lerp, easeOut, back } = window.PROMO;
const { P, tx } = window.ENGINE;
const LOGO = '../../../public/brand/nodbusiness-icon-v3.svg';
const T = (f, n) => tap(f, n);

const stStudio = () => realShot({
  dur: 7, title: 'stCafe', step: 1,
  captions: [[0.2, 4.4, 'st1'], [4.6, 7, 'st2']], land: 'st1',
  frames: [[0, 'st-studio/a'], [2.4, 'st-studio/b'], [3.3, 'st-studio/c'], [5.1, 'st-studio/d']],
  cam: [[0, 1, 180, 320], [1.4, 1.15, 180, 560], [4.2, 1.15, 180, 560], [5.0, 1, 180, 320], [7, 1.04, 180, 320]],
  hand: [[1.2, ...T('st-studio', 'line')], [1.8, ...T('st-studio', 'line'), true, 'type'], [4.9, ...T('st-studio', 'preview'), true, 'preview'], [5.8, 250, 470]],
});

const stOffer = () => realShot({
  dur: 7.5, title: 'stCafe', step: 1,
  captions: [[0.2, 3.8, 'st3'], [4.0, 7.5, 'st4']], land: 'st3',
  frames: [[0, 'st-offer/a'], [1.7, 'st-offer/b'], [2.5, 'st-offer/c'], [3.9, 'st-offer/d'], [5.8, 'st-offer/e', { slide: 'up', dist: scrolled('st-offer', 'd', 'e'), pin: [57, 66] }]],
  cam: [[0, 1, 180, 320], [1.0, 1.15, 180, 230], [5.4, 1.15, 180, 260], [6.0, 1, 180, 320]],
  hand: [[0.6, ...T('st-offer', 'box')], [1.0, ...T('st-offer', 'box'), true, 'type'], [3.5, ...T('st-offer', 'photo'), true, 'pick'], [5.3, ...T('st-offer', 'post'), true, 'post'], [6.2, 260, 470]],
});

const stFeed = () => realShot({
  dur: 4.5, title: 'stAbel', step: 2,
  captions: [[0.2, 4.5, 'st5']], land: 'st5',
  frames: [[0, 'st-feed/a'], [1.4, 'st-feed/b', { slide: 'up', fade: 1.0, dist: scrolled('st-feed', 'a', 'b'), pin: [57, 66] }]],
  cam: [[0, 1, 180, 320], [2.4, 1, 180, 320], [4.5, 1.08, 180, 300]],
  hand: [[0.7, 220, 470], [2.2, 220, 190, false, 'scroll'], [2.6, 240, 330]],
});

const stReact = () => realShot({
  dur: 5, title: 'stAbel', step: 2,
  captions: [[0.2, 5, 'st6']], land: 'st6',
  frames: [[0, 'st-react/a'], [1.7, 'st-react/b'], [3.1, 'st-react/c']],
  cam: [[0, 1, 180, 320], [1.0, 1.25, 160, 440], [5, 1.25, 160, 440]],
  hand: [[0.8, ...T('st-react', 'react')], [1.5, ...T('st-react', 'react'), true, 'react'], [2.9, ...T('st-react', 'clap'), true, 'clap'], [3.8, 200, 520]],
});

const stOrder = () => realShot({
  dur: 10, title: 'stOrder', step: 3,
  captions: [[0.2, 4.8, 'st7'], [5.0, 10, 'st8']], land: 'st7',
  frames: [[0, 'st-order/a'], [1.2, 'st-order/b', { slide: 'up', fade: 0.8, dist: scrolled('st-order', 'a', 'b'), pin: [0, 66] }], [2.9, 'st-order/c'], [4.4, 'st-order/d'], [5.8, 'st-order/e'], [8.0, 'st-order/f']],
  cam: [[0, 1, 180, 320], [6.2, 1, 180, 320], [7.0, 1.08, 180, 480], [7.8, 1, 180, 320], [8.6, 1, 180, 320], [9.4, 1.08, 180, 280], [10, 1.08, 180, 280]],
  hand: [[1.9, ...T('st-order', 'order')], [2.4, ...T('st-order', 'order'), true, 'order'], [4.1, ...T('st-order', 'qty'), true, 'qty'], [5.5, ...T('st-order', 'continue'), true, 'continue'], [7.6, ...T('st-order', 'place'), true, 'place'], [8.6, 240, 470]],
});

const stNotify = () => realShot({
  dur: 5.5, title: 'stNotify', step: 4,
  captions: [[0.2, 5.5, 'st9']], land: 'st9',
  frames: [[0, 'st-notify/a'], [1.8, 'st-notify/b', { slide: 'left' }]],
  cam: [[0, 1, 180, 320], [1.2, 1.35, 250, 90], [1.9, 1, 180, 320], [2.8, 1, 180, 320], [3.6, 1.12, 180, 200], [5.5, 1.12, 180, 200]],
  hand: [[0.6, ...T('st-notify', 'bell')], [1.2, ...T('st-notify', 'bell'), true, 'bell'], [2.0, 250, 420]],
});

/** End card without people: the logo, the name, the promise and "Start free". */
const stEnd = () => ({
  dur: 5, title: 'stEnd', step: 0,
  captions: [[0.2, 5, 'st10']], land: 'st10',
  bg: C.page,
  markup: `<g data-k="logo"><circle r="62" fill="${C.paper}"/><image href="${LOGO}" x="-56" y="-56" width="112" height="112"/></g>
    <g data-k="endName">${tx(180, 0, 'Nodbusiness', { size: 34, weight: 800, anchor: 'middle' })}</g>
    <g data-k="endTag">${tx(180, 0, window.ENGINE.L('ui.tagline1'), { size: 17, weight: 500, fill: C.slate, anchor: 'middle' })}${tx(180, 22, window.ENGINE.L('ui.tagline2'), { size: 17, weight: 500, fill: C.slate, anchor: 'middle' })}</g>
    <g data-k="endBtn"><rect x="-82" y="-26" width="164" height="52" rx="26" fill="${C.blue}"/>${tx(0, 7, window.ENGINE.L('ui.startFree'), { size: 18, weight: 800, fill: C.paper, anchor: 'middle' })}</g>`,
  draw(lt, root) {
    const p = P(root);
    p('logo', { x: 180, y: lerp(260, 210, easeOut(prog(lt, 0.6, 1.2))), s: back(prog(lt, 0, 0.5)), o: prog(lt, 0, 0.1) });
    p('endName', { y: lerp(330, 318, easeOut(prog(lt, 0.9, 1.4))), o: prog(lt, 0.9, 1.3) });
    p('endTag', { y: lerp(364, 352, easeOut(prog(lt, 1.2, 1.7))), o: prog(lt, 1.2, 1.6) });
    p('endBtn', { x: 180, y: 430, s: back(prog(lt, 1.6, 2.0)), o: prog(lt, 1.6, 1.7) });
  },
});

window.STORY_SHOTS = { stEnd, stStudio, stOffer, stFeed, stReact, stOrder, stNotify };
})();

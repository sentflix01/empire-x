/*
 * The builder video (builder.html) with REAL app screens: Tana Guest House
 * builds its website in Showroom Studio.
 *
 * Same shots, timing, titles, subtitles and hand as the drawn versions in
 * builderShots.js; only the drawn screen is replaced by stills of the real
 * app (scripts/promo/real/capture-guide.mjs, steps b-*), cross-faded or slid
 * by realShot() (real.js). bProblem, bAnyone and bFinale stay drawn: they
 * tell the idea, not the app.
 *
 *   bStart    b-start   what you are building; a template in one tap; or scratch
 *   bPuzzle   b-build   add pieces one by one; see them live
 *   bFill     b-build, b-rooms  a photo, the name as you type, rooms with photo and price
 *   bChange   b-rooms, b-build  a new price; move, delete, add a piece
 *   bStyle    b-build   a colour; computer, tablet and phone
 *   bPublish  b-build   Publish; a guest books; a week later: new photo, Update
 * Needs copy.js, common.js, engine.js, builderShots.js, ../real/shots/taps.js and real.js first.
 */
/* eslint-disable */
(function () {
const { realShot, tap, scrolled } = window.REAL;
const T = tap;
const STILL = [[0, 1, 180, 320]];
const shot = (spec) => realShot({ ...spec, cam: spec.cam || STILL });

const bStart = () => shot({
  dur: 9, title: 'bStart', step: 1, land: 'bStart2',
  captions: [[0.2, 2.6, 'bStart1'], [2.7, 6.4, 'bStart2'], [6.5, 9, 'bStart3']],
  frames: [[0, 'b-start/a'], [1.0, 'b-start/b', { fade: 0.8 }], [2.4, 'b-start/c'], [3.9, 'b-start/d'], [5.2, 'b-start/e'], [6.0, 'b-start/f', { fade: 0.8 }], [7.0, 'b-start/c'], [8.2, 'b-build/a']],
  hand: [[0.6, 240, 420], [1.9, ...T('b-start', 'cat'), true, 'bHotel'], [3.4, ...T('b-start', 'tpl'), true, 'bTemplate'], [4.8, ...T('b-start', 'go'), true, 'customize'], [5.8, 260, 500, false, 'scroll'], [7.6, ...T('b-start', 'scratch'), true, 'bScratch'], [8.6, 260, 560]],
});

const PIECES = ['b', 'c', 'd', 'e', 'f'];
const bPuzzle = () => shot({
  dur: 10, title: 'bPuzzle', step: 2, land: 'bPuz1',
  captions: [[0.2, 4.6, 'bPuz1'], [4.7, 10, 'bPuz2']],
  frames: [[0, 'b-build/a'], ...PIECES.flatMap((n, i) => [[0.7 + i * 1.15, `b-build/${n}0`, { fade: 0.3 }], [1.25 + i * 1.15, `b-build/${n}`, { fade: 0.25 }]]), [7.1, 'b-build/g', { fade: 0.6 }]],
  hand: [[0.3, 220, 600], ...PIECES.map((n, i) => [1.05 + i * 1.15, ...T('b-build', `add${n}`), true, i === 0 ? 'bPlus' : undefined]), [6.8, ...T('b-build', 'preview'), true, 'preview'], [7.8, 260, 560]],
  cam: [[0, 1, 180, 320], [7.2, 1, 180, 320], [8.4, 1.06, 180, 300], [10, 1.06, 180, 300]],
});

const bFill = () => shot({
  dur: 13, title: 'bFill', step: 3, land: 'bFillL',
  captions: [[0.2, 3.6, 'bFill1'], [3.7, 7.0, 'bFill2'], [7.1, 13, 'bFill3']],
  frames: [[0, 'b-build/h'], [1.5, 'b-build/i'], [3.0, 'b-build/j'], [4.2, 'b-build/k'], [5.3, 'b-build/l'], [6.3, 'b-build/m'], [7.1, 'b-rooms/a', { slide: 'left' }], [8.0, 'b-rooms/b'], [9.0, 'b-rooms/c'], [10.3, 'b-rooms/d'], [11.4, 'b-build/n', { slide: 'left' }]],
  hand: [[0.4, 240, 200], [1.0, ...T('b-build', 'photo'), true, 'bAddPhoto'], [3.6, ...T('b-build', 'name'), true, 'bType'], [6.0, 260, 400], [7.6, ...T('b-rooms', 'add'), true, 'bAdd'], [9.8, ...T('b-rooms', 'save'), true, 'bSave'], [11.0, 270, 540], [12.2, 260, 480]],
});

const bChange = () => shot({
  dur: 14, title: 'bChange', step: 4, land: 'bChL',
  captions: [[0.2, 3.9, 'bCh1'], [4.0, 6.9, 'bCh2'], [7.0, 9.9, 'bCh3'], [10.0, 14, 'bCh4']],
  frames: [[0, 'b-rooms/d'], [1.0, 'b-rooms/e'], [2.0, 'b-rooms/f'], [3.1, 'b-rooms/g'], [4.0, 'b-build/o', { slide: 'left' }], [5.4, 'b-build/p'], [8.2, 'b-build/q'], [10.4, 'b-build/r', { fade: 0.6 }], [12.0, 'b-build/s']],
  hand: [[0.3, 220, 560], [0.7, ...T('b-rooms', 'edit'), true, 'bEdit'], [1.6, ...T('b-rooms', 'price'), true, 'bPrice'], [2.8, 260, 520], [5.0, ...T('b-build', 'up'), true, 'bUp'], [7.8, ...T('b-build', 'del'), true, 'bDelete'], [11.6, ...T('b-build', 'offer'), true, 'bAdd'], [12.6, 260, 600]],
});

const bStyle = () => shot({
  dur: 7, title: 'bStyle', step: 5, land: 'bStyle2',
  captions: [[0.2, 3.0, 'bStyle1'], [3.1, 7, 'bStyle2']],
  frames: [[0, 'b-build/t'], [1.0, 'b-build/u'], [1.9, 'b-build/v'], [2.8, 'b-build/w'], [3.8, 'b-build/devices', { fade: 0.6 }]],
  hand: [[0.3, 220, 520], [0.7, ...T('b-build', 'style'), true, 'style'], [1.6, ...T('b-build', 'colour'), true, 'bColour'], [2.6, 240, 520], [4.6, 320, 640]],
  cam: [[0, 1, 180, 320], [3.8, 1, 180, 320], [4.8, 1.06, 180, 320], [7, 1.06, 180, 320]],
});

const bPublish = () => shot({
  dur: 12, title: 'bPublish', step: 6, land: 'bPubSell',
  captions: [[0.2, 3.4, 'bPub1'], [3.5, 6.4, 'bPubSell'], [6.5, 12, 'bPub2']],
  frames: [[0, 'b-build/w'], [1.3, 'b-build/x'], [2.6, 'b-build/y', { fade: 0.6 }], [3.6, 'b-build/z1', { slide: 'up', dist: scrolled('b-build', 'y', 'z1') }], [4.8, 'b-build/z2'], [6.6, 'b-build/u1', { slide: 'left' }], [7.9, 'b-build/u2'], [9.3, 'b-build/u3'], [10.7, 'b-build/u4']],
  hand: [[0.3, 240, 300], [1.0, ...T('b-build', 'publish'), true, 'bPublish'], [2.0, 280, 320], [4.4, ...T('b-build', 'book'), true, 'checkAvail'], [5.4, 260, 560], [7.5, ...T('b-build', 'edit'), true, 'bEdit'], [8.9, ...T('b-build', 'change'), true, 'bPhoto'], [10.3, ...T('b-build', 'update'), true, 'bUpdate'], [11.1, 300, 300]],
});

window.REAL_BUILDER = { bStart, bPuzzle, bFill, bChange, bStyle, bPublish };
})();

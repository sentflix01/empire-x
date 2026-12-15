/*
 * The "how it works" guide (guide.html) with REAL app screens.
 *
 * Same shots, timing, titles, subtitles, camera and hand as the drawn
 * versions in shots.js; only the drawn screen is replaced by stills of the
 * real app (scripts/promo/real/capture-guide.mjs, demo data from
 * real/seed.mjs), cross-faded or slid by realShot() (real.js). intro and
 * finale stay drawn (they show no app screen). The landing loop
 * (landing.html) still uses the drawn shots.
 *
 *   life          g-life     post a photo, likes, comments, a chat
 *   feedScroll    g-scroll   scroll the Personal feed, open a photo
 *   friendBiz     g-peek     peek at a friend, switch to Business
 *   bizFeed       g-biz      the Business feed
 *   searchNear    g-search   search "hotel", Businesses, nearest first
 *   compareHotels g-hotel    a hotel's website, rooms, book, the reply
 *   start         g-start    Build your mini website, category, templates
 *   pathA         g-pathA    a ready template in one tap
 *   pathB         g-studio   start from scratch, add a piece
 *   fill          g-studio   photo, name, link, opening days, products
 *   style         g-studio   a colour; computer, tablet and phone
 *   publish       g-studio   Publish: live
 *   feed          g-feed/g-qr  in the Business feed; the QR code
 *   buyers        g-buyers/g-sales  a request, pay directly, confirm
 * Needs copy.js, common.js, engine.js, shots.js, ../real/shots/taps.js and real.js first.
 */
/* eslint-disable */
(function () {
const { realShot, tap, scrolled } = window.REAL;
const T = tap;
const BARS = [57, 66];      // the app's top bar and bottom menu, in units
const STILL = [[0, 1, 180, 320]];

/**
 * Frames from [time, 'folder/still', options]. `scroll: true` slides the
 * still in by exactly how far the page scrolled since the frame before (same
 * folder), keeping the bars still; if it did not scroll, it cross-fades.
 */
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

// ── 1 · Your life ──
const life = () => shot({
  dur: 9, title: 'life', step: 1, land: 'life1',
  captions: [[0.2, 4.6, 'life1'], [4.8, 9, 'life2']],
  frames: [[0, 'g-life/a'], [1.7, 'g-life/b'], [2.8, 'g-life/c'], [4.1, 'g-life/d', { scroll: true }], [5.3, 'g-life/e', { scroll: true }], [6.5, 'g-life/f', { scroll: true }], [7.8, 'g-life/g', { slide: 'left' }]],
  hand: [[0.7, 250, 330], [1.3, ...T('g-life', 'photo'), true, 'camera'], [2.3, ...T('g-life', 'box'), true, 'type'], [3.7, ...T('g-life', 'post'), true, 'post'], [6.0, ...T('g-life', 'comments'), true, 'comments'], [7.3, 260, 560]],
  cam: [[0, 1, 180, 320], [9, 1.03, 180, 320]],
});

// ── 2 · Feeds ──
const feedScroll = () => shot({
  dur: 10, title: 'feeds', step: 2,
  captions: [[0.2, 4.6, 'scroll1'], [4.7, 10, 'scroll2R']],
  frames: [[0, 'g-scroll/a'], [1.3, 'g-scroll/b', { scroll: true, fade: 1.0 }], [3.9, 'g-scroll/c']],
  hand: [[0.4, 260, 540], [0.9, 260, 540, false, 'scroll'], [2.5, 260, 300], [3.5, ...T('g-scroll', 'photo'), true, 'openPhoto'], [4.6, 280, 560]],
  cam: [[0, 1, 180, 320], [5.0, 1, 180, 320], [6.4, 1.1, 180, 320], [10, 1.12, 180, 320]],
});

const friendBiz = () => shot({
  dur: 10, title: 'feeds', step: 2,
  captions: [[0.2, 3.9, 'peek1'], [4.0, 10, 'peek2']],
  frames: [[0, 'g-peek/a'], [1.5, 'g-peek/b'], [4.6, 'g-peek/c'], [8.0, 'g-peek/d']],
  hand: [[0.6, 250, 400], [1.2, ...T('g-peek', 'peek'), true, 'peek'], [4.2, ...T('g-peek', 'switch'), true, 'switchBiz'], [5.6, 260, 380], [7.6, ...T('g-peek', 'close'), true, 'close'], [8.5, 260, 520]],
});

const bizFeed = () => shot({
  dur: 8, title: 'feeds', step: 2, land: 'bizL',
  captions: [[0.2, 4.4, 'biz1'], [4.5, 8, 'biz2']],
  frames: [[0, 'g-biz/a'], [1.6, 'g-biz/b'], [5.6, 'g-biz/c', { scroll: true, fade: 1.0 }]],
  hand: [[0.4, 260, 520], [1.1, ...T('g-biz', 'biz'), true, 'bizTab'], [2.2, 280, 520], [5.0, 260, 520, false, 'scroll'], [6.6, 260, 300]],
});

// ── 3 · Find: hotels near you; their website; book ──
const searchNear = () => shot({
  dur: 12, title: 'find', step: 3, land: 'nearL',
  captions: [[0.2, 4.4, 'near1'], [4.5, 12, 'near2R']],
  frames: [[0, 'g-search/a'], [1.2, 'g-search/b'], [2.4, 'g-search/c'], [4.0, 'g-search/d'], [5.1, 'g-search/e'], [7.6, 'g-search/f']],
  hand: [[0.4, 250, 520], [0.8, ...T('g-search', 'search'), true, 'search'], [1.7, ...T('g-search', 'input'), true, 'type'], [3.6, ...T('g-search', 'tab'), true, 'tabBiz'], [4.7, ...T('g-search', 'filters'), true, 'filters'], [5.6, ...T('g-search', 'near'), true, 'nearest'], [7.2, ...T('g-search', 'filters'), true], [8.4, 260, 560]],
  cam: [[0, 1, 180, 320], [8.2, 1, 180, 320], [9.4, 1.08, 180, 300], [12, 1.08, 180, 300]],
});

const compareHotels = () => shot({
  dur: 14, title: 'find', step: 3, land: 'cmpL',
  captions: [[0.2, 3.0, 'cmp1R'], [3.1, 6.4, 'cmp2R'], [6.5, 9.9, 'cmp3'], [10.0, 14, 'cmp4']],
  frames: [[0, 'g-hotel/a'], [3.0, 'g-hotel/b', { scroll: true, fade: 1.0, pin: [0, 0] }], [6.8, 'g-hotel/c'], [7.9, 'g-hotel/d'], [9.3, 'g-hotel/e'], [10.4, 'g-hotel/f', { slide: 'left' }], [11.9, 'g-hotel/g', { slide: 'left' }]],
  hand: [[0.4, 260, 560], [2.4, 260, 500, false, 'scroll'], [4.4, 250, 420], [6.3, ...T('g-hotel', 'book'), true, 'checkAvail'], [8.7, ...T('g-hotel', 'send'), true, 'send'], [11.4, ...T('g-hotel', 'conv'), true, 'openChat'], [12.4, 270, 560]],
});

// ── 4 · Start your website ──
const start = () => shot({
  dur: 7, title: 'start', step: 4, land: 'start1',
  captions: [[0.2, 2.4, 'start1'], [2.5, 4.0, 'start2'], [4.1, 7, 'start3']],
  frames: [[0, 'g-start/a'], [2.2, 'g-start/b'], [3.9, 'g-start/c']],
  hand: [[0.6, 250, 400], [1.4, ...T('g-start', 'go'), true, 'banner'], [3.3, ...T('g-start', 'cat'), true, 'category'], [5.0, 250, 470], [6.2, ...T('g-start', 'tpl'), false, 'template']],
});

const pathA = () => shot({
  dur: 5, title: 'start', step: 4, land: 'pathA1',
  captions: [[0.2, 5, 'pathA1']],
  frames: [[0, 'g-pathA/a'], [1.9, 'g-pathA/b'], [3.5, 'g-pathA/c', { fade: 0.8 }]],
  hand: [[0.3, 200, 430], [1.4, ...T('g-pathA', 'go'), true, 'customize'], [2.6, 260, 500, false, 'scroll'], [3.8, 260, 360]],
});

const pathB = () => shot({
  dur: 6, title: 'start', step: 4, land: 'pathB1',
  captions: [[0.2, 6, 'pathB1']],
  frames: [[0, 'g-start/c'], [1.0, 'g-studio/b'], [2.4, 'g-studio/c'], [3.9, 'g-studio/d']],
  hand: [[0.2, 200, 520], [0.6, ...T('g-start', 'scratch'), true, 'scratch'], [1.6, 240, 560, false, 'scroll'], [3.5, ...T('g-studio', 'addHours'), true, 'plus'], [4.8, 260, 610]],
});

// ── 5 · Fill it in ──
const fill = () => shot({
  dur: 19.5, title: 'fill', step: 5, land: 'fillL',
  captions: [[0.2, 4.9, 'fill1'], [5.0, 8.3, 'fill2'], [8.4, 11.9, 'fill3'], [12.0, 15.2, 'fill4'], [15.3, 19.5, 'fill5R']],
  frames: [[0, 'g-studio/e'], [2.3, 'g-studio/f'], [5.0, 'g-studio/g'], [6.1, 'g-studio/h'], [7.4, 'g-studio/i'], [8.5, 'g-studio/j'], [9.9, 'g-studio/k'], [12.0, 'g-studio/l'], [13.7, 'g-studio/m'], [15.3, 'g-studio/n'], [16.8, 'g-studio/o']],
  hand: [[1.0, 240, 360], [1.6, ...T('g-studio', 'addPhoto'), true, 'addPhoto'], [3.4, 250, 470], [5.6, ...T('g-studio', 'name'), true, 'type'], [9.4, ...T('g-studio', 'link'), true, 'link'], [12.7, ...T('g-studio', 'useHours'), true, 'days'], [13.4, ...T('g-studio', 'sunday'), true], [16.3, ...T('g-studio', 'addItem'), true, 'addItem'], [18.0, 260, 560]],
});

// ── 6 · Make it yours ──
const style = () => shot({
  dur: 8, title: 'style', step: 6, land: 'style2',
  captions: [[0.2, 3.9, 'style1'], [4.0, 8, 'style2']],
  frames: [[0, 'g-studio/p'], [1.3, 'g-studio/q'], [2.4, 'g-studio/r'], [3.4, 'g-studio/s'], [4.6, 'g-studio/devices', { fade: 0.6 }]],
  hand: [[0.5, 220, 520], [1.0, ...T('g-studio', 'style'), true, 'style'], [2.1, ...T('g-studio', 'green'), true, 'colour'], [3.2, 240, 520], [5.4, 300, 620, false, 'screens'], [6.6, 320, 640]],
  cam: [[0, 1, 180, 320], [4.6, 1, 180, 320], [5.6, 1.06, 180, 320], [8, 1.06, 180, 320]],
});

// ── 7 · Publish ──
const publish = () => shot({
  dur: 5, title: 'publish', step: 7, land: 'pub1',
  captions: [[0.3, 5, 'pub1']],
  frames: [[0, 'g-studio/s'], [1.5, 'g-studio/w'], [3.4, 'g-studio/x', { fade: 0.6 }]],
  hand: [[0.5, 240, 300], [1.1, ...T('g-studio', 'publish'), true, 'publish'], [1.9, 280, 300]],
});

const feed = () => shot({
  dur: 7, title: 'publish', step: 7, land: 'feed1',
  captions: [[0.2, 4.0, 'feed1'], [4.1, 7, 'feed2R']],
  frames: [[0, 'g-feed/a'], [1.2, 'g-feed/b', { scroll: true, fade: 1.0 }], [4.3, 'g-qr/b', { slide: 'left' }]],
  hand: [[0.4, 260, 520], [0.8, 260, 520, false, 'scroll'], [2.4, 260, 330], [5.3, 220, 520]],
  cam: [[0, 1, 180, 320], [4.6, 1, 180, 320], [5.6, 1.1, 180, 300], [7, 1.1, 180, 300]],
});

// ── 8 · Customers come to you ──
const buyers = () => shot({
  dur: 10, title: 'buyers', step: 8, land: 'buy2',
  captions: [[0.2, 4.5, 'buy1'], [4.6, 7.4, 'buy2'], [7.5, 10, 'buy3']],
  frames: [[0, 'g-buyers/a'], [1.4, 'g-buyers/b'], [2.6, 'g-buyers/d'], [3.9, 'g-buyers/e'], [4.7, 'g-sales/a', { slide: 'left' }], [5.4, 'g-sales/b'], [6.2, 'g-sales/c'], [7.0, 'g-sales/d'], [8.2, 'g-sales/e']],
  hand: [[0.4, 220, 520], [1.0, ...T('g-buyers', 'buy'), true, 'buy'], [2.2, ...T('g-buyers', 'continue'), true, 'continue'], [3.5, ...T('g-buyers', 'send'), true, 'sendRequest'], [5.9, ...T('g-sales', 'price'), true, 'setPrice'], [7.8, ...T('g-sales', 'paid'), true, 'paid'], [8.8, 260, 560]],
});

window.REAL_GUIDE = { life, feedScroll, friendBiz, bizFeed, searchNear, compareHotels, start, pathA, pathB, fill, style, publish, feed, buyers };
})();

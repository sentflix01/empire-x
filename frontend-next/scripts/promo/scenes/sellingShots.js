/*
 * Feature clip "Selling tools" (selling.html, 22 Dec 2026), about 55 s:
 * Abebe (Abebe Store) adds products by barcode, gets a low-stock alert,
 * makes a coupon a customer uses at checkout, and reads his week's numbers.
 *
 * Every screen is the real app (scripts/promo/real/capture-selling.mjs, demo
 * data from real/seed.mjs plus a week of demo orders); every tap is where
 * the capture tapped. The capture computer has no camera, so the barcode is
 * typed ("Type the number", the app's own fallback); the caption says both.
 *
 *   scan     f-scan    Type the number, a new product (name, price, +), Teff +1, Save all
 *   stock    f-stock   Honey's stock to 4, the Low stock notification, Inventory
 *   coupon   f-coupon  New coupon TEFF10, 10 %
 *   use      f-use     Kebede: Buy now, the code, Apply, 45 ETB off
 *   stats    f-stats   Business Analytics: revenue, orders, the week's sales
 *   plans    f-stats   one line: free to start, plans from 100 ETB a month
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
const F = (folder) => (name) => T(folder, name);
const SC = F('f-scan'), ST = F('f-stock'), CO = F('f-coupon'), US = F('f-use');

const hook = () => shot({
  dur: 3, hook: 'selling',
  frames: [[0, 'f-stats/a']],
  cam: [[0, 1.08, 180, 300], [3, 1, 180, 320]],
});

const scan = () => shot({
  dur: 15, title: 'fScan', step: 1,
  captions: [[0.2, 3.4, 'fa'], [3.5, 7.0, 'fb'], [7.1, 9.2, 'fc'], [9.3, 12.6, 'fd'], [12.7, 15, 'fe']],
  frames: [[0, 'f-scan/a'], [1.0, 'f-scan/code1'], [1.8, 'f-scan/code2'], [2.8, 'f-scan/b', { scroll: true }],
    [3.8, 'f-scan/name1'], [4.6, 'f-scan/name2'], [5.6, 'f-scan/price1'], [7.6, 'f-scan/c'],
    [9.6, 'f-scan/teff1', { scroll: true }], [11.0, 'f-scan/c2'], [13.2, 'f-scan/d']],
  hand: [[0.5, ...SC('type'), true, 'bNumber'], [2.3, ...SC('find'), true, 'bFind'], [3.9, ...SC('name'), true, 'bType'],
    [5.2, ...SC('price'), true, 'bPrice'], [6.6, ...SC('more'), true, 'bMore'], [7.0, ...SC('more'), true], [7.3, ...SC('more'), true],
    [9.4, ...SC('code2'), true, 'bType'], [10.6, ...SC('find2'), true], [12.8, ...SC('save'), true, 'bSave'], [14.4, 270, 560]],
});

const stock = () => shot({
  dur: 11, title: 'fStock', step: 2,
  captions: [[0.2, 4.0, 'ff'], [4.1, 7.4, 'fg'], [7.5, 11, 'fh']],
  frames: [[0, 'f-stock/a'], [1.2, 'f-stock/stock1'], [2.4, 'f-stock/b', { scroll: true }], [4.2, 'f-stock/c', { push: true }],
    [7.4, 'f-stock/d', { push: true }], [9.0, 'f-stock/e', { scroll: true }]],
  hand: [[0.6, ...ST('stock'), true, 'bStock'], [3.4, ...ST('update'), true, 'bUpdate'], [10.4, 270, 560]],
});

const coupon = () => shot({
  dur: 7, title: 'fCoupon', step: 3,
  captions: [[0.2, 7, 'fi']],
  frames: [[0, 'f-coupon/a'], [1.2, 'f-coupon/code1'], [1.9, 'f-coupon/code2'], [2.8, 'f-coupon/value1'], [3.8, 'f-coupon/b'], [5.0, 'f-coupon/c']],
  hand: [[0.5, ...CO('new'), true, 'bNewCoupon'], [1.5, ...CO('code'), true, 'bType'], [2.5, ...CO('value'), true],
    [4.4, ...CO('create'), true, 'bCreate'], [6.4, 270, 560]],
});

const use = () => shot({
  dur: 8, title: 'fCoupon', step: 3,
  captions: [[0.2, 4.6, 'fj'], [4.7, 8, 'fk']],
  frames: [[0, 'f-use/a'], [1.0, 'f-use/a2', { scroll: true }], [2.2, 'f-use/b', { sheet: 40 }], [3.4, 'f-use/code1'], [5.0, 'f-use/c']],
  hand: [[1.6, ...US('buy'), true, 'bBuy'], [3.0, ...US('code'), true, 'bType'], [4.4, ...US('apply'), true, 'bApply'], [7.4, 270, 560]],
});

const stats = () => shot({
  dur: 10, title: 'fStats', step: 4,
  captions: [[0.2, 3.6, 'fl'], [3.7, 6.6, 'fm'], [6.7, 10, 'fn']],
  frames: [[0, 'f-stats/a'], [3.6, 'f-stats/b', { scroll: true }]],
  hand: [[2.8, 270, 520, false, 'scroll']],
  cam: [[0, 1, 180, 320], [3.0, 1.12, 180, 360], [3.6, 1, 180, 320]],
});

const endCard = () => shot({
  dur: 4.5, endCard: 'selling',
  frames: [[0, 'f-stats/a']],
});

window.SELLING_SHOTS = { hook, scan, stock, coupon, use, stats, endCard };
})();

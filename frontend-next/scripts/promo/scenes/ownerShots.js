/*
 * Audience video 2, "For business owners" (owner.html, 14 Dec 2026). Abebe
 * learns what a template is (a ready stack of parts), builds his store's
 * website from scratch, publishes it, changes the live site with no code
 * (edit, add, move, delete, Update), adds a second business (Abebe Café)
 * with a menu website, switches between the two, and sells.
 *
 * Every screen is the real app (scripts/promo/real/capture-owner.mjs, demo
 * data from real/seed.mjs); every tap is where the capture tapped.
 *
 *   templates  o-tpl     Build website, category, 30 templates, one opened, Customize
 *   parts      o-tpl     the template's parts (Sections), the preview
 *   scratch    o-build   from scratch: six parts, add hours, pay, map, video
 *   fill       o-build   name, line, three things with prices, days open, a video link
 *   publish    o-build   colour, Publish, the checklist, live
 *   visitors   o-build   the whole page; phone, tablet and computer
 *   change     o-edit    Edit the live site: a price, Today's offer
 *   arrange    o-edit    move it up, delete the map, Update
 *   changed    o-edit    the live page with the change
 *   second     o-second  Add: Abebe Café (logo, name, kind, phone, pin), Create
 *   menu       o-cafe    pick the café, Build, Food & Beverage, scratch, three dishes
 *   cafeLive   o-cafe    Publish, which business, the checklist, live
 *   switcher   o-switch  switch businesses; both in the Business feed
 *   order      o-buy     a customer orders
 *   sell       o-sell    the notification, the price, the payment received
 *   finale
 *
 * v2 (21 Dec 2026) replaces steps 1-5 with the builder as it is now, every
 * change made on the Live preview (o2-tpl, o2-build, o2-edit):
 *   pick       o2-tpl    Build website, category, the template cards' tabs, Customize
 *   onPage     o2-build  tap the name, the line, prices, an item's name and line
 *   trim       o2-build  delete an item; his own photos (samples block Publish)
 *   addPart    o2-build  Add a section below → Video, its heading and link
 *   details    o2-build  his address, phone, email, WhatsApp, opening hours
 *   removePart o2-build  remove Delivery options
 *   publish2   o2-build  colour, Publish, the checklist, live
 *   visitors2  o2-build  the whole page; phone, tablet and computer
 *   change2    o2-edit   Edit: a new price, item Settings → Sold out
 *   arrange2   o2-edit   Today's offer added and typed, Video moved up, Update
 *   changed2   o2-edit   the live page with the changes
 * plus hook and endCard. owner.html lists the v2 order.
 * Needs copy.js, common.js, engine.js, ../real/shots/taps.js and real.js first.
 */
/* eslint-disable */
(function () {
const { realShot, tap: T, scrolled } = window.REAL;
const BARS = [57, 66];
const STILL = [[0, 1, 180, 320]];
const H = (folder, name) => (window.REAL_TAPS || {})[folder][`${name}:height`];
/** frames as in guideReal.js: `scroll: true` slides by how far the page scrolled. */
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
const EDIT_TAB = [180, 619];   // the Studio's Edit tab (same place as o-build "edit")

// ── 1 · What is a template? ──
const templates = () => shot({
  dur: 15, title: 'v2Tpl', step: 1,
  captions: [[0.2, 3.0, 'v2a'], [3.1, 7.2, 'v2b'], [7.3, 11.0, 'v2c'], [11.1, 15, 'v2d']],
  frames: [[0, 'o-tpl/a'], [1.5, 'o-tpl/b', { push: true }], [3.2, 'o-tpl/c', { push: true }], [4.6, 'o-tpl/c2', { scroll: true }],
    [6.0, 'o-tpl/c3', { scroll: true }], [7.4, 'o-tpl/d0', { scroll: true }], [9.0, 'o-tpl/d', { push: true }], [11.4, 'o-tpl/e', { push: true }]],
  hand: [[0.8, ...T('o-tpl', 'build'), true, 'v1Build'], [2.6, ...T('o-tpl', 'cat'), true, 'category'], [3.9, 270, 520, false, 'scroll'],
    [8.4, ...T('o-tpl', 'tpl'), true, 'v2Template'], [10.7, ...T('o-tpl', 'go'), true, 'v2Customize'], [13.6, 270, 580]],
});
const parts = () => shot({
  dur: 11, title: 'v2Tpl', step: 1,
  captions: [[0.2, 4.2, 'v2e'], [4.3, 7.6, 'v2f'], [7.7, 11, 'v2g']],
  frames: [[0, 'o-tpl/e'], [1.2, 'o-tpl/f', { sheet: 200 }], [4.6, 'o-tpl/g'], [8.0, 'o-tpl/h']],
  hand: [[0.6, ...T('o-tpl', 'sections'), true, 'v1Sections'], [3.8, 250, 520, false, 'scroll'], [7.4, ...T('o-tpl', 'preview'), true, 'preview'], [9.6, 270, 560]],
  cam: [[0, 1, 180, 320], [1.6, 1.2, 180, 470], [7.2, 1.2, 180, 470], [8.2, 1, 180, 320]],
});

// ── 2 · Build from scratch ──
const scratch = () => shot({
  dur: 14, title: 'v2Build', step: 2,
  captions: [[0.2, 3.0, 'v2h'], [3.1, 6.4, 'v2i'], [6.5, 14, 'v2j']],
  frames: [[0, 'o-build/a'], [1.4, 'o-build/b', { push: true }], [3.2, 'o-build/c', { sheet: 200 }],
    [4.8, 'o-build/p10'], [5.8, 'o-build/p1'], [6.8, 'o-build/p20'], [7.8, 'o-build/p2'], [8.8, 'o-build/p30'], [9.8, 'o-build/p3'], [10.8, 'o-build/p40'], [11.8, 'o-build/p4']],
  hand: [[0.7, ...T('o-build', 'scratch'), true, 'scratch'], [2.6, ...T('o-build', 'sections'), true, 'v1Sections'],
    [4.2, ...T('o-build', 'findp1'), true, 'type'], [5.3, ...T('o-build', 'addp1'), true, 'v2Add'],
    [6.3, ...T('o-build', 'findp2'), true], [7.3, ...T('o-build', 'addp2'), true, 'v2Add'],
    [8.3, ...T('o-build', 'findp3'), true], [9.3, ...T('o-build', 'addp3'), true, 'v2Add'],
    [10.3, ...T('o-build', 'findp4'), true], [11.3, ...T('o-build', 'addp4'), true, 'v2Add'], [13, 270, 560]],
  cam: [[0, 1, 180, 320], [3.6, 1, 180, 320], [4.4, 1.15, 180, 470], [12.6, 1.15, 180, 470], [13.6, 1, 180, 320]],
});
const fill = () => shot({
  dur: 18, title: 'v2Fill', step: 3,
  captions: [[0.2, 5.4, 'v2k'], [5.5, 11.6, 'v2l'], [11.7, 14.8, 'v2m'], [14.9, 18, 'v2n']],
  frames: [[0, 'o-build/p4'], [1.0, 'o-build/e0'], [2.2, 'o-build/e1'], [2.7, 'o-build/e2'], [3.8, 'o-build/f1'], [4.3, 'o-build/f2'],
    [5.6, 'o-build/g10'], [6.6, 'o-build/g1'], [7.6, 'o-build/g20'], [8.6, 'o-build/g2'], [9.6, 'o-build/g30'], [10.6, 'o-build/g3'],
    [11.8, 'o-build/h0'], [12.8, 'o-build/h1'], [13.6, 'o-build/h'], [15.0, 'o-build/i0'], [16.4, 'o-build/i']],
  hand: [[0.5, ...T('o-build', 'edit'), true, 'v1EditTab'], [1.7, ...T('o-build', 'name'), true, 'type'], [3.4, ...T('o-build', 'line'), true, 'type'],
    [6.1, ...T('o-build', 'item1'), true, 'addItem'], [8.1, ...T('o-build', 'item2'), true, 'addItem'], [10.1, ...T('o-build', 'item3'), true, 'addItem'],
    [12.3, ...T('o-build', 'hours'), true, 'v2Hours'], [13.2, ...T('o-build', 'sunday'), true, 'days'], [15.6, ...T('o-build', 'video'), true, 'link'], [17.4, 270, 580]],
  cam: [[0, 1, 180, 320], [1.0, 1.15, 180, 440], [17, 1.15, 180, 440], [18, 1, 180, 320]],
});
const publish = () => shot({
  dur: 16, title: 'v2Pub', step: 4,
  captions: [[0.2, 5.6, 'v2o'], [5.7, 12.4, 'v2p'], [12.5, 16, 'v2q']],
  frames: [[0, 'o-build/i'], [1.0, 'o-build/j'], [3.0, 'o-build/k', { sheet: 300 }], [4.4, 'o-build/l'], [5.8, 'o-build/m'],
    [7.4, 'o-build/n1', { sheet: 40 }], [10.6, 'o-build/n2'], [12.4, 'o-build/o', { push: true }]],
  hand: [[0.5, ...T('o-build', 'preview'), true, 'preview'], [2.4, ...T('o-build', 'style'), true, 'colour'], [3.9, ...T('o-build', 'green'), true],
    [6.8, ...T('o-build', 'publish'), true, 'publish'], [8.2, ...T('o-build', 'nt1'), true, 'v1Tick'], [8.9, ...T('o-build', 'nt2'), true], [9.6, ...T('o-build', 'nt3'), true],
    [11.8, ...T('o-build', 'nok'), true, 'v1Accept'], [14, 270, 580]],
});
const visitors = () => shot({
  dur: 12, title: 'v2Pub', step: 4,
  captions: [[0.2, 8.5, 'v2r'], [8.6, 12, 'v2s']],
  frames: [[0, 'o-build/x'], [1.0, 'o-build/site', { pan: [1.4, 8.0, 0, H('o-build', 'site') - 640] }], [8.6, 'o-build/devices']],
  hand: [[0.8, 270, 520, false, 'scroll'], [8.0, 280, 470]],
  cam: [[0, 1, 180, 320], [8.6, 1, 180, 320], [12, 1.06, 180, 330]],
});

// ── 5 · Change it any time ──
const change = () => shot({
  dur: 14, title: 'v2Change', step: 5,
  captions: [[0.2, 5.2, 'v2t'], [5.3, 9.0, 'v2u'], [9.1, 14, 'v2v']],
  frames: [[0, 'o-edit/a'], [1.4, 'o-edit/b', { push: true }], [3.0, 'o-edit/b1'], [3.8, 'o-edit/b2'], [5.6, 'o-edit/c', { sheet: 200 }],
    [6.8, 'o-edit/d0'], [8.0, 'o-edit/d'], [9.2, 'o-edit/e0'], [10.4, 'o-edit/e1'], [11.0, 'o-edit/e2'], [11.6, 'o-edit/e3']],
  hand: [[0.8, ...T('o-edit', 'edit'), true, 'v1Edit'], [2.5, ...T('o-edit', 'price'), true, 'v2Price'], [5.0, ...T('o-edit', 'sections'), true, 'v1Sections'],
    [6.4, ...T('o-edit', 'findd'), true, 'type'], [7.5, ...T('o-edit', 'addd'), true, 'v2Add'], [8.7, ...EDIT_TAB, true, 'v1EditTab'],
    [9.9, ...T('o-edit', 'offer'), true, 'type'], [13, 270, 580]],
  cam: [[0, 1, 180, 320], [2.2, 1.15, 180, 420], [4.6, 1.15, 180, 420], [5.4, 1, 180, 320], [9.4, 1.15, 180, 400], [13.4, 1.15, 180, 400], [14, 1, 180, 320]],
});
const arrange = () => shot({
  dur: 14, title: 'v2Change', step: 5,
  captions: [[0.2, 5.6, 'v2w'], [5.7, 8.8, 'v2x'], [8.9, 14, 'v2y']],
  frames: [[0, 'o-edit/e3'], [1.2, 'o-edit/f0', { sheet: 200 }], [2.6, 'o-edit/f1'], [3.6, 'o-edit/f2'], [4.6, 'o-edit/f3'], [6.0, 'o-edit/g0'], [7.4, 'o-edit/g'],
    [9.0, 'o-edit/h'], [10.6, 'o-edit/i1', { sheet: 40 }], [11.8, 'o-edit/i2'], [13.0, 'o-edit/j', { push: true }]],
  hand: [[0.6, ...T('o-edit', 'sections2'), true, 'v1Sections'], [2.1, ...T('o-edit', 'up1'), true, 'v2Up'], [3.1, ...T('o-edit', 'up2'), true], [4.1, ...T('o-edit', 'up3'), true],
    [6.9, ...T('o-edit', 'del'), true, 'bDelete'], [8.4, ...T('o-edit', 'preview'), true, 'preview'], [10.1, ...T('o-edit', 'update'), true, 'bUpdate'],
    [11.2, ...T('o-edit', 'it1'), true, 'v1Tick'], [12.6, ...T('o-edit', 'iok'), true, 'v1Accept'], [13.6, 270, 580]],
  cam: [[0, 1, 180, 320], [1.6, 1.15, 220, 440], [8.4, 1.15, 220, 440], [9.2, 1, 180, 320]],
});
const changed = () => shot({
  dur: 8, title: 'v2Change', step: 5,
  captions: [[0.2, 8, 'v2z']],
  frames: [[0, 'o-edit/j'], [1.0, 'o-edit/site', { pan: [1.4, 7.6, 0, H('o-edit', 'site') - 640] }]],
  hand: [[0.8, 270, 520, false, 'scroll'], [7.4, 280, 470]],
});

// ── 6 · A second business ──
const second = () => shot({
  dur: 16, title: 'v2Second', step: 6,
  captions: [[0.2, 3.0, 'v2aa'], [3.1, 11.6, 'v2ab'], [11.7, 16, 'v2ac']],
  frames: [[0, 'o-second/a'], [1.4, 'o-second/b', { push: true }], [3.2, 'o-second/c'], [4.8, 'o-second/d', { scroll: true }],
    [6.6, 'o-second/e', { scroll: true }], [8.2, 'o-second/f'], [10.0, 'o-second/g', { scroll: true }], [12.4, 'o-second/h', { push: true }]],
  hand: [[0.8, ...T('o-second', 'add'), true, 'v1AddBiz'], [2.2, ...T('o-second', 'logo'), true, 'v1Logo'], [2.8, ...T('o-second', 'cover'), true, 'v1Cover'],
    [4.2, ...T('o-second', 'name'), true, 'type'], [6.0, ...T('o-second', 'type'), true, 'v2Cafe'], [7.6, ...T('o-second', 'pick'), true, 'v2PickCafe'],
    [9.0, ...T('o-second', 'phone'), true, 'type'], [9.6, ...T('o-second', 'pin'), true, 'v1Pin'], [11.8, ...T('o-second', 'create'), true, 'v1CreateBiz'], [14, 270, 580]],
});
const menu = () => shot({
  dur: 17, title: 'v2Second', step: 6,
  captions: [[0.2, 4.0, 'v2ad'], [4.1, 8.2, 'v2ae'], [8.3, 17, 'v2af']],
  frames: [[0, 'o-cafe/a'], [1.4, 'o-cafe/b'], [2.6, 'o-cafe/c', { scroll: true }], [4.0, 'o-cafe/d', { push: true }], [5.4, 'o-cafe/e', { push: true }],
    [6.8, 'o-cafe/f', { push: true }], [8.4, 'o-cafe/g', { sheet: 200 }], [10.0, 'o-cafe/h'],
    [11.0, 'o-cafe/i10'], [12.2, 'o-cafe/i1'], [13.0, 'o-cafe/i20'], [14.0, 'o-cafe/i2'], [14.6, 'o-cafe/i30'], [15.6, 'o-cafe/i3']],
  hand: [[0.7, ...T('o-cafe', 'chip'), true, 'v2CafeChip'], [3.4, ...T('o-cafe', 'build'), true, 'v1Build'], [4.8, ...T('o-cafe', 'cat'), true, 'category'],
    [6.2, ...T('o-cafe', 'scratch'), true, 'scratch'], [7.8, ...T('o-cafe', 'sections'), true, 'v1Sections'], [9.4, ...T('o-cafe', 'edit'), true, 'v1EditTab'],
    [11.5, ...T('o-cafe', 'dish1'), true, 'v2Dish'], [13.4, ...T('o-cafe', 'dish2'), true], [15.0, ...T('o-cafe', 'dish3'), true], [16.6, 270, 580]],
});
const cafeLive = () => shot({
  dur: 13, title: 'v2Second', step: 6,
  captions: [[0.2, 2.4, 'v2ag'], [2.5, 5.0, 'v2ah'], [5.1, 10.2, 'v2ai'], [10.3, 13, 'v2aj']],
  frames: [[0, 'o-cafe/i3'], [1.0, 'o-cafe/j'], [2.6, 'o-cafe/k0', { sheet: 40 }], [4.4, 'o-cafe/k1'], [7.8, 'o-cafe/k2'], [10.4, 'o-cafe/l', { push: true }]],
  hand: [[0.5, ...T('o-cafe', 'preview'), true, 'preview'], [2.0, ...T('o-cafe', 'publish'), true, 'publish'], [3.4, ...T('o-cafe', 'which'), true, 'v2Which'],
    [4.0, ...T('o-cafe', 'whichOk'), true], [5.2, ...T('o-cafe', 'kt1'), true, 'v1Tick'], [5.8, ...T('o-cafe', 'kt2'), true], [6.4, ...T('o-cafe', 'kt3'), true],
    [7.0, ...T('o-cafe', 'kt4'), true], [8.4, ...T('o-cafe', 'kt5'), true], [9.8, ...T('o-cafe', 'kok'), true, 'v1Accept'], [12, 270, 580]],
});
const switcher = () => shot({
  dur: 14, title: 'v2Second', step: 6,
  captions: [[0.2, 4.4, 'v2ak'], [4.5, 14, 'v2al']],
  frames: [[0, 'o-switch/a'], [1.4, 'o-switch/b'], [3.0, 'o-switch/c'], [4.8, 'o-switch/d', { push: true }], [6.4, 'o-switch/e'],
    [8.4, 'o-switch/f', { scroll: true }], [10.4, 'o-switch/g', { scroll: true }]],
  hand: [[0.8, ...T('o-switch', 'store'), true, 'v2Store'], [2.4, ...T('o-switch', 'cafe'), true, 'v2CafeChip'], [5.8, ...T('o-switch', 'newest'), true, 'v1Newest'],
    [7.6, 270, 520, false, 'scroll'], [13, 270, 470]],
});

// ── 7 · Sell ──
const order = () => shot({
  dur: 11, title: 'v2Sell', step: 7,
  captions: [[0.2, 6.0, 'v2am'], [6.1, 11, 'v2an']],
  frames: [[0, 'o-buy/a'], [1.4, 'o-buy/b', { sheet: 120 }], [3.2, 'o-buy/c'], [6.0, 'o-buy/d']],
  hand: [[0.8, ...T('o-buy', 'buy'), true, 'buy'], [2.6, ...T('o-buy', 'continue'), true, 'continue'], [5.2, ...T('o-buy', 'send'), true, 'sendRequest'], [7.6, 270, 560]],
});
const sell = () => shot({
  dur: 15, title: 'v2Sell', step: 7,
  captions: [[0.2, 4.0, 'v2ao'], [4.1, 10.2, 'v2ap'], [10.3, 15, 'v2aq']],
  frames: [[0, 'o-sell/a'], [1.4, 'o-sell/b', { push: true }], [3.0, 'o-sell/c0', { push: true }], [4.2, 'o-sell/c'], [5.6, 'o-sell/d0', { scroll: true }],
    [6.8, 'o-sell/d'], [8.4, 'o-sell/e'], [10.4, 'o-sell/f'], [12.2, 'o-sell/g']],
  hand: [[0.8, ...T('o-sell', 'bell'), true, 'bell'], [3.6, ...T('o-sell', 'sales'), true, 'v2Sales'], [6.2, ...T('o-sell', 'priceBox'), true, 'setPrice'],
    [7.8, ...T('o-sell', 'price'), true, 'v2Confirm'], [11.6, ...T('o-sell', 'paid'), true, 'paid'], [13.6, 270, 580]],
  cam: [[0, 1, 180, 320], [5.8, 1, 180, 320], [6.6, 1.15, 160, 420], [13, 1.15, 160, 420], [14, 1, 180, 320]],
});
const finale = () => shot({
  dur: 7, title: 'v2End', step: 0,
  captions: [[0.2, 3.6, 'v2ar'], [3.7, 7, 'v2as']],
  frames: [[0, 'o-build/devices'], [3.0, 'o-switch/f']],
  cam: [[0, 1, 180, 320], [7, 1.06, 180, 300]],
});

// ── v2 (21 Dec 2026): the builder part, recorded on the Live preview ──
// (capture-owner.mjs o2-tpl, o2-build, o2-edit). The v1 shots above stay for
// the v1 render. Step numbers are set in owner.html.
const P = (name) => T('o2-build', name);
const E = (name) => T('o2-edit', name);
const pick = () => shot({
  dur: 16, title: 'v2Pick', step: 1,
  captions: [[0.2, 2.8, 'v2a'], [2.9, 7.0, 'v2n1'], [7.1, 12.2, 'v2c'], [12.3, 16, 'v2d']],
  frames: [[0, 'o2-tpl/a'], [1.5, 'o2-tpl/b', { push: true }], [3.1, 'o2-tpl/c', { push: true }], [4.5, 'o2-tpl/c2', { scroll: true }],
    [5.9, 'o2-tpl/c3', { scroll: true }], [7.3, 'o2-tpl/d0', { push: true }], [8.9, 'o2-tpl/d1'], [10.3, 'o2-tpl/d2'], [12.0, 'o2-tpl/e'], [14.0, 'o2-tpl/f', { push: true }]],
  hand: [[0.8, ...T('o2-tpl', 'build'), true, 'v1Build'], [2.5, ...T('o2-tpl', 'cat'), true, 'category'], [3.9, 270, 520, false, 'scroll'],
    [8.4, ...T('o2-tpl', 'tab1'), true], [9.8, ...T('o2-tpl', 'tab2'), true], [11.5, ...T('o2-tpl', 'tpl'), true, 'v2Template'],
    [13.4, ...T('o2-tpl', 'go'), true, 'v2Customize'], [15.4, 270, 580]],
});
const onPage = () => shot({
  dur: 18, title: 'v2Page', step: 2,
  captions: [[0.2, 3.6, 'v2n2'], [3.7, 7.4, 'v2k'], [7.5, 18, 'v2n3']],
  frames: [[0, 'o2-build/a'], [1.0, 'o2-build/b'], [2.2, 'o2-build/name0'], [3.0, 'o2-build/name1'], [3.6, 'o2-build/name2'],
    [4.6, 'o2-build/line0'], [5.4, 'o2-build/line1'], [6.0, 'o2-build/line2'], [7.0, 'o2-build/c'], [7.8, 'o2-build/d', { push: true }],
    [8.6, 'o2-build/price10'], [9.2, 'o2-build/price11'], [9.6, 'o2-build/price12'], [10.4, 'o2-build/item20'], [11.0, 'o2-build/item21'], [11.6, 'o2-build/item22'],
    [12.4, 'o2-build/desc20'], [13.0, 'o2-build/desc21'], [13.6, 'o2-build/desc22'], [14.4, 'o2-build/price20'], [15.0, 'o2-build/price21'], [15.6, 'o2-build/price22']],
  hand: [[0.6, ...P('hero'), true], [1.8, ...P('name'), true, 'bType'], [4.2, ...P('line'), true, 'type'], [8.2, ...P('price1'), true, 'bPrice'],
    [10.0, ...P('item2'), true, 'type'], [12.0, ...P('desc2'), true], [14.0, ...P('price2'), true], [17.0, 270, 580]],
  cam: [[0, 1, 180, 320], [1.6, 1.2, 180, 250], [7.2, 1.2, 180, 250], [7.8, 1, 180, 320], [8.4, 1.2, 180, 360], [16.6, 1.2, 180, 360], [18, 1, 180, 320]],
});
const trim = () => shot({
  dur: 14, title: 'v2Page', step: 2,
  captions: [[0.2, 4.6, 'v2n4'], [4.7, 14, 'v2n5']],
  frames: [[0, 'o2-build/price22'], [1.0, 'o2-build/e0'], [2.4, 'o2-build/e1', { sheet: 48 }], [3.6, 'o2-build/e'], [4.8, 'o2-build/p10'], [6.0, 'o2-build/p11'],
    [7.0, 'o2-build/p20'], [8.2, 'o2-build/p21'], [9.4, 'o2-build/p30', { push: true }], [10.8, 'o2-build/p31']],
  hand: [[0.6, ...P('delItem'), true, 'bDelete'], [3.0, ...P('delOk'), true], [5.4, ...P('p1'), true, 'bAddPhoto'], [7.6, ...P('p2'), true],
    [10.2, ...P('p3'), true, 'bPhoto'], [12.6, 270, 580]],
  cam: [[0, 1, 180, 320], [4.4, 1, 180, 320], [5.0, 1.15, 180, 360], [9.0, 1.15, 180, 360], [9.6, 1, 180, 320]],
});
const addPart = () => shot({
  dur: 13, title: 'v2Page', step: 2,
  captions: [[0.2, 5.0, 'v2n6'], [5.1, 13, 'v2n']],
  frames: [[0, 'o2-build/p31'], [0.8, 'o2-build/f0', { sheet: 48 }], [2.2, 'o2-build/f1'], [3.4, 'o2-build/g'], [4.4, 'o2-build/vtitle0'], [5.0, 'o2-build/vtitle1'], [5.6, 'o2-build/vtitle2'],
    [6.8, 'o2-build/video0', { push: true }], [8.0, 'o2-build/video1'], [9.6, 'o2-build/h', { push: true }]],
  hand: [[0.4, ...P('fplus'), true, 'bAdd'], [1.8, ...P('fadd'), true, 'v1AddVideo'], [4.0, ...P('vtitle'), true, 'type'], [6.4, ...P('vedit'), true],
    [7.4, ...P('video'), true, 'link'], [11.6, 270, 580]],
  credit: [9.6, 13],
});
const details = () => shot({
  dur: 15, title: 'v2Page', step: 2,
  captions: [[0.2, 8.2, 'v2n7'], [8.3, 15, 'v2n8']],
  frames: [[0, 'o2-build/j0'], [1.2, 'o2-build/loc0'], [1.8, 'o2-build/loc1'], [2.4, 'o2-build/loc2'], [3.4, 'o2-build/tel0'], [4.0, 'o2-build/tel1'], [4.6, 'o2-build/tel2'],
    [5.6, 'o2-build/mail0'], [6.2, 'o2-build/mail1'], [6.8, 'o2-build/mail2'], [8.4, 'o2-build/wa0'], [9.2, 'o2-build/wa1'],
    [10.4, 'o2-build/hours0'], [11.0, 'o2-build/hours1'], [11.6, 'o2-build/hours2'], [12.8, 'o2-build/j']],
  hand: [[0.6, ...P('loc'), true, 'type'], [2.9, ...P('tel'), true], [5.1, ...P('mail'), true], [7.9, ...P('wa'), true], [9.9, ...P('hours'), true], [13.8, 270, 580]],
  cam: [[0, 1, 180, 320], [0.8, 1.15, 180, 300], [14, 1.15, 180, 300], [15, 1, 180, 320]],
});
const removePart = () => shot({
  dur: 7, title: 'v2Page', step: 2,
  captions: [[0.2, 7, 'v2x']],
  frames: [[0, 'o2-build/j'], [0.8, 'o2-build/i0', { push: true }], [2.4, 'o2-build/i1', { sheet: 48 }], [4.0, 'o2-build/i']],
  hand: [[1.8, ...P('remove'), true, 'bDelete'], [3.4, ...P('removeOk'), true], [5.6, 270, 580]],
});
const publish2 = () => shot({
  dur: 14, title: 'v2Pub', step: 3,
  captions: [[0.2, 4.4, 'v2o'], [4.5, 11.0, 'v2p'], [11.1, 14, 'v2q']],
  frames: [[0, 'o2-build/i'], [0.8, 'o2-build/k', { sheet: 48 }], [2.2, 'o2-build/l'], [3.6, 'o2-build/m'],
    [5.0, 'o2-build/n1', { sheet: 40 }], [8.4, 'o2-build/n2'], [10.6, 'o2-build/o', { push: true }]],
  hand: [[0.4, ...P('style'), true, 'colour'], [1.8, ...P('green'), true], [4.4, ...P('publish'), true, 'publish'],
    [6.6, ...P('nt1'), true, 'v1Tick'], [7.4, ...P('nt2'), true], [9.8, ...P('nok'), true, 'v1Accept'], [12.4, 270, 580]],
});
const visitors2 = () => shot({
  dur: 12, title: 'v2Pub', step: 3,
  captions: [[0.2, 8.5, 'v2r'], [8.6, 12, 'v2s']],
  frames: [[0, 'o2-build/x'], [1.0, 'o2-build/site', { pan: [1.4, 8.0, 0, H('o2-build', 'site') - 640] }], [8.6, 'o2-build/devices']],
  hand: [[0.8, 270, 520, false, 'scroll'], [8.0, 280, 470]],
  cam: [[0, 1, 180, 320], [8.6, 1, 180, 320], [12, 1.06, 180, 330]],
});
const change2 = () => shot({
  dur: 15, title: 'v2Change', step: 4,
  captions: [[0.2, 4.0, 'v2n9'], [4.1, 15, 'v2n10']],
  frames: [[0, 'o2-edit/a'], [1.4, 'o2-edit/b0', { push: true }], [2.6, 'o2-edit/b'], [3.8, 'o2-edit/price0'], [4.4, 'o2-edit/price1'], [5.0, 'o2-edit/price2'], [6.0, 'o2-edit/b2'],
    [7.4, 'o2-edit/c0', { sheet: 48 }], [9.4, 'o2-edit/c1'], [11.4, 'o2-edit/c']],
  hand: [[0.8, ...E('edit'), true, 'v1Edit'], [3.4, ...E('price'), true, 'v2Price'], [6.8, ...E('itemSet'), true], [8.8, ...E('avail'), true], [13.6, 270, 580]],
  cam: [[0, 1, 180, 320], [2.8, 1.15, 180, 360], [7.0, 1.15, 180, 360], [7.4, 1, 180, 320], [11.4, 1, 180, 320], [12.0, 1.15, 180, 360], [15, 1.15, 180, 360]],
});
const arrange2 = () => shot({
  dur: 17, title: 'v2Change', step: 4,
  captions: [[0.2, 4.0, 'v2u'], [4.1, 8.0, 'v2v'], [8.1, 11.2, 'v2w'], [11.3, 17, 'v2y']],
  frames: [[0, 'o2-edit/c'], [0.8, 'o2-edit/d0', { sheet: 48 }], [2.0, 'o2-edit/d1'], [3.0, 'o2-edit/d'], [4.2, 'o2-edit/e0'], [5.0, 'o2-edit/e1'], [5.6, 'o2-edit/e2'], [6.2, 'o2-edit/e3'], [7.0, 'o2-edit/e'],
    [8.2, 'o2-edit/f0', { push: true }], [9.6, 'o2-edit/f'], [11.2, 'o2-edit/h', { push: true }], [12.6, 'o2-edit/i1', { sheet: 40 }], [13.8, 'o2-edit/i2'], [15.2, 'o2-edit/j', { push: true }]],
  hand: [[0.4, ...E('dplus'), true, 'bAdd'], [2.6, ...E('dadd'), true], [3.8, ...E('e'), true, 'type'], [8.9, ...E('up'), true, 'v2Up'],
    [12.0, ...E('update'), true, 'bUpdate'], [13.2, ...E('it1'), true, 'v1Tick'], [14.6, ...E('iok'), true, 'v1Accept'], [16.4, 270, 580]],
  credit: [8.2, 11.2],
});
const changed2 = () => shot({
  dur: 8, title: 'v2Change', step: 4,
  captions: [[0.2, 8, 'v2z']],
  frames: [[0, 'o2-edit/j'], [1.0, 'o2-edit/site', { pan: [1.4, 7.6, 0, H('o2-edit', 'site') - 640] }]],
  hand: [[0.8, 270, 520, false, 'scroll'], [7.4, 280, 470]],
});

// ── v2 P2 (21 Dec 2026): the café's menu website, also made on the Live preview ──
// (capture-owner.mjs o2-cafe). Replaces `menu` and `cafeLive` (the old form flow) in owner.html.
const C = (name) => T('o2-cafe', name);
const cafeTpl = () => shot({
  dur: 9, title: 'v2Second', step: 5,
  captions: [[0.2, 3.0, 'v2ad'], [3.1, 9, 'v2c1']],
  frames: [[0, 'o2-cafe/a'], [1.2, 'o2-cafe/b'], [2.6, 'o2-cafe/d', { push: true }], [4.0, 'o2-cafe/e0', { scroll: true }],
    [5.6, 'o2-cafe/e', { push: true }], [7.4, 'o2-cafe/f', { push: true }]],
  hand: [[0.6, ...C('chip'), true, 'v2CafeChip'], [1.9, ...C('build'), true, 'v1Build'], [4.8, ...C('tpl'), true, 'v2Template'],
    [6.6, ...C('go'), true, 'v2Customize'], [8.6, 270, 580]],
});
const cafeMenu = () => shot({
  dur: 15, title: 'v2Second', step: 5,
  captions: [[0.2, 2.8, 'v2c2'], [2.9, 8.8, 'v2c3'], [8.9, 15, 'v2c4']],
  frames: [[0, 'o2-cafe/f'], [1.0, 'o2-cafe/name0'], [1.6, 'o2-cafe/name1'], [2.2, 'o2-cafe/name2'],
    [3.0, 'o2-cafe/h', { push: true }], [3.8, 'o2-cafe/price10'], [4.4, 'o2-cafe/price11'], [5.0, 'o2-cafe/price12'], [5.8, 'o2-cafe/price50', { push: true }],
    [6.4, 'o2-cafe/price51'], [7.0, 'o2-cafe/price52'], [7.6, 'o2-cafe/dish50'], [8.2, 'o2-cafe/dish51'], [9.0, 'o2-cafe/j0'], [10.2, 'o2-cafe/j1', { sheet: 330 }],
    [11.6, 'o2-cafe/j2'], [13.2, 'o2-cafe/j', { push: true }]],
  hand: [[0.6, ...C('name'), true, 'bType'], [3.4, ...C('price1'), true, 'bPrice'], [5.4, ...C('price5'), true],
    [7.3, ...C('dish5'), true, 'bType'], [9.6, ...C('addDish'), true, 'bAddDish'], [11.0, ...C('newName'), true, 'bType'], [12.8, ...C('back'), true], [14.4, 270, 580]],
  cam: [[0, 1, 180, 320], [0.6, 1.2, 180, 250], [2.6, 1.2, 180, 250], [3.0, 1, 180, 320]],
});
const cafePhotos = () => shot({
  dur: 13, title: 'v2Second', step: 5,
  captions: [[0.2, 3.8, 'v2n5'], [3.9, 8.0, 'v2c5'], [8.1, 13, 'v2c6']],
  frames: [[0, 'o2-cafe/j'], [0.6, 'o2-cafe/p10', { push: true }], [1.6, 'o2-cafe/p11'], [2.6, 'o2-cafe/k', { push: true }],
    [4.0, 'o2-cafe/h20', { push: true }], [4.8, 'o2-cafe/h21', { sheet: 330 }], [6.0, 'o2-cafe/h22'], [7.0, 'o2-cafe/h2', { push: true }],
    [8.2, 'o2-cafe/l0', { push: true }], [9.2, 'o2-cafe/tel2'], [10.0, 'o2-cafe/wa1'], [11.0, 'o2-cafe/l']],
  hand: [[0.3, ...C('p1'), true, 'bAddPhoto'], [4.5, ...C('hEdit'), true], [5.5, ...C('usual'), true, 'bHours'],
    [6.6, ...C('hBack'), true], [8.8, ...C('tel'), true, 'bType'], [9.6, ...C('wa'), true], [12.2, 270, 580]],
});
const cafeLive2 = () => shot({
  dur: 12, title: 'v2Second', step: 5,
  captions: [[0.2, 2.2, 'v2ag'], [2.3, 4.6, 'v2ah'], [4.7, 8.4, 'v2ai'], [8.5, 12, 'v2aj']],
  frames: [[0, 'o2-cafe/m'], [1.0, 'o2-cafe/n0'], [3.4, 'o2-cafe/n1', { sheet: 40 }], [5.6, 'o2-cafe/n2'], [7.4, 'o2-cafe/o', { push: true }],
    [9.2, 'o2-cafe/y', { push: true }]],
  hand: [[0.5, ...C('publish'), true, 'publish'], [2.0, ...C('which'), true, 'v2Which'], [2.9, ...C('whichOk'), true],
    [4.2, ...C('nt1'), true, 'v1Tick'], [4.8, ...C('nt2'), true], [6.8, ...C('nok'), true, 'v1Accept'], [11.2, 270, 580]],
});

// ── v2 (21 Dec 2026): the promise first, "Start free" last ──
const hook = () => shot({
  dur: 3, hook: 'owner',
  frames: [[0, 'o2-build/x']],
  cam: [[0, 1.08, 180, 300], [3, 1, 180, 320]],
});
const endCard = () => shot({
  dur: 4.5, endCard: 'owner',
  frames: [[0, 'o2-build/x']],
});

window.OWNER_SHOTS = { hook, endCard, cafeTpl, cafeMenu, cafePhotos, cafeLive2, pick, onPage, trim, addPart, details, removePart, publish2, visitors2, change2, arrange2, changed2, templates, parts, scratch, fill, publish, visitors, change, arrange, changed, second, menu, cafeLive, switcher, order, sell, finale };
})();

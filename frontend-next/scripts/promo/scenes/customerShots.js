/*
 * Audience video 3, "For customers" (customer.html, 14 Dec 2026). Kebede
 * lives his day on the app: friends in the For You feed (react, comment,
 * save, share), the Business feed, the Nearby map, Search sorted by price and
 * distance, a supermarket's website (stars, shelves, cart, order, "I've paid",
 * tracking, a review), a hotel room, two menus, a salon booking, and the
 * helpers (price-drop alert, Saved, notifications, Explore, invite a friend).
 *
 * Every screen is the real app (scripts/promo/real/capture-customer.mjs, demo
 * data from real/seed.mjs); every tap is where the capture tapped.
 *
 *   feed       c-social  the For You feed, scrolled (8+ people)
 *   react      c-social  a heart, a comment
 *   saveShare  c-social  save, share the link to Hanna in Messages
 *   business   c-biz     the Business feed, scrolled; save a shop; Visit
 *   nearby     c-nearby  Nearby: "milk" → two shops, two prices, distance
 *   search     c-search  Search "milk": cheapest first, nearest first
 *   stars      c-market  the shop's stars and reviews
 *   shelves    c-market  find milk on the shelves; the product; Add to Cart
 *   checkout   c-market  the cart, order, pay the shop, "I've paid"
 *   track      c-market  tracking, delivered, rate the shop
 *   hotel      c-hotel   search hotels, rooms, Check availability, request sent
 *   food       c-food    two menus, two prices; order the cheaper tibs
 *   salon      c-salon   Book a time: Braids, a day, a free time, Booked
 *   helpers    c-help    price-drop alert, Saved, notifications, Explore, invite
 *   finale
 * Needs copy.js, common.js, engine.js, ../real/shots/taps.js and real.js first.
 */
/* eslint-disable */
(function () {
const { realShot, tap: T, scrolled } = window.REAL;
const BARS = [57, 66];
const STILL = [[0, 1, 180, 320]];
const H = (folder, name) => (window.REAL_TAPS || {})[folder][`${name}:height`];
/** frames as in ownerShots.js: `scroll: true` slides by how far the page scrolled. */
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
const ZOOM_LOW = (t0, t1, fy = 440, z = 1.15) => [[0, 1, 180, 320], [t0, z, 180, fy], [t1, z, 180, fy], [t1 + 0.8, 1, 180, 320]];

// ── 1 · Friends: the For You feed ──
const feed = () => shot({
  dur: 13, title: 'v3Social', step: 1,
  captions: [[0.2, 3.4, 'v3a'], [3.5, 13, 'v3b']],
  frames: [[0, 'c-social/a'], [1.4, 'c-social/tall', { pan: [1.8, 12.4, 0, H('c-social', 'tall') - 640] }]],
  hand: [[1.2, 270, 520, false, 'scroll'], [12.4, 270, 470]],
});
const react = () => shot({
  dur: 13, title: 'v3Social', step: 1,
  captions: [[0.2, 4.4, 'v3c'], [4.5, 13, 'v3d']],
  frames: [[0, 'c-social/b'], [1.4, 'c-social/c'], [2.6, 'c-social/d'], [4.4, 'c-social/e'], [6.2, 'c-social/f1'], [7.0, 'c-social/f2'], [7.8, 'c-social/f3'], [9.6, 'c-social/g']],
  hand: [[0.8, ...T('c-social', 'react'), true, 'react'], [2.0, ...T('c-social', 'love'), true, 'v1Love'], [3.8, ...T('c-social', 'comments'), true, 'comments'],
    [5.6, ...T('c-social', 'box'), true, 'type'], [9.0, ...T('c-social', 'send'), true, 'v3Send'], [11.6, 270, 560]],
  cam: [[0, 1, 180, 320], [5.0, 1, 180, 320], [5.8, 1.15, 180, 300], [10.6, 1.15, 180, 300], [11.4, 1, 180, 320]],
});
const saveShare = () => shot({
  dur: 15, title: 'v3Social', step: 1,
  captions: [[0.2, 4.0, 'v3e'], [4.1, 7.0, 'v3f'], [7.1, 15, 'v3g']],
  frames: [[0, 'c-social/h0'], [1.6, 'c-social/h'], [4.0, 'c-social/i'], [6.0, 'c-social/j', { push: true }], [7.8, 'c-social/k', { push: true }],
    [10.0, 'c-social/l'], [12.4, 'c-social/m']],
  hand: [[0.9, ...T('c-social', 'save'), true, 'v3Save'], [3.4, ...T('c-social', 'share'), true, 'v3Share'], [7.2, ...T('c-social', 'hanna'), true, 'v3Hanna'],
    [9.2, ...T('c-social', 'msg'), true, 'v3Paste'], [11.8, ...T('c-social', 'sendMsg'), true, 'v3Send'], [14, 270, 560]],
});

// ── 2 · The Business feed ──
const business = () => shot({
  dur: 22, title: 'v3Biz', step: 2,
  captions: [[0.2, 3.0, 'v3h'], [3.1, 10.8, 'v3i'], [10.9, 14.0, 'v3j'], [14.1, 22, 'v3k']],
  frames: [[0, 'c-biz/a0'], [1.4, 'c-biz/a'], [2.6, 'c-biz/tall', { pan: [3.0, 10.4, 0, H('c-biz', 'tall') - 640] }], [10.8, 'c-biz/b', { fade: true }],
    [12.4, 'c-biz/c'], [14.4, 'c-biz/d', { push: true }], [15.8, 'c-biz/site', { pan: [16.2, 21.6, 0, Math.min(H('c-biz', 'site') - 640, 2600)] }]],
  hand: [[0.8, ...T('c-biz', 'tab'), true, 'tabBiz'], [2.8, 270, 520, false, 'scroll'], [11.6, ...T('c-biz', 'save'), true, 'v3Save'],
    [13.6, ...T('c-biz', 'visit'), true, 'v1Visit'], [16.4, 270, 520, false, 'scroll'], [21.4, 270, 470]],
});

// ── 3 · What is near you ──
const nearby = () => shot({
  dur: 15, title: 'v3Near', step: 3,
  captions: [[0.2, 2.6, 'v3l'], [2.7, 7.0, 'v3m'], [7.1, 11.0, 'v3n'], [11.1, 15, 'v3o']],
  frames: [[0, 'c-biz/a0'], [1.2, 'c-nearby/a'], [3.4, 'c-nearby/b1'], [4.0, 'c-nearby/b2'], [5.6, 'c-nearby/c'], [7.4, 'c-nearby/d'],
    [10.2, 'c-nearby/e', { scroll: true }], [12.6, 'c-nearby/f', { scroll: true }]],
  hand: [[0.7, ...T('c-nearby', 'chip'), true, 'v3Nearby'], [2.8, ...T('c-nearby', 'search'), true, 'v3Milk'], [4.9, ...T('c-nearby', 'go'), true, 'v3Go'],
    [6.8, ...T('c-nearby', 'pin'), false, 'v3Pin'], [9.6, 270, 520, false, 'scroll'], [14, 270, 470]],
});

// ── 4 · Find the best price ──
const search = () => shot({
  dur: 17, title: 'v3Search', step: 4,
  captions: [[0.2, 4.2, 'v3p'], [4.3, 9.4, 'v3q'], [9.5, 13.0, 'v3r'], [13.1, 17, 'v3s']],
  frames: [[0, 'c-search/a'], [1.4, 'c-search/b1'], [2.0, 'c-search/b2'], [3.0, 'c-search/d'], [4.6, 'c-search/e'], [6.2, 'c-search/f'],
    [7.8, 'c-search/g', { scroll: true }], [9.8, 'c-search/h'], [11.6, 'c-search/i', { scroll: true }]],
  hand: [[0.8, ...T('c-search', 'box'), true, 'v3Milk'], [4.0, ...T('c-search', 'filters'), true, 'filters'], [5.6, ...T('c-search', 'cheap'), true, 'v3Cheap'],
    [7.2, 270, 520, false, 'scroll'], [9.2, ...T('c-search', 'near'), true, 'nearest'], [11.0, 270, 520, false, 'scroll'], [15, 270, 470]],
  cam: ZOOM_LOW(1.0, 15.4, 420, 1.1),
});

// ── 5 · Stars you can trust, then shop from home ──
const stars = () => shot({
  dur: 12, title: 'v3Trust', step: 5,
  captions: [[0.2, 3.6, 'v3t'], [3.7, 12, 'v3u']],
  frames: [[0, 'c-market/a'], [1.8, 'c-market/b'], [5.6, 'c-market/b2', { scroll: true }]],
  hand: [[0.9, ...T('c-market', 'stars'), true, 'v3Stars'], [4.8, 270, 520, false, 'scroll'], [10.6, 270, 470]],
  cam: [[0, 1, 180, 320], [2.2, 1.12, 180, 360], [10.8, 1.12, 180, 360], [12, 1, 180, 320]],
});
const shelves = () => shot({
  dur: 16, title: 'v3Shop', step: 6,
  captions: [[0.2, 3.4, 'v3v'], [3.5, 7.8, 'v3w'], [7.9, 11.6, 'v3x'], [11.7, 16, 'v3y']],
  frames: [[0, 'c-market/c'], [1.4, 'c-market/d1'], [2.0, 'c-market/d2'], [2.8, 'c-market/e'], [4.4, 'c-market/f', { push: true }], [6.2, 'c-market/g', { scroll: true }],
    [7.8, 'c-market/h'], [9.6, 'c-market/i', { push: true }], [12.2, 'c-market/j', { push: true }]],
  hand: [[0.8, ...T('c-market', 'find'), true, 'v3Milk'], [3.8, ...T('c-market', 'milk'), true, 'v3Open'], [7.2, ...T('c-market', 'add'), true, 'v3Cart'],
    [9.0, ...T('c-market', 'add2'), true, 'v3Cart'], [11.6, ...T('c-market', 'cart'), true, 'v3CartIcon'], [14.6, 270, 560]],
});
const checkout = () => shot({
  dur: 21, title: 'v3Shop', step: 6,
  captions: [[0.2, 3.6, 'v3z'], [3.7, 9.6, 'v3aa'], [9.7, 13.4, 'v3ab'], [13.5, 21, 'v3ac']],
  frames: [[0, 'c-market/j'], [1.2, 'c-market/k'], [2.6, 'c-market/l', { scroll: true }], [4.0, 'c-market/m', { sheet: 48 }], [5.6, 'c-market/n'], [7.0, 'c-market/o'],
    [8.6, 'c-market/p'], [10.2, 'c-market/q', { push: true }], [12.0, 'c-market/r', { scroll: true }], [14.0, 'c-market/s1'], [14.8, 'c-market/s2'], [16.8, 'c-market/t']],
  hand: [[0.7, ...T('c-market', 'plus'), true, 'v3Plus'], [3.4, ...T('c-market', 'checkout'), true, 'v3Checkout'], [5.0, ...T('c-market', 'continue'), true, 'continue'],
    [8.0, ...T('c-market', 'place'), true, 'place'], [9.6, ...T('c-market', 'open'), true, 'v3MyOrder'],
    [13.4, ...T('c-market', 'ref'), true, 'v3Ref'], [16.2, ...T('c-market', 'paid'), true, 'v3Paid'], [19.4, 270, 560]],
  cam: [[0, 1, 180, 320], [11.6, 1, 180, 320], [12.4, 1.12, 180, 400], [18.4, 1.12, 180, 400], [19.2, 1, 180, 320]],
});
const track = () => shot({
  dur: 17, title: 'v3Shop', step: 6,
  captions: [[0.2, 4.6, 'v3ad'], [4.7, 8.6, 'v3ae'], [8.7, 17, 'v3af']],
  frames: [[0, 'c-market/u', { push: true }], [4.8, 'c-market/v'], [7.6, 'c-market/w', { scroll: true }], [10.4, 'c-market/x1'], [11.4, 'c-market/x2'], [13.4, 'c-market/y']],
  hand: [[2.6, 210, 420, false, 'v3Track'], [9.2, ...T('c-market', 'five'), true, 'v3Five'], [10.0, ...T('c-market', 'say'), true, 'type'],
    [12.8, ...T('c-market', 'review'), true, 'v3Review'], [15.6, 270, 560]],
  cam: [[0, 1, 180, 320], [1.0, 1.15, 180, 380], [7.2, 1.15, 180, 380], [8.0, 1, 180, 320]],
});

// ── 6 · A room for tonight ──
const hotel = () => shot({
  dur: 17, title: 'v3Hotel', step: 7,
  captions: [[0.2, 4.2, 'v3ag'], [4.3, 8.6, 'v3ah'], [8.7, 13.4, 'v3ai'], [13.5, 17, 'v3aj']],
  frames: [[0, 'c-search/a'], [1.2, 'c-hotel/a1'], [1.8, 'c-hotel/a2'], [3.0, 'c-hotel/b'], [4.6, 'c-hotel/c', { push: true }], [6.4, 'c-hotel/d', { scroll: true }],
    [8.6, 'c-hotel/e', { sheet: 48 }], [10.4, 'c-hotel/f'], [12.0, 'c-hotel/g'], [13.8, 'c-hotel/h']],
  hand: [[0.7, ...T('c-hotel', 'box'), true, 'v3Hotel'], [2.6, ...T('c-hotel', 'bizTab'), true, 'tabBiz'], [5.6, 270, 520, false, 'scroll'],
    [8.0, ...T('c-hotel', 'check'), true, 'checkAvail'], [9.8, ...T('c-hotel', 'in'), true, 'v3Dates'], [13.2, ...T('c-hotel', 'send'), true, 'v3Request'], [15.6, 270, 560]],
});

// ── 7 · Hungry? ──
const food = () => shot({
  dur: 14, title: 'v3Food', step: 8,
  captions: [[0.2, 4.2, 'v3ak'], [4.3, 8.4, 'v3al'], [8.5, 14, 'v3am']],
  frames: [[0, 'c-food/a0'], [1.4, 'c-food/a', { scroll: true }], [4.4, 'c-food/b0', { push: true }], [5.6, 'c-food/b', { scroll: true }], [9.2, 'c-food/c'], [11.6, 'c-food/d']],
  hand: [[1.0, 270, 520, false, 'scroll'], [2.6, 300, 330, false, 'v3Price320'], [5.2, 270, 520, false, 'scroll'], [6.8, 300, 330, false, 'v3Price280'],
    [8.6, ...T('c-food', 'add'), true, 'v3AddDish'], [12.6, 270, 560]],
  cam: [[0, 1, 180, 320], [1.8, 1.15, 220, 330], [4.0, 1.15, 220, 330], [4.6, 1, 180, 320], [6.0, 1.15, 220, 330], [8.2, 1.15, 220, 330], [9.0, 1, 180, 320]],
});

// ── 8 · Book a time ──
const salon = () => shot({
  dur: 16, title: 'v3Salon', step: 9,
  captions: [[0.2, 3.6, 'v3an'], [3.7, 7.4, 'v3ao'], [7.5, 12.4, 'v3ap'], [12.5, 16, 'v3aq']],
  frames: [[0, 'c-salon/a'], [1.4, 'c-salon/b', { scroll: true }], [3.0, 'c-salon/c', { sheet: 290 }], [4.8, 'c-salon/d'], [6.6, 'c-salon/e'], [8.4, 'c-salon/f'],
    [10.2, 'c-salon/g'], [12.6, 'c-salon/h']],
  hand: [[2.4, ...T('c-salon', 'book'), true, 'v3Book'], [4.2, ...T('c-salon', 'braids'), true, 'v3Braids'], [6.0, ...T('c-salon', 'day'), true, 'v3Day'],
    [7.8, ...T('c-salon', 'time'), true, 'v3Time'], [9.6, ...T('c-salon', 'continue'), true, 'continue'], [12.0, ...T('c-salon', 'ok'), true, 'v3BookTime'], [14.6, 270, 560]],
});

// ── 9 · Little helpers ──
const helpers = () => shot({
  dur: 22, title: 'v3Help', step: 10,
  captions: [[0.2, 6.8, 'v3ar'], [6.9, 11.4, 'v3as'], [11.5, 14.4, 'v3at'], [14.5, 18.6, 'v3au'], [18.7, 22, 'v3av']],
  frames: [[0, 'c-help/a'], [1.4, 'c-help/b', { scroll: true }], [2.8, 'c-help/c1'], [3.6, 'c-help/c2'], [5.0, 'c-help/d'], [7.0, 'c-help/e', { push: true }],
    [8.4, 'c-help/e2'], [9.6, 'c-help/f'], [11.6, 'c-help/g', { push: true }], [14.6, 'c-help/h', { push: true }], [16.4, 'c-help/i', { scroll: true }], [18.8, 'c-help/j', { push: true }]],
  hand: [[2.2, ...T('c-help', 'alert'), true, 'v3Alert'], [3.2, ...T('c-help', 'target'), true, 'v3Target'], [4.4, ...T('c-help', 'set'), true, 'v3Set'],
    [9.0, ...T('c-help', 'alerts'), true, 'v3Alerts'], [15.8, 270, 520, false, 'scroll'], [21, 270, 560]],
});
const finale = () => shot({
  dur: 7, title: 'v3End', step: 0,
  captions: [[0.2, 3.6, 'v3aw'], [3.7, 7, 'v3ax']],
  frames: [[0, 'c-nearby/d'], [3.0, 'c-biz/b', { fade: true }]],
  cam: [[0, 1, 180, 320], [7, 1.06, 180, 300]],
});

// ── v2 (21 Dec 2026): the promise first, "Start free" last ──
const hook = () => shot({
  dur: 3, hook: 'customer',
  frames: [[0, 'c-nearby/e']],
  cam: [[0, 1.08, 180, 300], [3, 1, 180, 320]],
});
const endCard = () => shot({
  dur: 4.5, endCard: 'customer',
  frames: [[0, 'c-biz/b']],
});

window.CUSTOMER_SHOTS = { hook, endCard, feed, react, saveShare, business, nearby, search, stars, shelves, checkout, track, hotel, food, salon, helpers, finale };
})();

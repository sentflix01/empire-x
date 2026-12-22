/*
 * Audience video 1, "Get started" (start.html, 14 Dec 2026): a brand-new
 * person, Liya, joins, scrolls the feeds, likes and follows, sets up her
 * profile with a YouTube link, makes a business and a website with that
 * video, and her video plays on her website and on her card in the
 * Business feed.
 *
 * Every screen is the real app (scripts/promo/real/capture-start.mjs, demo
 * data from real/seed.mjs); every tap is where the capture tapped. A few
 * big words per scene (copy.js cap.v1*), so the pictures carry the meaning.
 *
 *   join      s-signup            Start free, email, password, birthday, code, name
 *   foryou    s-foryou            the For You feed, scrolled (12 people's posts)
 *   bizfeed   s-bizfeed           the Business feed, scrolled (15 businesses)
 *   like      s-react             a heart and a comment
 *   follow    s-follow            Visit a shop's website; Follow a friend's shop
 *   profile   s-profile           cover, photo, about, YouTube link, Save
 *   business  s-biz               Add Business: logo, cover, name, kind, phone, pin, colour
 *   site      s-site              Studio: from scratch, a Video part, the link, the name
 *   publish   s-site              Feed Spotlight → Video; Publish; the checklist; live
 *   live      s-live              her website plays the video
 *   inFeed    s-live              the Business feed, Newest: her card plays it too
 *   finale    s-biz/j             her profile: personal and business
 *
 * v3 (22 Dec 2026) replaces like, business, site and publish in start.html with
 *   switcher  s-switch            a post's "…": Business Profile and back; open big; a photo full screen
 *   business2 s2-biz              the same business, one tap per still, in the real order
 *   site2     s2-site             the website on the Live preview: type on the page, + Video below, the link
 *   publish3  s2-site             Feed Spotlight → Video; Publish; the checklist; live
 * (the v2 scenes stay, for start-v2).
 *
 * YouTube does not play to the cloud computer that captures the screens, so
 * the film itself (Big Buck Bunny, CC BY 3.0, Blender Foundation; 6 s in
 * real/shots/film/) is laid into the real player's box, where the capture
 * measured it (taps.json "play:box", "feedplay:box").
 * Needs copy.js, common.js, engine.js, ../real/shots/taps.js and real.js first.
 */
/* eslint-disable */
(function () {
const { realShot, tap: T, scrolled } = window.REAL;
const { prog, easeInOut } = window.PROMO;
const BARS = [57, 66];      // the app's top bar and bottom menu, in units
const STILL = [[0, 1, 180, 320]];
const box = (folder, name) => {
  const b = (window.REAL_TAPS || {})[folder]?.[`${name}:box`];
  if (!b) throw new Error(`No captured box ${folder}/${name}: run capture-start.mjs.`);
  return b;
};

/** frames as in guideReal.js: `scroll: true` slides by how far the page scrolled. */
function frames(list) {
  return list.map(([t, src, o = {}], i) => {
    if (!o.scroll) return [t, src, o];
    const [folder, b] = src.split('/');
    const [pf, a] = list[i - 1][1].split('/');
    const dist = pf === folder ? scrolled(folder, a, b) : 0;
    const { scroll, ...rest } = o;
    return [t, src, dist ? { slide: dist > 0 ? 'up' : 'up', dist, pin: BARS, ...rest } : rest];
  });
}

/**
 * The film, laid into a player box [x, y, w, h] from t0 to t1 (it fades in
 * over the real tile and plays at 24 pictures a second).
 */
let fid = 0;
function film([x, y, w, h], t0, t1, n = 144) {
  const id = `film${fid++}`;
  const pics = Array.from({ length: n }, (_, j) => `<image data-f="${j}" opacity="0" href="../real/shots/film/${String(j + 1).padStart(4, '0')}.webp" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>`).join('');
  return {
    extra: `<clipPath id="${id}-c"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10"/></clipPath><g data-film="${id}" opacity="0" clip-path="url(#${id}-c)"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#000"/>${pics}</g>`,
    draw(lt, root) {
      const g = root.querySelector(`[data-film="${id}"]`);
      const a = Math.min(easeInOut(prog(lt, t0, t0 + 0.35)), 1 - easeInOut(prog(lt, t1 - 0.35, t1)));
      g.setAttribute('opacity', Math.max(0, a).toFixed(3));
      const j = Math.max(0, Math.min(n - 1, Math.floor((lt - t0) * 24)));
      g.querySelectorAll('[data-f]').forEach((im) => im.setAttribute('opacity', Number(im.dataset.f) === j ? 1 : 0));
    },
  };
}

const shot = (spec) => {
  const f = spec.film;
  return realShot({ ...spec, frames: frames(spec.frames), cam: spec.cam || STILL,
    extra: f ? f.extra : '', drawExtra: f ? f.draw : undefined });
};

// ── 1 · Join ──
const join = () => shot({
  dur: 12.4, title: 'v1Join', step: 1,
  captions: [[0.2, 2.4, 'v1a'], [2.5, 6.9, 'v1b'], [7.0, 10.6, 'v1c'], [10.7, 12.4, 'v1d']],
  frames: [[0, 's-signup/a'], [1.7, 's-signup/b', { push: true }], [3.0, 's-signup/c1'], [3.5, 's-signup/c2'], [4.0, 's-signup/c3'],
    [5.3, 's-signup/d1'], [5.8, 's-signup/d2'], [7.6, 's-signup/e'], [9.2, 's-signup/f'], [10.8, 's-signup/g', { push: true }]],
  hand: [[0.5, 200, 560], [1.2, ...T('s-signup', 'start'), true, 'v1Start'], [2.6, ...T('s-signup', 'email'), true, 'type'],
    [4.9, ...T('s-signup', 'pw'), true, 'type'], [6.7, ...T('s-signup', 'day'), true, 'v1Bday'], [7.3, ...T('s-signup', 'year'), true],
    [8.8, ...T('s-signup', 'terms'), true, 'v1Agree'], [10.3, ...T('s-signup', 'create'), true, 'v1Create'], [11.6, 270, 580]],
  cam: [[0, 1, 180, 320], [2.2, 1.2, 180, 290], [6.2, 1.2, 180, 330], [8.0, 1.2, 180, 420], [10.6, 1, 180, 320]],
});
const code = () => shot({
  dur: 8.4, title: 'v1Join', step: 1,
  captions: [[0.2, 2.9, 'v1e'], [3.0, 6.6, 'v1f'], [6.7, 8.4, 'v1g']],
  frames: [[0, 's-signup/g'], [1.5, 's-signup/h1'], [3.0, 's-signup/i', { push: true }], [4.5, 's-signup/j1'], [5.0, 's-signup/j2'], [6.8, 's-signup/k', { push: true }]],
  hand: [[0.9, ...T('s-signup', 'code'), true, 'v1Code'], [3.9, ...T('s-signup', 'name'), true, 'type'], [6.2, ...T('s-signup', 'continue'), true, 'continue'], [7.6, 270, 580]],
  cam: [[0, 1.15, 180, 300], [6.6, 1.15, 180, 330], [7.4, 1, 180, 320]],
});

// ── 2 · The feeds ──
const foryou = () => {
  const H = (window.REAL_TAPS || {})['s-foryou']['tall:height'];
  return shot({
    dur: 16, title: 'v1Feeds', step: 2,
    captions: [[0.2, 5.2, 'v1h'], [5.3, 11.0, 'v1i'], [11.1, 16, 'v1j']],
    frames: [[0, 's-foryou/tall', { pan: [1.2, 15.4, 0, H - 640], pin: BARS, bars: 's-foryou/bars' }]],
    hand: [[0.5, 270, 540], [1.1, 270, 540, false, 'scroll'], [4, 270, 420], [7, 270, 520], [10, 270, 420], [13, 270, 520], [15.6, 270, 470]],
  });
};
const bizfeed = () => {
  const H = (window.REAL_TAPS || {})['s-bizfeed']['tall:height'];
  return shot({
    dur: 18, title: 'v1Feeds', step: 2,
    captions: [[0.2, 2.9, 'v1k'], [3.0, 10.0, 'v1l'], [10.1, 18, 'v1m']],
    frames: [[0, 's-foryou/a'], [1.4, 's-bizfeed/a'], [2.6, 's-bizfeed/tall', { pan: [2.8, 17.4, 0, H - 640], pin: BARS, bars: 's-bizfeed/a', fade: 0.2 }]],
    hand: [[0.5, 230, 200], [0.9, ...T('s-bizfeed', 'tab'), true, 'bizTab'], [2.0, 270, 540], [2.7, 270, 540, false, 'scroll'], [6, 270, 420], [9, 270, 520], [12, 270, 420], [15, 270, 520], [17.6, 270, 470]],
    cam: [[0, 1.15, 230, 200], [1.6, 1, 180, 320]],
  });
};

// ── 3 · Like and comment ──
const like = () => shot({
  dur: 11, title: 'v1Like', step: 3,
  captions: [[0.2, 3.4, 'v1n'], [3.5, 8.8, 'v1o'], [8.9, 11, 'v1p']],
  frames: [[0, 's-react/a'], [1.2, 's-react/b'], [2.2, 's-react/c'], [4.2, 's-react/d', { scroll: true }], [6.2, 's-react/e1'], [6.8, 's-react/e2'], [8.6, 's-react/f']],
  hand: [[0.6, ...T('s-react', 'react'), true, 'react'], [1.7, ...T('s-react', 'love'), true, 'v1Love'], [3.4, ...T('s-react', 'comments'), true, 'comments'],
    [5.4, ...T('s-react', 'box'), true, 'type'], [8.0, ...T('s-react', 'send'), true, 'send'], [9.6, 270, 580]],
  cam: [[0, 1, 180, 320], [0.4, 1.3, 120, 480], [3.6, 1.3, 140, 480], [4.6, 1.2, 200, 420], [9.6, 1.2, 200, 420], [10.8, 1, 180, 320]],
});

// ── 4 · Visit and follow ──
const follow = () => {
  const H = (window.REAL_TAPS || {})['s-follow']['site:height'];
  return shot({
    dur: 13.4, title: 'v1Follow', step: 4,
    captions: [[0.2, 2.9, 'v1q'], [3.0, 8.4, 'v1r'], [8.5, 13.4, 'v1s']],
    frames: [[0, 's-follow/a'], [1.6, 's-follow/site', { push: true, pan: [2.6, 7.6, 0, H - 640] }], [8.4, 's-follow/c'], [10.0, 's-follow/d', { sheet: 300 }], [11.8, 's-follow/e']],
    hand: [[0.6, ...T('s-follow', 'visit'), true, 'v1Visit'], [2.4, 270, 540, false, 'scroll'], [7.6, 270, 420], [9.4, ...T('s-follow', 'more'), true, 'v1More'],
      [11.2, ...T('s-follow', 'follow'), true, 'v1FollowC'], [12.6, 270, 580]],
  });
};

// ── 5 · Her profile ──
const profile = () => shot({
  dur: 16.4, title: 'v1Profile', step: 5,
  captions: [[0.2, 5.0, 'v1t'], [5.1, 9.8, 'v1u'], [9.9, 13.4, 'v1v'], [13.5, 16.4, 'v1w']],
  frames: [[0, 's-profile/a'], [1.5, 's-profile/b', { push: true }], [3.1, 's-profile/c'], [4.6, 's-profile/d'], [6.2, 's-profile/e1', { scroll: true }],
    [6.9, 's-profile/e2'], [8.4, 's-profile/f', { scroll: true }], [10.4, 's-profile/g', { scroll: true }], [12.0, 's-profile/h'], [14.4, 's-profile/i', { push: true }]],
  hand: [[0.8, ...T('s-profile', 'edit'), true, 'v1Edit'], [2.5, ...T('s-profile', 'cover'), true, 'v1Cover'], [4.0, ...T('s-profile', 'avatar'), true, 'v1Photo'],
    [5.7, ...T('s-profile', 'bio'), true, 'type'], [9.4, ...T('s-profile', 'social'), true], [11.4, ...T('s-profile', 'yt'), true, 'link'],
    [13.6, ...T('s-profile', 'save'), true, 'bSave'], [15.4, 270, 580]],
});

// ── 6 · Her business ──
const business = () => shot({
  dur: 20, title: 'v1Biz', step: 6,
  captions: [[0.2, 4.4, 'v1x'], [4.5, 8.2, 'v1y'], [8.3, 11.4, 'v1z'], [11.5, 14.8, 'v1aa'], [14.9, 20, 'v1ab']],
  frames: [[0, 's-biz/a0'], [1.6, 's-biz/a', { push: true }], [3.4, 's-biz/b'], [5.0, 's-biz/c1', { scroll: true }], [5.5, 's-biz/c2'], [6.6, 's-biz/d'],
    [8.4, 's-biz/e', { scroll: true }], [9.8, 's-biz/f'], [11.6, 's-biz/g', { scroll: true }], [13.0, 's-biz/h', { scroll: true }], [15.0, 's-biz/i', { scroll: true }], [17.6, 's-biz/j', { push: true }]],
  hand: [[0.9, ...T('s-biz', 'add'), true, 'v1AddBiz'], [2.3, ...T('s-biz', 'logo'), true, 'v1Logo'], [3.0, ...T('s-biz', 'cover'), true, 'v1Cover'],
    [4.4, ...T('s-biz', 'name'), true, 'type'], [7.6, ...T('s-biz', 'type'), true, 'v1Kind'], [9.2, ...T('s-biz', 'pick'), true, 'v1Pick'],
    [10.8, ...T('s-biz', 'phone'), true, 'type'], [12.4, ...T('s-biz', 'pin'), true, 'v1Pin'], [14.2, ...T('s-biz', 'color'), true, 'colour'],
    [16.8, ...T('s-biz', 'create'), true, 'v1CreateBiz'], [18.8, 270, 580]],
});

// ── 7 · Her website ──
const site = () => shot({
  dur: 15.6, title: 'v1Site', step: 7,
  captions: [[0.2, 3.6, 'v1ac'], [3.7, 6.2, 'v1ad'], [6.3, 10.2, 'v1ae'], [10.3, 13.2, 'v1af'], [13.3, 15.6, 'v1ag']],
  frames: [[0, 's-site/a'], [1.7, 's-site/b', { push: true }], [3.4, 's-site/c', { push: true }], [5.2, 's-site/d', { push: true }], [7.0, 's-site/e', { sheet: 220 }],
    [8.8, 's-site/f'], [10.4, 's-site/g'], [12.2, 's-site/h'], [14.0, 's-site/h2']],
  hand: [[0.8, ...T('s-site', 'build'), true, 'v1Build'], [2.6, ...T('s-site', 'cat'), true, 'category'], [4.4, ...T('s-site', 'scratch'), true, 'scratch'],
    [6.2, ...T('s-site', 'sections'), true, 'v1Sections'], [7.7, ...T('s-site', 'find'), true, 'type'], [8.4, ...T('s-site', 'add'), true, 'v1AddVideo'],
    [9.9, ...T('s-site', 'edittab'), true, 'v1EditTab'], [11.6, ...T('s-site', 'link'), true, 'link'], [13.5, ...T('s-site', 'name'), true, 'type'], [15.0, 270, 560]],
});
const publish = () => shot({
  dur: 15.4, title: 'v1Site', step: 7,
  captions: [[0.2, 6.0, 'v1ah'], [6.1, 8.6, 'v1ai'], [8.7, 12.8, 'v1aj'], [12.9, 15.4, 'v1ak']],
  frames: [[0, 's-site/h2'], [1.1, 's-site/k1'], [2.3, 's-site/k2', { sheet: 200 }], [4.6, 's-site/k3'], [6.3, 's-site/h2'], [7.8, 's-site/h3', { sheet: 40 }],
    [11.2, 's-site/h4'], [13.2, 's-site/i', { push: true }]],
  hand: [[0.6, ...T('s-site', 'more'), true, 'v1MoreS'], [1.8, ...T('s-site', 'spot'), true, 'v1Spot'], [3.3, ...T('s-site', 'choose'), true, 'v1Choose'],
    [4.2, ...T('s-site', 'vid'), true, 'v1Vid'], [5.8, ...T('s-site', 'spotsave'), true, 'bSave'], [7.3, ...T('s-site', 'publish'), true, 'publish'],
    [8.8, ...T('s-site', 'tick1'), true, 'v1Tick'], [9.5, ...T('s-site', 'tick2'), true], [10.2, ...T('s-site', 'tick3'), true],
    [12.6, ...T('s-site', 'confirm'), true, 'v1Accept'], [14.4, 270, 580]],
});

// ── 8 · Live for everyone ──
const live = () => shot({
  dur: 10, title: 'v1Live', step: 8,
  captions: [[0.2, 3.0, 'v1al'], [3.1, 10, 'v1am']],
  frames: [[0, 's-live/a'], [1.4, 's-live/b', { scroll: true }]],
  hand: [[2.2, ...T('s-live', 'play'), true, 'v1Play'], [3.3, 300, 560]],
  cam: [[0, 1, 180, 320], [2.6, 1, 180, 320], [3.6, 1.2, 180, 280], [9.4, 1.2, 180, 280], [10, 1.1, 180, 300]],
  film: film(box('s-live', 'play'), 2.8, 10.4),
  credit: [2.8, 10.4],
});
const inFeed = () => shot({
  dur: 13, title: 'v1Live', step: 8,
  captions: [[0.2, 3.2, 'v1an'], [3.3, 7.4, 'v1ao'], [7.5, 13, 'v1ap']],
  frames: [[0, 's-live/c0'], [1.2, 's-live/c1', { scroll: true }], [3.0, 's-live/c', { scroll: true }], [5.6, 's-live/d', { scroll: true }]],
  hand: [[0.6, 270, 520, false, 'scroll'], [2.3, ...T('s-live', 'newest'), true, 'v1Newest'], [7.0, ...T('s-live', 'feedplay'), true, 'v1Play'], [8.1, 300, 580]],
  cam: [[0, 1, 180, 320], [7.4, 1, 180, 320], [8.4, 1.15, 180, 370], [12.6, 1.15, 180, 370], [13, 1.1, 180, 350]],
  film: film(box('s-live', 'feedplay'), 7.6, 13.4),
  credit: [7.6, 13.4],
});

// ── The end ──
const finale = () => shot({
  dur: 7, title: 'v1End', step: 0,
  captions: [[0.2, 3.6, 'v1aq'], [3.7, 7, 'v1ar']],
  frames: [[0, 's-profile/i'], [3.0, 's-biz/j']],
  cam: [[0, 1, 180, 320], [7, 1.06, 180, 300]],
});

// ── v2 (21 Dec 2026): the promise first, "Start free" last ──
const hook = () => shot({
  dur: 3, hook: 'start',
  frames: [[0, 's-biz/j']],   // Liya's business profile: no film on screen, so no credit needed
  cam: [[0, 1.08, 180, 300], [3, 1, 180, 320]],
});
const endCard = () => shot({
  dur: 4.5, endCard: 'start',
  frames: [[0, 's-biz/j']],
});

// ── v3 (22 Dec 2026): the per-post switch, and every tap on the screen it is shown over ──
// Every post's "…" (Switch personal or business view) flips that card to the
// person's business and back, right where you are in the feed; the arrows open
// it big; a photo opens full screen. Stills and taps: capture-start.mjs s-switch.
const switcher = () => shot({
  dur: 17, title: 'v1Switch', step: 3,
  captions: [[0.2, 2.5, 's3a'], [2.6, 4.1, 's3b'], [4.2, 6.2, 's3c'], [6.3, 9.3, 's3d'], [9.4, 12.5, 's3e'], [12.6, 17, 's3f']],
  frames: [[0, 's-switch/a'], [1.6, 's-switch/b', { scroll: true }], [3.0, 's-switch/c'], [4.2, 's-switch/d'], [6.8, 's-switch/e'], [9.4, 's-switch/f'],
    [10.6, 's-switch/g'], [11.8, 's-switch/h'], [13.4, 's-switch/i'], [15.8, 's-switch/j']],
  hand: [[0.6, 270, 520, false, 'scroll'], [2.5, ...T('s-switch', 'dots'), true, 'v3Switch'], [3.7, ...T('s-switch', 'biz'), true, 'v3Biz'],
    [6.3, ...T('s-switch', 'peek'), true, 'v3Big'], [8.9, ...T('s-switch', 'close'), true, 'v3Close'], [10.1, ...T('s-switch', 'dots2'), true, 'v3Switch'],
    [11.3, ...T('s-switch', 'pers'), true, 'v3Pers'], [12.9, ...T('s-switch', 'photo'), true, 'v3Photo'], [15.3, ...T('s-switch', 'shut'), true, 'v3Close'],
    [16.4, 270, 580]],
});

// Her business, one action at a time (s2-biz): each still is the screen the finger taps.
const business2 = () => shot({
  dur: 22.4, title: 'v1Biz', step: 6,
  captions: [[0.2, 4.5, 'v1x'], [4.6, 9.7, 'v1y'], [9.8, 14.5, 'v1z'], [14.6, 17.5, 'v1aa'], [17.6, 22.4, 'v1ab']],
  frames: [[0, 's2-biz/a'], [1.4, 's2-biz/b', { push: true }], [3.0, 's2-biz/c'], [4.6, 's2-biz/d', { scroll: true }], [6.0, 's2-biz/d1'], [6.6, 's2-biz/d2'],
    [7.4, 's2-biz/e', { scroll: true }], [8.5, 's2-biz/e1'], [9.0, 's2-biz/e2'], [9.8, 's2-biz/f', { scroll: true }], [11.0, 's2-biz/g'],
    [12.4, 's2-biz/h', { scroll: true }], [13.5, 's2-biz/h1'], [14.0, 's2-biz/h2'], [14.6, 's2-biz/i', { scroll: true }], [15.7, 's2-biz/i1'],
    [16.4, 's2-biz/j', { scroll: true }], [17.6, 's2-biz/k', { scroll: true }], [19.0, 's2-biz/l'], [20.4, 's2-biz/m', { push: true }]],
  hand: [[0.8, ...T('s2-biz', 'add'), true, 'v1AddBiz'], [2.4, ...T('s2-biz', 'logo'), true, 'v1Logo'], [4.0, ...T('s2-biz', 'cover'), true, 'v1Cover'],
    [5.4, ...T('s2-biz', 'name'), true, 'type'], [8.0, ...T('s2-biz', 'desc'), true, 'type'], [10.4, ...T('s2-biz', 'type'), true, 'v1Kind'],
    [11.8, ...T('s2-biz', 'pick'), true, 'v1Pick'], [13.0, ...T('s2-biz', 'phone'), true, 'type'], [15.2, ...T('s2-biz', 'addr'), true, 'type'],
    [17.0, ...T('s2-biz', 'pin'), true, 'v1Pin'], [18.4, ...T('s2-biz', 'color'), true, 'colour'], [19.8, ...T('s2-biz', 'create'), true, 'v1CreateBiz'],
    [21.6, 270, 580]],
});

// Her website on the Live preview (s2-site): tap the words and type; "+" adds a Video part below.
const site2 = () => shot({
  dur: 19.6, title: 'v1Site', step: 7,
  captions: [[0.2, 2.7, 'v1ac'], [2.8, 5.4, 'v1ad'], [5.5, 9.3, 's3g'], [9.4, 14.2, 's3h'], [14.3, 19.6, 'v1af']],
  frames: [[0, 's2-site/a'], [1.4, 's2-site/b', { push: true }], [2.8, 's2-site/c', { push: true }], [4.2, 's2-site/d', { push: true }], [5.5, 's2-site/namet'],
    [6.8, 's2-site/name1'], [7.3, 's2-site/name2'], [7.8, 's2-site/linet'], [8.6, 's2-site/line1'], [9.0, 's2-site/line2'], [9.4, 's2-site/e'],
    [10.5, 's2-site/f'], [11.7, 's2-site/g'], [13.0, 's2-site/h'], [14.3, 's2-site/i'], [15.6, 's2-site/j'], [17.0, 's2-site/k'], [18.0, 's2-site/l']],
  hand: [[0.8, ...T('s2-site', 'build'), true, 'v1Build'], [2.2, ...T('s2-site', 'cat'), true, 'category'], [3.6, ...T('s2-site', 'scratch'), true, 'scratch'],
    [5.0, ...T('s2-site', 'hero0'), true], [6.2, ...T('s2-site', 'name'), true, 'type'], [8.2, ...T('s2-site', 'line'), true, 'type'],
    [10.0, ...T('s2-site', 'hero'), true], [11.2, ...T('s2-site', 'plus'), true, 'v3Plus'], [12.4, ...T('s2-site', 'find'), true, 'type'],
    [13.7, ...T('s2-site', 'add'), true, 'v1AddVideo'], [15.0, ...T('s2-site', 'vedit'), true, 'v3Pencil'], [16.4, ...T('s2-site', 'link'), true, 'link'],
    [18.8, 270, 560]],
});
const publish3 = () => shot({
  dur: 15, title: 'v1Site', step: 7,
  captions: [[0.2, 6.2, 'v1ah'], [6.3, 7.6, 'v1ai'], [7.7, 12.7, 'v1aj'], [12.8, 15, 'v1ak']],
  frames: [[0, 's2-site/m'], [1.1, 's2-site/n'], [2.4, 's2-site/o', { sheet: 200 }], [3.8, 's2-site/p'], [4.9, 's2-site/q'], [6.3, 's2-site/r'],
    [7.7, 's2-site/s1', { sheet: 40 }], [9.0, 's2-site/s2'], [10.0, 's2-site/s3'], [11.1, 's2-site/t'], [12.8, 's2-site/u', { push: true }]],
  hand: [[0.6, ...T('s2-site', 'more'), true, 'v1MoreS'], [1.8, ...T('s2-site', 'spot'), true, 'v1Spot'], [3.3, ...T('s2-site', 'choose'), true, 'v1Choose'],
    [4.4, ...T('s2-site', 'vid'), true, 'v1Vid'], [5.8, ...T('s2-site', 'spotsave'), true, 'bSave'], [7.1, ...T('s2-site', 'publish'), true, 'publish'],
    [8.6, ...T('s2-site', 'tick1'), true, 'v1Tick'], [9.6, ...T('s2-site', 'tick2'), true], [10.6, ...T('s2-site', 'tick3'), true],
    [12.2, ...T('s2-site', 'confirm'), true, 'v1Accept'], [14.2, 270, 580]],
});

window.START_SHOTS = { hook, endCard, join, code, foryou, bizfeed, like, follow, profile, business, site, publish, live, inFeed, finale,
  switcher, business2, site2, publish3 };
})();

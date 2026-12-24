/*
 * Feature clip "Track an order" (track.html, 24 Dec 2026), about 1 min:
 * a courier's tracking number, followed on its website with no account, and a
 * guest's booking followed from its private link while the owner confirms.
 *
 * Every screen is the real app (scripts/promo/real/capture-track.mjs, demo
 * data from real/seed.mjs plus the courier and the tour the capture adds);
 * every tap is where the capture tapped.
 *
 *   deliver  t2-deliver  Bole Express: Deliveries → note → New tracking number → Picked up → On the way
 *   track    t2-track    a guest on Bole Express's website: the number → Track → /track/NUMBER
 *   guest    t2-guest    a guest on Simien Trek Tours: Book seats → details → Send → View my booking
 *   confirm  t2-confirm  owner: Confirm at this price → guest: reference, I've paid → owner: payment received → guest: confirmed
 * Needs copy.js, common.js, engine.js, ../real/shots/taps.js and real.js first.
 */
/* eslint-disable */
(function () {
const { realShot, tap: T } = window.REAL;
const STILL = [[0, 1, 180, 320]];
const shot = (spec) => realShot({ ...spec, cam: spec.cam || STILL });
const D = (n) => T('t2-deliver', n), K = (n) => T('t2-track', n), G = (n) => T('t2-guest', n), C = (n) => T('t2-confirm', n);

const hook = () => shot({
  dur: 3, hook: 'track',
  frames: [[0, 't2-track/d']],
  cam: [[0, 1.08, 180, 330], [3, 1, 180, 320]],
});

const deliver = () => shot({
  dur: 12, title: 'qDeliver', step: 1,
  captions: [[0.2, 3.2, 'qa'], [3.3, 6.8, 'qb'], [6.9, 12, 'qc']],
  frames: [[0, 't2-deliver/a'], [1.2, 't2-deliver/b1'], [1.8, 't2-deliver/b2'], [2.6, 't2-deliver/c'], [4.0, 't2-deliver/d'],
    [6.2, 't2-deliver/e'], [8.2, 't2-deliver/f']],
  hand: [[3.4, ...D('new'), true, 'qNew'], [5.6, ...D('picked'), true, 'qPicked'], [7.6, ...D('way'), true, 'qWay'], [9.6, 300, 470]],
});

const track = () => shot({
  dur: 9, title: 'qTrack', step: 2,
  captions: [[0.2, 2.9, 'qd'], [3.0, 5.9, 'qe'], [6.0, 9, 'qf']],
  frames: [[0, 't2-track/a'], [1.4, 't2-track/b1'], [2.0, 't2-track/b2'], [2.8, 't2-track/c'], [4.0, 't2-track/d', { push: true }]],
  hand: [[3.4, ...K('track'), true, 'qTrackBtn'], [5.0, 300, 560]],
});

const guest = () => shot({
  dur: 12, title: 'qGuest', step: 3,
  captions: [[0.2, 3.0, 'qg'], [3.1, 6.0, 'qh'], [6.1, 12, 'qi']],
  frames: [[0, 't2-guest/a'], [1.6, 't2-guest/b'], [3.2, 't2-guest/c1'], [3.8, 't2-guest/c2'], [4.6, 't2-guest/d'],
    [6.0, 't2-guest/e'], [8.0, 't2-guest/f', { push: true }]],
  hand: [[1.0, ...G('book'), true, 'kBook'], [2.2, 320, 600], [4.6, 320, 600], [5.4, ...G('send'), true, 'kSend'], [7.4, ...G('view'), true, 'qView'], [9.0, 300, 560]],
});

const confirm = () => shot({
  dur: 15, title: 'qConfirm', step: 4,
  captions: [[0.2, 3.0, 'qj'], [3.1, 7.9, 'qk'], [8.0, 11.4, 'ql'], [11.5, 15, 'qm']],
  frames: [[0, 't2-confirm/a'], [1.6, 't2-confirm/b'], [3.0, 't2-confirm/c', { push: true }], [4.2, 't2-confirm/d1'], [4.8, 't2-confirm/d2'],
    [5.6, 't2-confirm/e'], [6.8, 't2-confirm/f'], [8.4, 't2-confirm/g', { push: true }], [9.6, 't2-confirm/h'], [11.4, 't2-confirm/i', { push: true }]],
  hand: [[1.0, ...C('confirm'), true, 'qConfirmBtn'], [2.4, 340, 430], [5.5, 340, 430], [6.2, ...C('paid'), true, 'qPaid'], [9.0, ...C('received'), true, 'qReceived'],
    [10.2, 300, 470]],
});

const endCard = () => shot({
  dur: 4.5, endCard: 'track',
  frames: [[0, 't2-confirm/i']],
});

window.TRACK_SHOTS = { hook, deliver, track, guest, confirm, endCard };
})();

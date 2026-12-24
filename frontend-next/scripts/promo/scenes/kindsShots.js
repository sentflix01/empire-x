/*
 * Feature clip "More kinds of business" (kinds.html, 24 Dec 2026), about 1 min:
 * on six businesses' own websites, a customer books a tour, enrols in a class,
 * hires a car, buys a gift card, asks for a quote and applies for a job.
 *
 * Every screen is the real app (scripts/promo/real/capture-kinds.mjs, demo
 * data from real/seed.mjs plus the four businesses, the gift card and the job
 * the capture adds); every tap is where the capture tapped.
 *
 *   tour    k-tour   Simien Trek Tours: Book seats → phone → Send booking request
 *   school  k-class  Bole Language School: Enrol → phone → Send enrolment
 *   rent    k-rent   Addis Car Hire: Check dates → return date → Send booking request
 *   gift    k-gift   Sara Bakery: Gift card → Buy → for Hanna → Order and pay the business
 *   quote   k-quote  Tsehay Architects: what, details, budget → Send request
 *   job     k-job    Dawit Fashion: Apply for Sales assistant → Send application
 * Needs copy.js, common.js, engine.js, ../real/shots/taps.js and real.js first.
 */
/* eslint-disable */
(function () {
const { realShot, tap: T } = window.REAL;
const STILL = [[0, 1, 180, 320]];
const shot = (spec) => realShot({ ...spec, cam: spec.cam || STILL });

/** One kind: the section (a), its form (b), the phone typed (c1, c2), Send (d), the answer (e). */
const kind = (id, title, step, caps, open, rest = [6.6, 300, 150]) => () => shot({
  dur: 9, title, step,
  captions: [[0.2, 2.8, caps[0]], [2.9, 5.9, caps[1]], [6.0, 9, caps[2]]],
  frames: [[0, `${id}/a`], [1.6, `${id}/b`], [3.4, `${id}/c1`], [4.0, `${id}/c2`], [4.8, `${id}/d`], [6.0, `${id}/e`]],
  hand: [[1.0, ...T(id, 'open'), true, open], [5.5, ...T(id, 'send'), true, 'kSend'], rest],
});

const hook = () => shot({
  dur: 3, hook: 'kinds',
  frames: [[0, 'k-rent/a']],
  cam: [[0, 1.08, 180, 330], [3, 1, 180, 320]],
});

const tour = kind('k-tour', 'kTour', 1, ['ka', 'kb', 'kc'], 'kBook');
const school = kind('k-class', 'kClass', 2, ['kd', 'ke', 'kf'], 'kEnrol');
const rent = kind('k-rent', 'kRent', 3, ['kg', 'kh', 'ki'], 'kDates');
const gift = kind('k-gift', 'kGift', 4, ['kj', 'kk', 'kl'], 'kBuy');
const quote = kind('k-quote', 'kQuote', 5, ['km', 'kn', 'ko'], 'kPick');
const job = kind('k-job', 'kJob', 6, ['kp', 'kq', 'kr'], 'kApply');

const endCard = () => shot({
  dur: 4.5, endCard: 'kinds',
  frames: [[0, 'k-tour/e']],
});

window.KINDS_SHOTS = { hook, tour, school, rent, gift, quote, job, endCard };
})();

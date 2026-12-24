/*
 * Feature clip "Safe and private" (safe.html, 24 Dec 2026), about 55 s:
 * report a post, appeal a moderation decision, turn on two-factor sign-in,
 * and download a copy of your data.
 *
 * Every screen is the real app (scripts/promo/real/capture-safe.mjs, demo
 * data from real/seed.mjs plus the spam post and the moderation decision the
 * capture adds); every tap is where the capture tapped.
 *
 *   report     s-report   a friend's spam post → ⋯ → Report post → Spam → Send report
 *   appeal     s-appeal   Privacy & Security → Account standing → Appeal this decision → Send appeal
 *   twoFactor  s-2fa      Two-Factor Authentication → Account → Turn on → password → scan → code
 *   data       s-export   Privacy & Security → Export My Data
 * Needs copy.js, common.js, engine.js, ../real/shots/taps.js and real.js first.
 */
/* eslint-disable */
(function () {
const { realShot, tap: T } = window.REAL;
const STILL = [[0, 1, 180, 320]];
const shot = (spec) => realShot({ ...spec, cam: spec.cam || STILL });
const R = (n) => T('s-report', n), A = (n) => T('s-appeal', n), F = (n) => T('s-2fa', n), E = (n) => T('s-export', n);

const hook = () => shot({
  dur: 3, hook: 'safe',
  frames: [[0, 's-report/b']],
  cam: [[0, 1.08, 180, 330], [3, 1, 180, 320]],
});

const report = () => shot({
  dur: 12, title: 'sReport', step: 1,
  captions: [[0.2, 2.6, 'sa'], [2.7, 4.6, 'sb'], [4.7, 7.6, 'sc'], [7.7, 12, 'sd']],
  frames: [[0, 's-report/b'], [1.6, 's-report/c'], [3.6, 's-report/d'], [5.6, 's-report/e'], [8.2, 's-report/f']],
  hand: [[1.0, ...R('more'), true, 'sMore'], [3.0, ...R('report'), true, 'sReportPost'], [5.0, ...R('spam'), true, 'sSpam'],
    [7.4, ...R('send'), true, 'sSend'], [11.0, 300, 460]],
});

const appeal = () => shot({
  dur: 12, title: 'sAppeal', step: 2,
  captions: [[0.2, 2.8, 'se'], [2.9, 5.0, 'sf'], [5.1, 8.4, 'sg'], [8.5, 12, 'sh']],
  frames: [[0, 's-appeal/a'], [1.6, 's-appeal/b', { push: true }], [3.4, 's-appeal/c'], [5.0, 's-appeal/d1'], [5.6, 's-appeal/d2'],
    [6.2, 's-appeal/d3'], [7.2, 's-appeal/e'], [8.8, 's-appeal/f']],
  hand: [[0.8, ...A('standing'), true, 'sStanding'], [4.2, ...A('appeal'), true, 'sAppealBtn'], [8.2, ...A('send'), true, 'sSendAppeal'],
    [11.0, 300, 460]],
});

const twoFactor = () => shot({
  dur: 15, title: 's2fa', step: 3,
  captions: [[0.2, 3.0, 'si'], [3.1, 6.4, 'sj'], [6.5, 9.0, 'sk'], [9.1, 11.0, 'sl'], [11.1, 15, 'sm']],
  frames: [[0, 's-2fa/a'], [1.6, 's-2fa/b', { push: true }], [3.2, 's-2fa/c'], [4.8, 's-2fa/d'], [6.6, 's-2fa/e'],
    [8.8, 's-2fa/f1'], [9.4, 's-2fa/f2'], [10.0, 's-2fa/g'], [11.4, 's-2fa/h']],
  hand: [[0.8, ...F('row'), true, 's2faRow'], [2.6, ...F('open'), true, 'sOpen'], [4.2, ...F('on'), true, 'sTurnOn'],
    [5.8, ...F('continue'), true, 'sContinue'], [10.6, ...F('confirm'), true, 'sTurnOn'], [11.6, 345, 330]],
});

const data = () => shot({
  dur: 8, title: 'sData', step: 4,
  captions: [[0.2, 2.4, 'sn'], [2.5, 4.6, 'so'], [4.7, 8, 'sp']],
  frames: [[0, 's-export/b'], [2.6, 's-export/c']],
  hand: [[1.6, ...E('export'), true, 'sExport'], [7.0, 300, 470]],
});

const endCard = () => shot({
  dur: 4.5, endCard: 'safe',
  frames: [[0, 's-appeal/f']],
});

window.SAFE_SHOTS = { hook, report, appeal, twoFactor, data, endCard };
})();

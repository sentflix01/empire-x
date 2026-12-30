// Three-year investor model: the single source for figures in docs/investor/ and docs/finance/FINANCIAL_MODEL.md.
// Run: node docs/finance/investor-model.mjs
// Change a number in blocks 1-3, run it again, then update the tables in docs/investor/pitch/FINANCIAL_PROJECTIONS.md.
// All money is USD unless named ETB. There are no real sellers yet: every growth number is an assumption.

// 1. Facts and unit costs. Same values as pricing-model.mjs (sources in PRICING_RESEARCH.md); change both together.
const ETB_PER_USD = 162;
const VAT = 0.15;        // inside the price
const CHAPA_FEE = 0.02;
const PRICE_ETB = { premium: 700, pro: 1_500 }; // backend/lib/subscriptionPlans.ts
const UNIT_COST = { free: 0.092, premium: 0.771, pro: 2.756 }; // one normal business, per month
const PRO_SHARE = 1 / 6;
const CHURN = 0.061;     // of payers, per month

// 2. Assumptions to replace with measured numbers after launch: businesses with a published website at month 12, 24, 36.
const CASES = {
  Bad:    { businesses: [150, 500, 1_500],      paying: 0.03 },
  Normal: { businesses: [500, 2_500, 8_000],    paying: 0.06 },
  Good:   { businesses: [1_000, 6_000, 25_000], paying: 0.10 },
};
const START = 10; // businesses at month 1

// 3. Spending. Bills and team grow with the number of businesses (PRICING_RESEARCH.md sections 2 and 7).
const BILLS = [[0, 385], [1_000, 385], [10_000, 880], [100_000, 5_035]];
const TEAM = [[0, 2_000], [1_000, 2_000], [10_000, 8_000], [100_000, 35_000]];
const MARKETING_MIN = 1_000;  // per month
const COST_PER_NEW_PAYER = 16; // a third of a Premium seller's lifetime value
const ONE_OFF = 15_000;       // company, trademark and legal work, spread over months 1-6
const PRE_SEED = 100_000;

const net = (etb) => (etb / (1 + VAT) - etb * CHAPA_FEE) / ETB_PER_USD;
const exVat = (etb) => etb / (1 + VAT) / ETB_PER_USD;
const mix = (f) => (1 - PRO_SHARE) * f(PRICE_ETB.premium) + PRO_SHARE * f(PRICE_ETB.pro);
const line = (points, x) => {
  const i = Math.max(1, points.findIndex(([n]) => n >= x));
  const [[x0, y0], [x1, y1]] = [points[i - 1], points[i]];
  return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
};
const businessesAt = ([a, b, c], m) => {
  const [m0, v0, m1, v1] = m <= 12 ? [1, START, 12, a] : m <= 24 ? [12, a, 24, b] : [24, b, 36, c];
  return v0 * (v1 / v0) ** ((m - m0) / (m1 - m0)); // steady percentage growth between the points
};

function run({ businesses, paying: share }, { fx = 1, team = 1, paying = share } = {}) {
  const rows = []; let cash = 0; let before = 0;
  for (let m = 1; m <= 36; m += 1) {
    const n = businessesAt(businesses, m);
    const payers = n * paying; const pro = payers * PRO_SHARE;
    const mrr = payers * mix(exVat) * fx;
    const received = payers * mix(net) * fx;
    const serve = (n - payers) * UNIT_COST.free + (payers - pro) * UNIT_COST.premium + pro * UNIT_COST.pro;
    const newPayers = payers - before + before * CHURN; before = payers;
    const marketing = Math.max(MARKETING_MIN, newPayers * COST_PER_NEW_PAYER);
    const spend = serve + line(BILLS, n) + line(TEAM, n) * team + marketing + (m <= 6 ? ONE_OFF / 6 : 0);
    cash += received - spend;
    rows.push({ m, n, payers, newPayers, marketing, mrr, received, spend, result: received - spend, cash });
  }
  return rows;
}
const r0 = (x) => Math.round(x);
const year = (rows, y, key) => rows.slice(y * 12 - 12, y * 12).reduce((s, r) => s + r[key], 0);
const lasts = (rows, money) => { const i = rows.findIndex((r) => r.cash < -money); return i < 0 ? 'past month 36' : `${i} months`; };

console.log('A. End of each year');
console.table(Object.entries(CASES).flatMap(([name, c]) => { const rows = run(c); return [1, 2, 3].map((y) => { const r = rows[y * 12 - 1];
  return { case: name, year: y, businesses: r0(r.n), paying: r0(r.payers), MRR: r0(r.mrr), ARR: r0(r.mrr * 12), received: r0(year(rows, y, 'received')), spend: r0(year(rows, y, 'spend')), result: r0(year(rows, y, 'result')), monthlyLossAtEnd: r0(-r.result), totalCashUsed: r0(-r.cash) }; }); }));

console.log(`B. How long $${PRE_SEED.toLocaleString('en-US')} lasts, and money needed to month 36`);
console.table(Object.entries(CASES).map(([name, c]) => { const rows = run(c); return { case: name, lasts: lasts(rows, PRE_SEED), neededTo36: r0(-Math.min(...rows.map((r) => r.cash))) }; }));

console.log('C. One paying seller');
const each = (p, k) => net(PRICE_ETB[p]) - UNIT_COST[k];
const mixed = (1 - PRO_SHARE) * each('premium', 'premium') + PRO_SHARE * each('pro', 'pro');
console.table(['premium', 'pro'].map((p) => ({ plan: p, mrrBeforeTax: exVat(PRICE_ETB[p]).toFixed(2), received: net(PRICE_ETB[p]).toFixed(2), costToServe: UNIT_COST[p].toFixed(2), left: each(p, p).toFixed(2), lifetimeValue: (each(p, p) / CHURN).toFixed(0), grossMargin: `${(100 * each(p, p) / exVat(PRICE_ETB[p])).toFixed(0)}%` })));
console.log({ mixMrr: mix(exVat).toFixed(2), mixLeft: mixed.toFixed(2), mixLifetimeValue: (mixed / CHURN).toFixed(0), valueToCost: (mixed / CHURN / COST_PER_NEW_PAYER).toFixed(1), paybackMonths: (COST_PER_NEW_PAYER / mixed).toFixed(1) });

console.log('D. Paying sellers needed for a monthly revenue (before tax), and businesses needed at 6% paying');
console.table([1_000, 5_000, 10_000, 25_000].map((t) => { const p = t / mix(exVat); return { MRR: t, paying: r0(p), businesses: r0(p / 0.06) }; }));
console.log('   The old targets at live prices:', [500, 2_500, 10_000].map((p) => `${p} paying = $${r0(p * mix(exVat))} MRR, $${r0(p * 12 * mix(exVat))} ARR`));

console.log('E. Normal case, one change at a time');
console.table([['As modelled', {}], ['Birr loses 25% of its value', { fx: 0.75 }], ['Team costs double', { team: 2 }], ['Half as many sellers pay (3%)', { paying: 0.03 }]].map(([change, o]) => { const rows = run(CASES.Normal, o); return { change, preSeedLasts: lasts(rows, PRE_SEED), neededTo36: r0(-rows[35].cash) }; }));

// Each payer also has to carry the free businesses beside them, so the honest value of a payer is lower than in C.
const freeShare = (paying) => (1 - paying) / paying * UNIT_COST.free;
const free = freeShare(0.06);
console.log('F. Paying sellers needed to cover a monthly spend, after their own cost and their share of free users:');
console.table([2_385, 3_385, 17_700].map((s) => ({ monthlySpend: s, paying: Math.ceil(s / (mixed - free)) })));
console.log('G. One Enterprise contract at ETB 15,000 a month brings, after tax and fee:', net(15_000).toFixed(2));

console.log('H. Pre-seed budget, 18 months');
const eighteen = run(CASES.Normal).slice(0, 18);
const budget = { legal: ONE_OFF, team: r0(eighteen.reduce((s, r) => s + line(TEAM, r.n), 0)), bills: r0(eighteen.reduce((s, r) => s + line(BILLS, r.n), 0)), marketing: 18 * MARKETING_MIN };
console.log({ ...budget, buffer: PRE_SEED - Object.values(budget).reduce((a, b) => a + b, 0) });

console.log('I. One paying seller after the cost of the free businesses, and what marketing really costs for each new payer');
console.table(Object.entries(CASES).map(([name, c]) => {
  const rows = run(c); const left = mixed - freeShare(c.paying); const value = left / CHURN;
  const perPayer = (from, to) => { const part = rows.slice(from, to); const sum = (k) => part.reduce((a, r) => a + r[k], 0); return r0(sum('marketing') / sum('newPayers')); };
  return { case: name, left: left.toFixed(2), value: r0(value), valueToCost: (value / COST_PER_NEW_PAYER).toFixed(1), paybackMonths: (COST_PER_NEW_PAYER / left).toFixed(1), aThirdOfValue: r0(value / 3), marketingYear1: perPayer(0, 12), year2: perPayer(12, 24), year3: perPayer(24, 36), threeYears: perPayer(0, 36) };
}));

console.log('J. Steady state: does any size up to 100,000 businesses break even when team and bills grow as in block 3?');
console.table(Object.entries(CASES).map(([name, c]) => {
  const result = (n) => { const p = n * c.paying; return p * (mixed - freeShare(c.paying)) - line(BILLS, n) - line(TEAM, n) - Math.max(MARKETING_MIN, p * CHURN * COST_PER_NEW_PAYER); };
  const sizes = Array.from({ length: 1_000 }, (_, i) => (i + 1) * 100);
  return { case: name, breakEvenBusinesses: sizes.find((n) => result(n) >= 0) ?? 'none', oneMoreBusinessBrings: (c.paying * (mixed - freeShare(c.paying))).toFixed(2), teamPerBusinessTo10000: ((TEAM[2][1] - TEAM[1][1]) / (TEAM[2][0] - TEAM[1][0])).toFixed(2), teamPerBusinessAfter: ((TEAM[3][1] - TEAM[2][1]) / (TEAM[3][0] - TEAM[2][0])).toFixed(2), resultAt100000: r0(result(100_000)) };
}));

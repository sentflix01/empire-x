// Pricing model for docs/finance/PRICING_RESEARCH.md. Run: node docs/finance/pricing-model.mjs
// Change any number in the first three blocks and run it again. All money is USD unless named ETB.

// 1. Facts from public price pages (sources in the document).
const ETB_PER_USD = 162;
const PRICE = {
  cdnPerMillion: 2, functionPerMillion: 0.6, cpuHour: 0.128, imagePerThousand: 0.08,
  fileGb: 0.0213, egressGb: 0.09, dbGb: 0.125, emailPerThousand: 0.9,
  aiInPerMillion: 0.3, aiOutPerMillion: 2.5,
};
const CHAPA_FEE = 0.02;
const VAT = 0.15;

// 2. Assumptions about use, per business and month. Estimates: replace them with measured numbers after launch.
const VISIT = { pages: 3, cdnRequests: 45, apiCalls: 20, cpuSecondsPerPage: 0.1, originMb: 0.3 };
const USE = {
  'Free, normal':     { visits: 300,    fileGb: 0.03, dbGb: 0.002, photos: 40,     emails: 15,   ai: 3,    supportMin: 0.5 },
  'Free, heavy':      { visits: 5_000,  fileGb: 0.3,  dbGb: 0.01,  photos: 200,    emails: 100,  ai: 60,   supportMin: 2 },
  'Premium, normal':  { visits: 2_000,  fileGb: 0.3,  dbGb: 0.02,  photos: 400,    emails: 80,   ai: 30,   supportMin: 6 },
  'Premium, heavy':   { visits: 30_000, fileGb: 8,    dbGb: 0.3,   photos: 10_000, emails: 1_000, ai: 400, supportMin: 20 },
  'Pro, normal':      { visits: 8_000,  fileGb: 2,    dbGb: 0.1,   photos: 2_000,  emails: 300,  ai: 100,  supportMin: 15 },
  // The most each level could use under the limits recommended in the document.
  'Free, at new limit':    { visits: 3_000,  fileGb: 1,  dbGb: 0.01, photos: 250,    emails: 60,    ai: 20,  supportMin: 1 },
  'Premium, at new limit': { visits: 12_000, fileGb: 10, dbGb: 0.1,  photos: 3_000,  emails: 500,   ai: 100, supportMin: 10 },
  'Pro, at new limit':     { visits: 25_000, fileGb: 40, dbGb: 0.3,  photos: 6_000,  emails: 1_000, ai: 200, supportMin: 20 },
  'Pro, heavy':       { visits: 100_000, fileGb: 40,  dbGb: 2,     photos: 40_000, emails: 4_000, ai: 1_500, supportMin: 60 },
};
const AI_TOKENS = { in: 4_000, out: 700 };
const SUPPORT_PER_HOUR = 2.5;
const PAID_SHARE = { low: 0.03, base: 0.06, high: 0.10 }; // of all businesses; one in six payers is on Pro
const PRO_SHARE = 1 / 6;
const MONTHLY_CHURN = 0.061;

// 3. Monthly bills that do not depend on one user, and the size of servers at each stage.
const STAGES = {
  100:     { servers: 50,    database: 175,   workspace: 45, redis: 19,  tools: 56,  staging: 40,  team: 500 },
  1_000:   { servers: 50,    database: 175,   workspace: 45, redis: 19,  tools: 56,  staging: 40,  team: 2_000 },
  10_000:  { servers: 255,   database: 325,   workspace: 65, redis: 55,  tools: 120, staging: 60,  team: 8_000 },
  100_000: { servers: 1_575, database: 2_000, workspace: 560, redis: 200, tools: 500, staging: 200, team: 35_000 },
};

const usd = (n) => `$${n.toFixed(2)}`;
const net = (etb) => (etb / (1 + VAT) - etb * CHAPA_FEE) / ETB_PER_USD; // after VAT inside the price and the Chapa fee

function variableCost(u) {
  const pages = u.visits * VISIT.pages;
  const infra = u.visits * VISIT.cdnRequests / 1e6 * PRICE.cdnPerMillion
    + pages / 1e6 * PRICE.functionPerMillion + pages * VISIT.cpuSecondsPerPage / 3600 * PRICE.cpuHour
    + u.photos * 3 / 1000 * PRICE.imagePerThousand
    + u.fileGb * PRICE.fileGb + u.dbGb * PRICE.dbGb + u.visits * VISIT.originMb / 1024 * PRICE.egressGb
    + u.emails / 1000 * PRICE.emailPerThousand
    + u.ai * (AI_TOKENS.in * PRICE.aiInPerMillion + AI_TOKENS.out * PRICE.aiOutPerMillion) / 1e6;
  const support = u.supportMin / 60 * SUPPORT_PER_HOUR;
  return { infra, support, total: infra + support };
}
const cost = Object.fromEntries(Object.entries(USE).map(([k, u]) => [k, variableCost(u)]));

console.log('\nA. Cost that grows with one business, per month');
console.table(Object.fromEntries(Object.entries(cost).map(([k, c]) => [k, { infra: usd(c.infra), support: usd(c.support), total: usd(c.total), ETB: Math.round(c.total * ETB_PER_USD) }])));

function stage(n, share, premiumEtb, proEtb) {
  const s = STAGES[n];
  const paid = n * share; const pro = paid * PRO_SHARE; const premium = paid - pro; const free = n - paid;
  const shared = s.servers + s.database + s.workspace + s.redis + s.tools + s.staging;
  const variable = free * cost['Free, normal'].total + premium * cost['Premium, normal'].total + pro * cost['Pro, normal'].total;
  const revenue = premium * net(premiumEtb) + pro * net(proEtb);
  return { n, paid, shared, variable, team: s.team, revenue, beforeTeam: revenue - shared - variable, result: revenue - shared - variable - s.team };
}

console.log('B. Whole platform, per month (Premium ETB 500, Pro ETB 1,000; 6% of businesses pay)');
console.table(Object.keys(STAGES).map(Number).map((n) => {
  const r = stage(n, PAID_SHARE.base, 500, 1000);
  return { businesses: n, paying: Math.round(r.paid), shared: usd(r.shared), users: usd(r.variable), platformPerBusiness: usd((r.shared + r.variable) / n), team: usd(r.team), revenue: usd(r.revenue), beforeTeam: usd(r.beforeTeam), result: usd(r.result) };
}));

console.log('C. Profit on one paying business, per month, after VAT, Chapa fee and its own cost');
const prices = [[500, 1000], [500, 1500], [700, 1500], [900, 2000]];
console.table(prices.map(([a, b]) => ({ premium: a, pro: b,
  premiumNet: usd(net(a)), premiumProfit: usd(net(a) - cost['Premium, normal'].total), premiumHeavy: usd(net(a) - cost['Premium, heavy'].total), premiumAtLimit: usd(net(a) - cost['Premium, at new limit'].total),
  proNet: usd(net(b)), proProfit: usd(net(b) - cost['Pro, normal'].total), proHeavy: usd(net(b) - cost['Pro, heavy'].total), proAtLimit: usd(net(b) - cost['Pro, at new limit'].total),
  premiumLifetime: usd((net(a) - cost['Premium, normal'].total) / MONTHLY_CHURN), maxPerSale: usd((net(a) - cost['Premium, normal'].total) / MONTHLY_CHURN / 3) })));

console.log('D. Result per month after team cost, by price and share that pays');
console.table(prices.flatMap(([a, b]) => Object.entries(PAID_SHARE).map(([k, p]) => ({ price: `${a} / ${b}`, pays: `${p * 100}%`,
  '1,000': Math.round(stage(1_000, p, a, b).result), '10,000': Math.round(stage(10_000, p, a, b).result), '100,000': Math.round(stage(100_000, p, a, b).result) }))));

console.log('E. Paying businesses needed to cover shared bills and team (each payer brings its free users at 6%)');
const free = (1 - PAID_SHARE.base) / PAID_SHARE.base * cost['Free, normal'].total;
console.table(prices.map(([a, b]) => {
  const each = (1 - PRO_SHARE) * (net(a) - cost['Premium, normal'].total) + PRO_SHARE * (net(b) - cost['Pro, normal'].total) - free;
  const s = STAGES[1_000]; const m = STAGES[10_000];
  const shared = (x) => x.servers + x.database + x.workspace + x.redis + x.tools + x.staging;
  return { price: `${a} / ${b}`, profitEach: usd(each), launchBillsOnly: Math.ceil(shared(s) / each), launchWithTeam: Math.ceil((shared(s) + s.team) / each), growthWithTeam: Math.ceil((shared(m) + m.team) / each) };
}));
console.log('F. Storage bill per month at the amounts plans named before 23 Dec 2026 (no plan names one now, and the app has no limit):', { Free5GB: usd(5 * PRICE.fileGb), Premium50GB: usd(50 * PRICE.fileGb), Pro500GB: usd(500 * PRICE.fileGb) });

console.log('G. The AI limit today is 50 chats an hour for each user. One user at that limit all month:', usd(50 * 24 * 30 * (AI_TOKENS.in * PRICE.aiInPerMillion + AI_TOKENS.out * PRICE.aiOutPerMillion) / 1e6));
const usdNet = (p) => p * (1 - 0.029) - 0.3;
console.log('H. USD plans after a standard card fee of 2.9% + $0.30:', Object.fromEntries([5, 10, 9, 19].map((p) => [`$${p}`, usd(usdNet(p))])));

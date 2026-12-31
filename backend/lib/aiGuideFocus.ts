/**
 * Sends the AI guide only the page and flow knowledge a question needs.
 *
 * The guide prompt (lib/aiGuidePrompt.ts) is about 26,500 characters, and
 * nearly half of it is PAGE-BY-PAGE and FLOWS entries that each cover one area
 * (cart, orders, wallet, showroom...). Every question used to carry all of
 * them. Here each entry is matched to topics by the words that name its
 * subject (a flow's title and steps, a page entry's first sentence), so
 * the verified wording is never edited. Only entries on the topics of the
 * recent question and the current page are kept.
 *
 * Safety rules:
 * - Core sections (identity, tone, rules, platform map, limits, escalation...)
 *   are always sent in full.
 * - An entry whose subject matches no topic is general guidance and is
 *   always sent.
 * - When the recent question names no known topic (a vague follow-up, or a
 *   question in Amharic), nothing is removed: the full prompt is sent.
 */

const TOPICS: Record<string, RegExp> = {
  auth: /\b(sign[ -]?(in|up)|log[ -]?in|register|registration|password|verif\w*|forgot|reset)\b/i,
  account: /\b(settings?|account|privacy|last seen|(my|share|sharing|friends?'?s?) location|location sharing|where i am|export my data|notifications?)\b/i,
  cart: /\b(cart|check ?out|cash on delivery|payments?)\b/i,
  product: /\b(marketplace|products?|listing|list a product|bookmarks?|product reviews?|leave a review|reviews? (tab|section)|ai generate)\b/i,
  orders: /\b(orders?|return requests?|request a return|returns? (option|tab)|refunds?|deliver(y|ies)?|tracking|my sales|my purchases)\b/i,
  wallet: /\b(wallet|top ?up|withdraw(al)?|balance|chapa|stripe|payout)\b/i,
  showroom: /\b(showrooms?|website|template|builder|wizard|publish\w*|export html)\b/i,
  landing: /\b(landing page|theme|dark|light|language)\b/i,
};

const PAGE_TOPICS: Array<[RegExp, string]> = [
  [/^\/(cart|checkout)/, 'cart'],
  [/^\/(marketplace|products?)/, 'product'],
  [/^\/orders/, 'orders'],
  [/^\/wallet/, 'wallet'],
  [/^\/showrooms?/, 'showroom'],
  [/^\/(settings|account)/, 'account'],
  [/^\/(login|register|forgot|reset)/, 'auth'],
  [/^\/landing/, 'landing'],
];

const FOCUSED_SECTIONS = ['PAGE-BY-PAGE KNOWLEDGE AND ACTIONS', 'FLOWS AND WALKTHROUGHS'];
const TOUR_SECTION = 'TOUR MODE';

export function topicsOf(text: string): Set<string> {
  const found = new Set<string>();
  for (const [topic, pattern] of Object.entries(TOPICS)) if (pattern.test(text)) found.add(topic);
  return found;
}

export interface GuideFocus {
  /** The last few user messages; their words pick the topics. */
  question?: string;
  page?: string;
  tourMode?: boolean;
}

/** Section headers are the all-caps lines of the prompt. */
function isHeader(line: string): boolean {
  return /^[A-Z][A-Z0-9 ,/&()-]+$/.test(line) && line.length < 60;
}

/**
 * Splits a section body into units, each with the text that names its subject.
 * PAGE-BY-PAGE: one "- " line per unit; its first sentence names the page
 * ("The cart can...", "Wallet shows..."). FLOWS: one blank-separated block per
 * unit; its title and steps name the flow ("Use the wallet:" ...).
 */
function unitsOf(section: string, body: string[]): Array<{ lines: string[]; subject: string }> {
  if (section === 'PAGE-BY-PAGE KNOWLEDGE AND ACTIONS') {
    return body.map((line) => ({
      lines: [line],
      subject: line.startsWith('- ') ? line.slice(2).split(/(?<=\.)\s/)[0] : '',
    }));
  }
  const units: Array<{ lines: string[]; subject: string }> = [];
  let block: string[] = [];
  const flush = () => { if (block.length) units.push({ lines: block, subject: /:$/.test(block[0]) ? block.join(' ') : '' }); block = []; };
  for (const line of body) {
    if (!line.trim()) { flush(); units.push({ lines: [line], subject: '' }); } else block.push(line);
  }
  flush();
  return units;
}

/**
 * Returns the prompt with only the relevant PAGE-BY-PAGE and FLOWS entries,
 * and without TOUR MODE unless a tour is active or asked about. Returns the
 * prompt unchanged when the question names no known topic.
 */
export function focusGuidePrompt(prompt: string, focus: GuideFocus): string {
  const wanted = topicsOf(focus.question ?? '');
  if (!wanted.size) return prompt;
  for (const [pattern, topic] of PAGE_TOPICS) if (focus.page && pattern.test(focus.page)) wanted.add(topic);
  const keepTour = focus.tourMode || /\b(tour|guide)\b/i.test(focus.question ?? '');

  const lines = prompt.split('\n');
  const out: string[] = [];
  let section = '';
  let body: string[] = [];
  const flushSection = () => {
    if (section === TOUR_SECTION && !keepTour) { out.pop(); body = []; return; }
    if (!FOCUSED_SECTIONS.includes(section)) { out.push(...body); body = []; return; }
    for (const unit of unitsOf(section, body)) {
      const topics = topicsOf(unit.subject);
      if (!topics.size || [...topics].some((t) => wanted.has(t))) out.push(...unit.lines);
    }
    body = [];
  };
  for (const line of lines) {
    if (isHeader(line)) {
      flushSection();
      section = line;
      out.push(line);
    } else {
      body.push(line);
    }
  }
  flushSection();
  return out.join('\n').replace(/\n{3,}/g, '\n\n');
}

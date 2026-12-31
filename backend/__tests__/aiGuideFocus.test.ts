/**
 * The AI guide sends only the page and flow knowledge a question needs
 * (lib/aiGuideFocus.ts). These cases pin that each common question still gets
 * the verified facts its answer depends on, and the safety rules.
 */
import fs from 'fs';
import path from 'path';
import { AI_GUIDE_SYSTEM_PROMPT, buildAiGuideSystemPrompt } from '../lib/aiGuidePrompt';
import { focusGuidePrompt } from '../lib/aiGuideFocus';

const CASES: Array<{ q: string; page: string; must: string[] }> = [
  { q: 'How do I check out?', page: '/cart', must: ['Browse and order:', 'The cart can change quantities'] },
  { q: 'How do I pay for my cart?', page: '/marketplace', must: ['Browse and order:', 'The cart can change quantities'] },
  { q: 'How do I add a product?', page: '/feed', must: ['List a product:', 'Product listing form supports'] },
  { q: 'How do I bookmark a product?', page: '/marketplace', must: ['The bookmark button'] },
  { q: 'How do I leave a review?', page: '/products/x', must: ['Leave a product review:', 'Product reviews are shown'] },
  { q: 'How do I edit my showroom?', page: '/showroom/abc', must: ['Build a showroom:'] },
  { q: 'How do I export my showroom as HTML?', page: '/showroom/abc', must: ['For HTML export'] },
  { q: 'How do I withdraw money?', page: '/wallet', must: ['Use the wallet:', 'Wallet shows balance'] },
  { q: 'How do I top up my wallet?', page: '/feed', must: ['Use the wallet:'] },
  { q: 'Where is my order?', page: '/orders', must: ['Manage an order:', 'Orders has My Sales'] },
  { q: 'How do I track my delivery?', page: '/orders', must: ['delivery tracking'] },
  { q: 'Can I get a refund?', page: '/orders', must: ['Request a return:', 'Buyers can request a return'] },
  { q: 'How do I sign up?', page: '/landing', must: ['Sign up (verified at a high level):', 'Registration passwords must'] },
  { q: 'I forgot my password', page: '/login', must: ['Sign in and recovery:', 'Sign-in accepts email'] },
  { q: 'How do I change my password?', page: '/settings', must: ['Account settings show', 'Sign in and recovery:'] },
  { q: 'How do I delete my account?', page: '/settings', must: ['Export My Data downloads'] },
  { q: 'Who can see my last seen?', page: '/settings', must: ['Privacy & Security contains'] },
  { q: 'Who can see my location?', page: '/privacy', must: ['My location in Privacy & Security', 'never say where a person is'] },
  { q: 'Can people on the marketplace see my location?', page: '/marketplace', must: ['My location in Privacy & Security'] },
  { q: 'How do I share location with a friend while I wait for my order?', page: '/orders', must: ['My location in Privacy & Security'] },
  { q: 'How do I switch to dark mode?', page: '/landing', must: ['light/dark theme'] },
];

// Always sent: sections every answer relies on, and general guidance entries.
const ALWAYS = [
  'IDENTITY AND PURPOSE', 'TONE AND STYLE', 'PLATFORM MAP', 'LIMITS AND RULES', 'ESCALATION', 'BEHAVIOR RULES',
  'Only state the following verified behaviors:', 'On a not-found page',
];

describe('focused AI guide prompt', () => {
  it.each(CASES)('"$q" keeps the facts its answer needs', ({ q, page, must }) => {
    const focused = focusGuidePrompt(AI_GUIDE_SYSTEM_PROMPT, { question: q, page });
    for (const fact of [...must, ...ALWAYS]) expect(focused).toContain(fact);
  });

  it('is about a third smaller on average for these questions', () => {
    const sizes = CASES.map(({ q, page }) => focusGuidePrompt(AI_GUIDE_SYSTEM_PROMPT, { question: q, page }).length);
    const saved = 1 - sizes.reduce((a, b) => a + b, 0) / sizes.length / AI_GUIDE_SYSTEM_PROMPT.length;
    expect(saved).toBeGreaterThan(0.25);
  });

  it('drops knowledge for other areas', () => {
    const focused = focusGuidePrompt(AI_GUIDE_SYSTEM_PROMPT, { question: 'How do I add a product?', page: '/feed' });
    expect(focused).not.toContain('Use the wallet:');
    expect(focused).not.toContain('Request a return:');
    expect(focused).not.toContain('TOUR MODE');
  });

  it('sends the full prompt when the question names no known topic (vague, or in Amharic)', () => {
    for (const question of ['hi', 'and then?', 'ምርት እንዴት እጨምራለሁ?', '']) {
      expect(focusGuidePrompt(AI_GUIDE_SYSTEM_PROMPT, { question, page: '/cart' })).toBe(AI_GUIDE_SYSTEM_PROMPT);
    }
  });

  it('keeps tour instructions during a tour or when asked about one', () => {
    expect(focusGuidePrompt(AI_GUIDE_SYSTEM_PROMPT, { question: 'How do I add a product?', tourMode: true })).toContain('TOUR MODE');
    expect(focusGuidePrompt(AI_GUIDE_SYSTEM_PROMPT, { question: 'Start the guided tour for products' })).toContain('TOUR MODE');
  });

  it('adds the current page\'s topic to the question\'s', () => {
    const focused = focusGuidePrompt(AI_GUIDE_SYSTEM_PROMPT, { question: 'How do I add a product?', page: '/wallet' });
    expect(focused).toContain('Use the wallet:');
    expect(focused).toContain('List a product:');
  });

  it('never edits the verified wording: every kept line is a line of the full prompt', () => {
    const full = new Set(AI_GUIDE_SYSTEM_PROMPT.split('\n'));
    for (const { q, page } of CASES) {
      for (const line of focusGuidePrompt(AI_GUIDE_SYSTEM_PROMPT, { question: q, page }).split('\n')) {
        expect(full.has(line)).toBe(true);
      }
    }
  });

  it('gives the contact address that the website shows', () => {
    const identity = fs.readFileSync(path.join(__dirname, '../../frontend-next/lib/legalIdentity.ts'), 'utf8');
    const shown = /CONTACT_EMAIL = '([^']+)'/.exec(identity)?.[1];
    expect(AI_GUIDE_SYSTEM_PROMPT.match(/[\w.]+@[\w.]+\w/g)).toEqual([shown]);
  });

  it('is used by buildAiGuideSystemPrompt, with the session hints kept', () => {
    const prompt = buildAiGuideSystemPrompt({ page: '/feed', language: 'en' }, 'How do I add a product?');
    expect(prompt).toContain('List a product:');
    expect(prompt).not.toContain('Use the wallet:');
    expect(prompt).toContain('Current page: /feed');
    expect(buildAiGuideSystemPrompt({}, 'hi')).toBe(AI_GUIDE_SYSTEM_PROMPT);
  });
});

/**
 * NB-003: outgoing business webhooks are never sent. While nothing calls
 * queueWebhookDelivery, the plans must say "coming soon" and creating one must
 * stay off. When sending is built, change all three together.
 */
import fs from 'fs';
import path from 'path';
import { COMING_SOON_FEATURES } from '../lib/subscriptionPlans';

const root = path.join(__dirname, '..');
const read = (f: string) => fs.readFileSync(path.join(root, f), 'utf8');

it('plans do not sell webhooks while nothing sends them', () => {
  const callers = ['routes', 'lib', 'services', 'scripts'].flatMap((dir) => fs.readdirSync(path.join(root, dir))
    .filter((f) => /\.(ts|js)$/.test(f)).map((f) => `${dir}/${f}`))
    .filter((f) => f !== 'lib/queue.ts' && /queueWebhookDelivery\s*\(/.test(read(f)));
  if (callers.length === 0) {
    expect(COMING_SOON_FEATURES).toEqual(expect.arrayContaining(['Webhook outbound events', 'Business API keys']));
    expect(read('routes/businessWebhooks.ts')).toMatch(/business_integrations/);
  }
});

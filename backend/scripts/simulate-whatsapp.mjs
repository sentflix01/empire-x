/**
 * Plays the phone for WhatsApp sign-in on a developer's machine (lib/whatsappLogin.ts). Needs no Meta account; the
 * server accepts it only in development with no WHATSAPP_* setting.
 *
 *   node scripts/simulate-whatsapp.mjs send "Nodbusiness NB-7KQ2M9XA" [+251911223344]
 *   node scripts/simulate-whatsapp.mjs tap <attempt id> <number> [+251911223344]
 */
import crypto from 'node:crypto';

const [action, first, ...rest] = process.argv.slice(2);
if (!first || !['send', 'tap'].includes(action) || (action === 'tap' && !rest[0])) {
  console.error('Usage: send "<message>" [phone]   |   tap <attempt id> <number> [phone]');
  process.exit(1);
}
const phone = (action === 'send' ? rest[0] : rest[1]) ?? '+251911223344';
const from = phone.replace(/\D/g, '');
const message = action === 'send'
  ? { from, type: 'text', text: { body: first } }
  : { from, type: 'interactive', interactive: { type: 'button_reply', button_reply: { id: `nb:${first}:${rest[0]}`, title: rest[0] } } };
const body = JSON.stringify({
  object: 'whatsapp_business_account',
  entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: 'local' }, messages: [message] } }] }],
});
const res = await fetch(`${process.env.API_URL ?? 'http://localhost:3001'}/api/webhooks/whatsapp`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': `sha256=${crypto.createHmac('sha256', 'local-whatsapp-secret').update(body).digest('hex')}` },
  body,
});
console.log(res.ok ? `OK: ${action} from ${phone}` : `Refused: HTTP ${res.status}`);

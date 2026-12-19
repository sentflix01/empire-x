/** Browser push addresses only (audit NB-529). */
import { arePushKeysValid, isAllowedPushEndpoint } from '../lib/pushEndpoint';

describe('isAllowedPushEndpoint', () => {
  afterEach(() => { delete process.env.PUSH_EXTRA_HOSTS; });

  it.each([
    'https://fcm.googleapis.com/fcm/send/abc',
    'https://updates.push.services.mozilla.com/wpush/v2/abc',
    'https://web.push.apple.com/QAbc',
    'https://wns2-par02p.notify.windows.com/w/?token=abc',
    'https://fcm.googleapis.com:443/fcm/send/abc',
  ])('accepts %s', (url) => expect(isAllowedPushEndpoint(url)).toBe(true));

  it.each([
    'http://fcm.googleapis.com/fcm/send/abc',
    'https://fcm.googleapis.com:8443/x',
    'https://user:pw@fcm.googleapis.com/x',
    'https://fcm.googleapis.com.evil.test/x',
    'https://notify.windows.com/x',
    'https://evilpush.apple.com.evil.test/x',
    'https://169.254.169.254/latest/meta-data',
    'https://localhost/x',
    'not a url',
    `https://fcm.googleapis.com/${'a'.repeat(2100)}`,
    42,
  ])('refuses %s', (url) => expect(isAllowedPushEndpoint(url)).toBe(false));

  it('accepts a host added with PUSH_EXTRA_HOSTS', () => {
    process.env.PUSH_EXTRA_HOSTS = 'push.example.org, other.example.org';
    expect(isAllowedPushEndpoint('https://push.example.org/x')).toBe(true);
    expect(isAllowedPushEndpoint('https://sub.push.example.org/x')).toBe(false);
  });
});

describe('arePushKeysValid', () => {
  it('accepts browser-shaped keys and refuses others', () => {
    expect(arePushKeysValid({ p256dh: `B${'A'.repeat(86)}`, auth: 'A'.repeat(22) })).toBe(true);
    expect(arePushKeysValid({ p256dh: 'p', auth: 'a' })).toBe(false);
    expect(arePushKeysValid({ p256dh: `B${'A'.repeat(80)}<script>`, auth: 'A'.repeat(22) })).toBe(false);
    expect(arePushKeysValid(null)).toBe(false);
  });
});

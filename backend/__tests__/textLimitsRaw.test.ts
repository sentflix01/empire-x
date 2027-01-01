import textLimits from '../middleware/textLimits';
import { redactUrl } from '../lib/redact';

it('does not walk the raw bytes of a webhook', () => {
  const next = jest.fn();
  const body = Buffer.alloc(3 * 1024 * 1024);
  const entries = jest.spyOn(Object, 'entries');
  textLimits({ body } as never, {} as never, next);
  const walked = entries.mock.calls.some(([o]) => o === (body as unknown));
  entries.mockRestore();
  expect(next).toHaveBeenCalled();
  expect(walked).toBe(false);
});

it("keeps Meta's verify token out of the logs", () => {
  expect(redactUrl('/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=s3cret')).not.toContain('s3cret');
});

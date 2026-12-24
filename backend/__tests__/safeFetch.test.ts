/**
 * services/safeFetch (audit NB-080): the address checked is the address used,
 * the body is capped and the request has a deadline. No network is used: DNS
 * is mocked, and the body and timeout cases use a fake https.request.
 */
import dns from 'dns';
import https from 'https';
import { EventEmitter } from 'events';
import { PassThrough } from 'stream';
import { safeFetch, guardedLookup, SsrfBlockedError, ResponseTooLargeError } from '../services/safeFetch';

afterEach(() => { jest.restoreAllMocks(); });

function fakeRequest(status: number, chunks: string[], headers: Record<string, string> = {}, hang = false) {
  jest.spyOn(https, 'request').mockImplementation(((_url: unknown, _opts: unknown, onResponse: (res: unknown) => void) => {
    const req = Object.assign(new EventEmitter(), {
      write: jest.fn(),
      end: () => {
        if (hang) return;
        const res = Object.assign(new PassThrough(), { statusCode: status, statusMessage: 'OK', headers });
        onResponse(res);
        for (const c of chunks) res.write(c);
        res.end();
      },
      destroy: jest.fn(),
    });
    return req;
  }) as unknown as typeof https.request);
}

describe('safeFetch', () => {
  it('refuses a name that resolves to a public address when checked and a private one when connecting (DNS rebinding)', async () => {
    jest.spyOn(dns.promises, 'lookup').mockResolvedValue([{ address: '93.184.216.34', family: 4 }] as never);
    jest.spyOn(dns, 'lookup').mockImplementation(((_h: string, _o: unknown, cb: (e: null, a: dns.LookupAddress[]) => void) => {
      cb(null, [{ address: '127.0.0.1', family: 4 }]);
    }) as unknown as typeof dns.lookup);
    await expect(safeFetch('https://rebind.example/items')).rejects.toBeInstanceOf(SsrfBlockedError);
  });

  it('refuses a private address before connecting', async () => {
    await expect(safeFetch('https://10.0.0.5/items')).rejects.toBeInstanceOf(SsrfBlockedError);
    await expect(safeFetch('http://example.com/')).rejects.toBeInstanceOf(SsrfBlockedError);
  });

  it('the connection lookup passes public addresses on and blocks any private one in the list', (done) => {
    jest.spyOn(dns, 'lookup').mockImplementation(((_h: string, _o: unknown, cb: (e: null, a: dns.LookupAddress[]) => void) => {
      cb(null, [{ address: '93.184.216.34', family: 4 }, { address: '192.168.1.1', family: 4 }]);
    }) as unknown as typeof dns.lookup);
    (guardedLookup as unknown as (h: string, o: object, cb: (err: Error | null) => void) => void)('mixed.example', {}, (err) => {
      expect(err).toBeInstanceOf(SsrfBlockedError);
      done();
    });
  });

  it('reads a normal JSON answer', async () => {
    jest.spyOn(dns.promises, 'lookup').mockResolvedValue([{ address: '93.184.216.34', family: 4 }] as never);
    fakeRequest(200, ['[{"name":', '"A"}]']);
    const res = await safeFetch('https://api.example/items');
    expect(res.ok).toBe(true);
    expect(await res.json()).toEqual([{ name: 'A' }]);
  });

  it('stops reading a body larger than the cap', async () => {
    jest.spyOn(dns.promises, 'lookup').mockResolvedValue([{ address: '93.184.216.34', family: 4 }] as never);
    fakeRequest(200, ['x'.repeat(600), 'x'.repeat(600)]);
    await expect(safeFetch('https://api.example/big', { maxBytes: 1000 })).rejects.toBeInstanceOf(ResponseTooLargeError);
  });

  it('refuses a declared Content-Length over the cap without reading', async () => {
    jest.spyOn(dns.promises, 'lookup').mockResolvedValue([{ address: '93.184.216.34', family: 4 }] as never);
    fakeRequest(200, [], { 'content-length': '5000000' });
    await expect(safeFetch('https://api.example/big')).rejects.toBeInstanceOf(ResponseTooLargeError);
  });

  it('gives up after the deadline', async () => {
    jest.spyOn(dns.promises, 'lookup').mockResolvedValue([{ address: '93.184.216.34', family: 4 }] as never);
    fakeRequest(200, [], {}, true);
    await expect(safeFetch('https://api.example/slow', { timeoutMs: 30 })).rejects.toMatchObject({ name: 'TimeoutError' });
  });

  it('with readBody false, answers with the status only', async () => {
    jest.spyOn(dns.promises, 'lookup').mockResolvedValue([{ address: '93.184.216.34', family: 4 }] as never);
    fakeRequest(204, ['ignored']);
    const res = await safeFetch('https://hooks.example/in', { method: 'POST', body: '{}', readBody: false });
    expect(res).toMatchObject({ ok: true, status: 204 });
    expect(await res.text()).toBe('');
  });
});

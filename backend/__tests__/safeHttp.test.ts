/**
 * safeHttp: outbound HTTPS to tenant-supplied URLs.
 * Covers the DNS-rebinding gap (the address is checked when the socket
 * connects, not only beforehand), redirects and the response size cap.
 */
import { EventEmitter } from 'events';
import dns from 'dns';
import https from 'https';
import { safeHttpsRequest, pinnedLookup, SafeHttpError } from '../services/safeHttp';

type LookupCb = (err: NodeJS.ErrnoException | null, addresses: dns.LookupAddress[]) => void;

function mockDns(addresses: dns.LookupAddress[]) {
  return jest.spyOn(dns, 'lookup').mockImplementation(((_host: string, _opts: unknown, cb: LookupCb) => {
    cb(null, addresses);
  }) as unknown as typeof dns.lookup);
}

afterEach(() => jest.restoreAllMocks());

describe('safeHttpsRequest: URL checks', () => {
  test('refuses plain http', async () => {
    await expect(safeHttpsRequest('http://example.com/')).rejects.toMatchObject({ code: 'non_https_scheme' });
  });

  test('refuses malformed URLs', async () => {
    await expect(safeHttpsRequest('not a url')).rejects.toMatchObject({ code: 'malformed_url' });
  });

  test.each(['https://127.0.0.1/', 'https://10.1.2.3/', 'https://169.254.169.254/latest/meta-data', 'https://[::1]/', 'https://localhost/'])(
    'refuses blocked address %s without connecting',
    async (url) => {
      const spy = jest.spyOn(https, 'request');
      await expect(safeHttpsRequest(url)).rejects.toMatchObject({ code: 'blocked_address' });
      expect(spy).not.toHaveBeenCalled();
    },
  );
});

describe('pinnedLookup', () => {
  test('rejects when any resolved address is private', (done) => {
    mockDns([{ address: '93.184.216.34', family: 4 }, { address: '10.0.0.5', family: 4 }]);
    pinnedLookup('mixed.test', {}, (err) => {
      expect(err).toMatchObject({ code: 'ESSRFBLOCKED' });
      done();
    });
  });

  test('returns the first public address', (done) => {
    mockDns([{ address: '93.184.216.34', family: 4 }]);
    pinnedLookup('ok.test', {}, (err, address, family) => {
      expect(err).toBeNull();
      expect(address).toBe('93.184.216.34');
      expect(family).toBe(4);
      done();
    });
  });

  test('returns the full list when the socket asks for all addresses', (done) => {
    const list = [{ address: '93.184.216.34', family: 4 }, { address: '2606:2800:220:1::1', family: 6 }];
    mockDns(list);
    (pinnedLookup as unknown as (h: string, o: object, cb: (e: unknown, a: unknown) => void) => void)(
      'ok.test', { all: true }, (err, addresses) => {
        expect(err).toBeNull();
        expect(addresses).toEqual(list);
        done();
      },
    );
  });
});

describe('DNS rebinding', () => {
  test('a host that resolves to loopback at connect time is refused', async () => {
    // The check runs inside the socket's own lookup, so whatever an earlier
    // validateUrl() saw, the connection itself cannot reach a private address.
    mockDns([{ address: '127.0.0.1', family: 4 }]);
    await expect(safeHttpsRequest('https://rebind.attacker.test/', { timeoutMs: 2_000 }))
      .rejects.toMatchObject({ code: 'blocked_address' });
  });
});

/** Replace https.request with a fake that answers with the given status, headers and chunks. */
function fakeResponse(status: number, headers: Record<string, string>, chunks: string[]) {
  return jest.spyOn(https, 'request').mockImplementation(((_url: unknown, _opts: unknown, onRes: (r: EventEmitter) => void) => {
    const req = new EventEmitter() as EventEmitter & { write: jest.Mock; end: () => void; destroy: jest.Mock };
    req.write = jest.fn();
    req.destroy = jest.fn();
    req.end = () => {
      const res = new EventEmitter() as EventEmitter & { statusCode: number; headers: Record<string, string>; resume: () => void };
      res.statusCode = status;
      res.headers = headers;
      res.resume = () => undefined;
      onRes(res);
      setImmediate(() => {
        for (const c of chunks) res.emit('data', Buffer.from(c));
        res.emit('end');
      });
    };
    return req;
  }) as unknown as typeof https.request);
}

describe('safeHttpsRequest: responses', () => {
  test('returns status and body', async () => {
    fakeResponse(200, { 'content-type': 'application/json' }, ['{"a":', '1}']);
    const res = await safeHttpsRequest('https://api.example.com/items');
    expect(res).toMatchObject({ status: 200, ok: true, body: '{"a":1}' });
  });

  test('passes the pinned lookup, never a pooled agent', async () => {
    const spy = fakeResponse(200, {}, ['ok']);
    await safeHttpsRequest('https://api.example.com/items');
    const opts = spy.mock.calls[0][1] as { lookup: unknown; agent: unknown };
    expect(opts.lookup).toBe(pinnedLookup);
    expect(opts.agent).toBe(false);
  });

  test('refuses redirects', async () => {
    fakeResponse(302, { location: 'https://169.254.169.254/' }, []);
    await expect(safeHttpsRequest('https://api.example.com/')).rejects.toMatchObject({ code: 'redirect_not_allowed', status: 302 });
  });

  test('refuses a declared Content-Length over the cap', async () => {
    fakeResponse(200, { 'content-length': '5000' }, []);
    await expect(safeHttpsRequest('https://api.example.com/', { maxBytes: 1000 })).rejects.toMatchObject({ code: 'response_too_large' });
  });

  test('stops reading a streamed body over the cap', async () => {
    fakeResponse(200, {}, ['x'.repeat(600), 'x'.repeat(600)]);
    await expect(safeHttpsRequest('https://api.example.com/', { maxBytes: 1000 })).rejects.toBeInstanceOf(SafeHttpError);
  });

  test('returns non-2xx as ok: false', async () => {
    fakeResponse(503, {}, ['busy']);
    const res = await safeHttpsRequest('https://api.example.com/');
    expect(res).toMatchObject({ status: 503, ok: false });
  });
});

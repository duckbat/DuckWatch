import assert from 'node:assert/strict';
import { testD1 } from './helpers/d1.mjs';
import { lib } from './helpers/lib.mjs';

const { readJsonBody, hasBearerToken, RequestError } = await lib('server/request');
const { purgeRateSlots, takeRateSlot, visitorKey } = await lib('server/rate-limit');
const { withSecurityHeaders } = await lib('server/security-headers');

// Body size is counted from the bytes received, whatever Content-Length claims.
const streamed = (text, headers = {}) =>
  new Request('https://x.test/', { method: 'POST', body: text, headers, duplex: 'half' });
assert.deepEqual(await readJsonBody(streamed('{"a":1}'), 100), { a: 1 });
const lying = new Request('https://x.test/', {
  method: 'POST',
  duplex: 'half',
  body: new ReadableStream({
    start(c) {
      c.enqueue(new TextEncoder().encode(`{"a":"${'x'.repeat(500)}"}`));
      c.close();
    },
  }),
});
await assert.rejects(readJsonBody(lying, 100), (e) => e instanceof RequestError && e.status === 413);
await assert.rejects(readJsonBody(streamed('{"a":', {}), 100), (e) => e instanceof RequestError && e.status === 400);
await assert.rejects(
  readJsonBody(streamed('{}', { 'content-length': '999999' }), 100),
  (e) => e instanceof RequestError && e.status === 413,
);

// The refresh token must match exactly; no configured token means no access.
const withAuth = (v) => new Request('https://x.test/', { headers: v ? { authorization: v } : {} });
assert.equal(await hasBearerToken(withAuth('Bearer s3cret'), 's3cret'), true);
assert.equal(await hasBearerToken(withAuth('Bearer s3cre'), 's3cret'), false);
assert.equal(await hasBearerToken(withAuth(null), 's3cret'), false);
assert.equal(await hasBearerToken(withAuth('Bearer '), ''), false);
assert.equal(await hasBearerToken(withAuth('Bearer undefined'), undefined), false);

// Rate limit: the slots of a minute are counted separately for each visitor.
const { db, sqlite } = testD1();
const taken = [];
for (let i = 0; i < 13; i++) taken.push(await takeRateSlot(db, 'ip:1', 'live', 12));
assert.deepEqual(
  taken.map((ok, i) => [i + 1, ok]).filter(([, ok]) => !ok),
  [[13, false]],
);
assert.equal(await takeRateSlot(db, 'ip:2', 'live', 12), true);
assert.equal(await takeRateSlot(db, 'ip:1', 'other', 1), true);
assert.equal(await takeRateSlot(db, 'ip:1', 'other', 1), false);

// Every address of one IPv6 /64 network is the same visitor; other networks and IPv4 addresses are not.
assert.equal(visitorKey('2001:db8:1:2:aaaa:bbbb:cccc:dddd'), visitorKey('2001:db8:1:2::1'));
assert.notEqual(visitorKey('2001:db8:1:2::1'), visitorKey('2001:db8:1:3::1'));
assert.equal(visitorKey('2001:db8::1'), '2001:db8:0:0::/64');
assert.equal(visitorKey('203.0.113.7'), '203.0.113.7');
assert.equal(visitorKey(null), 'unknown');

// Security headers are added without losing the response or its own headers.
const secured = withSecurityHeaders(new Response('hi', { status: 404, headers: { 'X-Frame-Options': 'SAMEORIGIN' } }));
assert.equal(secured.status, 404);
assert.equal(await secured.text(), 'hi');
assert.equal(secured.headers.get('x-frame-options'), 'SAMEORIGIN');
assert.match(secured.headers.get('content-security-policy'), /frame-ancestors 'none'/);

// The scheduled purge removes visitors' IP rows from earlier minutes and nothing else.
const row = sqlite.prepare('INSERT INTO records (id, owner, kind, payload) VALUES (?, ?, ?, ?)');
row.run('rate:live:ip:2001:db8::1:29000000', 'ip:2001:db8::1', 'rate-limit', '3');
row.run('fx', 'system', 'fx', '{}');
row.run('rate:live:everyone:29000000', 'everyone', 'rate-limit', '9');
await purgeRateSlots(db);
const left = sqlite
  .prepare('SELECT owner FROM records ORDER BY owner')
  .all()
  .map((r) => r.owner);
assert(!left.includes('ip:2001:db8::1'));
assert(!left.includes('everyone'));
assert(left.includes('ip:2'), 'the current minute still counts');
assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM records WHERE kind = 'fx'").get().n, 1);

console.log('Server checks passed: body size, refresh token, per-visitor rate limits, no stored visitor addresses.');

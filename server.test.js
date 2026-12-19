import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from './server.js';
import http from 'node:http';
async function harness(options, run) {
  const server = createApp({ dbPath: ':memory:', ...options }); await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await run(base); } finally { await new Promise(r => server.close(r)); }
}
async function client(base) {
  const r = await fetch(`${base}/api/session`), s = await r.json(); let cookies = r.headers.getSetCookie().map(c => c.split(';')[0]);
  return { session: s, call: async (path, method = 'GET', body, extras = {}) => { const response = await fetch(`${base}${path}`, { method, headers: { Cookie: cookies.join('; '), 'Content-Type': 'application/json', 'X-CSRF-Token': s.csrf, ...extras }, ...(body ? { body: JSON.stringify(body) } : {}) }); const newCookies = response.headers.getSetCookie(); for (const cookie of newCookies) { const pair = cookie.split(';')[0], name = pair.split('=')[0]; cookies = [...cookies.filter(c => !c.startsWith(`${name}=`)), pair]; } return { status: response.status, headers: response.headers, data: await response.json() }; } };
}
test('unconfigured Google sign-in is explicit; anonymous storage and CSRF fail closed', async () => harness({}, async base => {
  const c = await client(base); assert.equal(c.session.clientId, ''); assert.equal(c.session.user, null);
  assert.equal((await c.call('/api/games')).status, 401);
  assert.equal((await c.call('/api/auth/google', 'POST', { credential: 'bad' })).status, 503);
  assert.equal((await c.call('/api/auth/logout', 'POST', {}, { 'X-CSRF-Token': 'wrong' })).status, 403);
  assert.equal((await c.call('/api/auth/logout', 'POST', {}, { 'Sec-Fetch-Site': 'cross-site' })).status, 403);
}));
test('malformed raw request targets return 400 without stopping the server', async () => harness({}, async base => {
  const status = await new Promise((resolve, reject) => {
    const request = http.request(`${base}/`, { path: 'http://[' }, response => { response.resume(); resolve(response.statusCode); });
    request.on('error', reject); request.end();
  });
  assert.equal(status, 400);
  assert.equal((await fetch(`${base}/api/health`)).status, 200);
}));
test('browser sign-in quota does not lock out other users behind the same proxy', async () => harness({ clientId: 'test-client', verifyToken: async () => { throw new Error('invalid'); } }, async base => {
  const abusive = await client(base), other = await client(base);
  for (let i = 0; i < 30; i++) assert.equal((await abusive.call('/api/auth/google', 'POST', { credential: 'bad' })).status, 401);
  for (let i = 0; i < 300; i++) assert.equal((await abusive.call('/api/auth/google', 'POST', { credential: 'bad' })).status, 429);
  assert.equal((await other.call('/api/auth/google', 'POST', { credential: 'bad' })).status, 401);
}));
test('rotating caller-controlled challenges cannot bypass the bounded service sign-in budget', async () => {
  let verified = 0;
  await harness({ clientId: 'test-client', verifyToken: async () => { verified++; throw new Error('invalid'); } }, async base => {
    const c = await client(base);
    for (let i = 0; i < 300; i++) {
      const csrf = i.toString(16).padStart(64, '0');
      assert.equal((await c.call('/api/auth/google', 'POST', { credential: 'bad' }, { Cookie: `wallz_csrf=${csrf}`, 'X-CSRF-Token': csrf })).status, 401);
    }
    const fresh = await client(base);
    assert.equal((await fresh.call('/api/auth/google', 'POST', { credential: 'bad' })).status, 429);
    assert.equal(verified, 300); assert.equal((await fetch(`${base}/api/health`)).status, 200);
  });
});
test('verified accounts have isolated review shelves, validated moves, and revoked logout sessions', async () => {
  let activeNonce = '';
  await harness({ clientId: 'test-client', verifyToken: async credential => { if (credential === 'invalid') throw new Error(); return { sub: credential, email: `${credential}@gmail.com`, email_verified: true, nonce: activeNonce }; } }, async base => {
    const a = await client(base), b = await client(base);
    activeNonce = 'wrong'; assert.equal((await a.call('/api/auth/google', 'POST', { credential: 'alice' })).status, 401);
    activeNonce = a.session.csrf; const login = await a.call('/api/auth/google', 'POST', { credential: 'alice' }); assert.equal(login.status, 200); assert.ok(login.headers.getSetCookie().some(c => c.includes('HttpOnly')));
    activeNonce = b.session.csrf; assert.equal((await b.call('/api/auth/google', 'POST', { credential: 'bob' })).status, 200);
    const game = { id: 'my-game', name: 'Private game', moves: [{ type: 'pawn', x: 4, y: 7 }] };
    assert.equal((await a.call('/api/games', 'POST', game)).status, 200);
    assert.equal((await a.call('/api/games')).data.games.length, 1); assert.equal((await b.call('/api/games')).data.games.length, 0);
    await b.call('/api/games/my-game', 'DELETE'); assert.equal((await a.call('/api/games')).data.games.length, 1);
    assert.equal((await a.call('/api/games', 'POST', { ...game, moves: [{ type: 'pawn', x: 4, y: 4 }] })).status, 400);
    assert.equal((await a.call('/api/auth/logout', 'POST', {})).status, 200); assert.equal((await a.call('/api/games')).status, 401);
  });
});

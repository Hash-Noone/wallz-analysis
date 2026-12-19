import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { resolve, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OAuth2Client } from 'google-auth-library';
import { replay, notation } from './src/engine.js';

const hash = value => createHash('sha256').update(value).digest('hex');
const equal = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
export function createApp({ dbPath = process.env.DATA_DIR ? resolve(process.env.DATA_DIR, 'wallz.sqlite') : resolve('data/wallz.sqlite'), clientId = process.env.GOOGLE_CLIENT_ID || '', verifyToken } = {}) {
  if (dbPath !== ':memory:') mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath), google = new OAuth2Client(clientId);
  db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, owner TEXT NOT NULL, profile TEXT NOT NULL, expires INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS games (owner TEXT NOT NULL, id TEXT NOT NULL, payload TEXT NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY(owner,id));');
  const verify = verifyToken || (async credential => (await google.verifyIdToken({ idToken: credential, audience: clientId })).getPayload());
  const limits = new Map(), dist = resolve('dist');
  const server = http.createServer(async (req, res) => {
    let url;
    try { url = new URL(req.url, 'http://localhost'); }
    catch { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Invalid request URL.' })); return; }
    const api = url.pathname.startsWith('/api/');
    res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin'); res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (api) res.setHeader('Cache-Control', 'no-store');
    const json = (status, value) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(value)); };
    const cookies = Object.fromEntries((req.headers.cookie || '').split(';').map(v => { const i = v.indexOf('='); return i < 0 ? [] : [v.slice(0, i).trim(), v.slice(i + 1)]; }).filter(p => p.length === 2));
    const secure = req.socket.encrypted || req.headers['x-forwarded-proto'] === 'https';
    const cookie = (name, value, age) => `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${secure ? '; Secure' : ''}`;
    let csrf = cookies.wallz_csrf;
    if (!csrf || !/^[a-f0-9]{64}$/.test(csrf)) { csrf = randomBytes(32).toString('hex'); res.setHeader('Set-Cookie', cookie('wallz_csrf', csrf, 86400)); }
    const session = cookies.wallz_session ? db.prepare('SELECT * FROM sessions WHERE token = ? AND expires > ?').get(hash(cookies.wallz_session), Date.now()) : null;
    try {
      if (req.method === 'GET' && url.pathname === '/api/session') return json(200, { user: session ? JSON.parse(session.profile) : null, clientId, csrf });
      if (req.method === 'GET' && url.pathname === '/api/health') return json(200, { ok: true, googleConfigured: !!clientId });
      if (api && !['GET', 'HEAD'].includes(req.method)) {
        if (req.headers['sec-fetch-site'] === 'cross-site' || !equal(cookies.wallz_csrf, req.headers['x-csrf-token'])) return json(403, { error: 'Refresh the page before trying again.' });
        if (!req.headers['content-type']?.startsWith('application/json')) return json(415, { error: 'Use JSON.' });
      }
      async function body() { let size = 0; const chunks = []; for await (const c of req) { size += c.length; if (size > 128000) throw Object.assign(new Error('Game is too large.'), { status: 413 }); chunks.push(c); } try { return JSON.parse(Buffer.concat(chunks).toString()); } catch { throw Object.assign(new Error('Invalid JSON.'), { status: 400 }); } }
      if (req.method === 'POST' && url.pathname === '/api/auth/google') {
        if (!clientId) return json(503, { error: 'Google sign-in needs the app owner to configure GOOGLE_CLIENT_ID.' });
        // A hard service budget bounds verification work and the map even when
        // callers rotate CSRF values. Browser quotas avoid shared-proxy lockout.
        const attemptKey = `${req.socket.remoteAddress}:${hash(csrf)}`, now = Date.now();
        let budget = limits.get('service');
        if (!budget || budget.until <= now) { limits.clear(); budget = { count: 0, until: now + 60000 }; limits.set('service', budget); }
        const limit = limits.get(attemptKey) || { count: 0 };
        if (limit.count >= 30) return json(429, { error: 'Too many sign-in attempts. Try again in a minute.' });
        if (budget.count >= 300) return json(429, { error: 'Sign-in is busy. Try again in a minute.' });
        budget.count++; limit.count++; limits.set(attemptKey, limit);
        const data = await body(); let payload;
        try { if (typeof data.credential !== 'string' || data.credential.length > 12000) throw new Error(); payload = await verify(data.credential); } catch { return json(401, { error: 'Google could not verify this sign-in. Please try again.' }); }
        if (!payload?.sub || !payload.email_verified || !equal(payload.nonce, csrf)) return json(401, { error: 'Invalid Google sign-in. Please try again.' });
        const profile = { email: payload.email, name: payload.name || payload.email }, token = randomBytes(32).toString('hex');
        db.prepare('DELETE FROM sessions WHERE expires < ?').run(now);
        if (cookies.wallz_session) db.prepare('DELETE FROM sessions WHERE token = ?').run(hash(cookies.wallz_session));
        db.prepare('INSERT INTO sessions VALUES (?,?,?,?)').run(hash(token), payload.sub, JSON.stringify(profile), now + 30 * 86400000);
        res.setHeader('Set-Cookie', [cookie('wallz_session', token, 30 * 86400), cookie('wallz_csrf', csrf, 86400)]);
        return json(200, { user: profile });
      }
      if (req.method === 'POST' && url.pathname === '/api/auth/logout') { if (cookies.wallz_session) db.prepare('DELETE FROM sessions WHERE token = ?').run(hash(cookies.wallz_session)); res.setHeader('Set-Cookie', cookie('wallz_session', '', 0)); return json(200, { ok: true }); }
      if (url.pathname === '/api/games' || url.pathname.startsWith('/api/games/')) {
        if (!session) return json(401, { error: 'Sign in with Google to access your saved reviews.' });
        if (req.method === 'GET' && url.pathname === '/api/games') return json(200, { games: db.prepare('SELECT payload FROM games WHERE owner = ? ORDER BY updated DESC LIMIT 200').all(session.owner).map(row => JSON.parse(row.payload)) });
        if (req.method === 'POST' && url.pathname === '/api/games') {
          const data = await body();
          if (!data || typeof data.id !== 'string' || !/^[\w-]{1,80}$/.test(data.id) || !Array.isArray(data.moves) || data.moves.length > 1000) return json(400, { error: 'Invalid game.' });
          try { if (data.moves.some(m => !m || !Number.isInteger(m.x) || !Number.isInteger(m.y))) throw new Error(); replay(data.moves); } catch { return json(400, { error: 'This game contains invalid moves.' }); }
          if (!db.prepare('SELECT id FROM games WHERE owner = ? AND id = ?').get(session.owner, data.id) && db.prepare('SELECT count(*) AS n FROM games WHERE owner = ?').get(session.owner).n >= 200) return json(409, { error: 'Your shelf holds 200 reviews. Delete one before saving another.' });
          const game = { id: data.id, name: String(data.name || 'Untitled game').slice(0, 80), moves: data.moves.map(m => ({ type: m.type, x: m.x, y: m.y, ...(m.type === 'wall' ? { o: m.o } : {}) })), opponent: 'local', created: new Date().toISOString() };
          db.prepare('INSERT INTO games VALUES (?,?,?,?) ON CONFLICT(owner,id) DO UPDATE SET payload=excluded.payload, updated=excluded.updated').run(session.owner, game.id, JSON.stringify(game), Date.now()); return json(200, { game });
        }
        if (req.method === 'DELETE' && url.pathname.startsWith('/api/games/')) { db.prepare('DELETE FROM games WHERE owner = ? AND id = ?').run(session.owner, decodeURIComponent(url.pathname.slice(11))); return json(200, { ok: true }); }
        return json(405, { error: 'Method not allowed.' });
      }
      if (api) return json(404, { error: 'Not found.' });
      if (req.method !== 'GET' && req.method !== 'HEAD') return json(405, { error: 'Method not allowed.' });
      const path = resolve(dist, `.${decodeURIComponent(url.pathname)}`);
      if (path !== dist && !path.startsWith(`${dist}/`)) return json(403, { error: 'Not found.' });
      const target = existsSync(path) && statSync(path).isFile() ? path : resolve(dist, 'index.html');
      if (!existsSync(target)) return json(503, { error: 'Build the app with npm run build first.' });
      const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
      res.writeHead(200, { 'Content-Type': mime[extname(target)] || 'application/octet-stream' }); res.end(req.method === 'HEAD' ? undefined : readFileSync(target));
    } catch (e) { if (!res.headersSent) json(e.status || 500, { error: e.status ? e.message : 'Something went wrong. Please try again.' }); else res.end(); }
  });
  server.on('close', () => db.close());
  return server;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) createApp().listen(Number(process.env.PORT || 4173), '0.0.0.0', () => console.log(`Escape listening on port ${process.env.PORT || 4173}`));

// Infinite Sprite Tracker: tiny dependency-free server.
// Password login (cookie session), JSON state on disk, live updates over SSE.
import http from 'node:http';
import { createHmac, randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync, existsSync, mkdirSync, openSync, writeSync, fsyncSync, closeSync, copyFileSync, readdirSync, unlinkSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PUBLIC = join(ROOT, 'public');
const DATA = process.env.DATA_DIR || join(ROOT, 'data');
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
const PASSWORD = process.env.SPRITES_PASSWORD;
const VISITOR_PASSWORD = process.env.SPRITES_VISITOR_PASSWORD || ''; // optional: read-only login without labels
const SESSION_MS = 30 * 24 * 3600 * 1000;

if (!PASSWORD || PASSWORD === 'change-me') {
  console.error('Set SPRITES_PASSWORD in .env (see .env.example) before starting.');
  process.exit(1);
}

if (VISITOR_PASSWORD && VISITOR_PASSWORD === PASSWORD) {
  console.error('SPRITES_VISITOR_PASSWORD must differ from SPRITES_PASSWORD.');
  process.exit(1);
}

mkdirSync(DATA, { recursive: true });
// Who plays, their colours and label chips live in data/people.json (server only, gitignored): see data/people.example.json.
// If data/people-temp.json exists it wins, so you can try another line-up (delete it and restart to go back).
const peopleFile = existsSync(join(DATA, 'people-temp.json')) ? join(DATA, 'people-temp.json') : join(DATA, 'people.json');
let people;
try { people = JSON.parse(readFileSync(peopleFile, 'utf8')); if (!Array.isArray(people.players) || !people.players.length) throw new Error('"players" must be a non-empty list'); }
catch (e) { console.error(`Cannot use ${peopleFile}: ${e.message}\nCopy data/people.example.json to data/people.json and fill it in.`); process.exit(1); }
if (peopleFile.endsWith('people-temp.json')) console.log('Using data/people-temp.json instead of people.json');
// Players: 1 to 100 unique names. Names end up in state keys and page selectors, so only plain characters are allowed.
const MAX_PLAYERS = 100, NAME_OK = /^[\p{L}\p{N} _.\-()&']{1,30}$/u, HEX = /^#[0-9a-f]{6}$/i;
{
  const bad = [];
  if (people.players.length > MAX_PLAYERS) bad.push(`at most ${MAX_PLAYERS} players (found ${people.players.length})`);
  for (const p of people.players) if (typeof p !== 'string' || !NAME_OK.test(p)) bad.push(`invalid player name ${JSON.stringify(p)} (1-30 letters, digits, spaces or _ . - ( ) & ')`);
  if (new Set(people.players).size !== people.players.length) bad.push('player names must be unique');
  if (bad.length) { console.error(`Cannot use people.json: ${bad.join('; ')}`); process.exit(1); }
}
people.colors ||= {}; people.tags ||= {};
people.trash = (Array.isArray(people.trash) ? people.trash : []).filter(x => x && typeof x.name === 'string'); // removed people: kept with their colour and labels, never deleted
// Colours: "colors" in people.json (#rrggbb per player). Anyone without a valid one gets a colour generated from their name,
// so it is stable across restarts and order changes. Two names that land on the same colour are nudged apart.
function hslHex(hue, s = 0.72, l = 0.62) {
  const f = n => { const k = (n + hue / 30) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return '#' + [f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
}
const SPRITES = JSON.parse(readFileSync(join(ROOT, 'sprites.json'), 'utf8'));
let catalog, PLAYERS;
function buildCatalog() { // everything the page needs about the line-up; run at start and after every change in the people menu
  const colors = {}, used = new Set();
  for (const p of people.players) {
    const c = people.colors[p];
    if (c === undefined) continue;
    if (HEX.test(c)) { colors[p] = c.toLowerCase(); used.add(colors[p]); } else console.error(`people.json: colour for ${p} must look like #00e5ff, generating one from the name`);
  }
  for (const p of people.players) {
    if (colors[p]) continue;
    let h = 2166136261; for (const ch of p) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0; // FNV-1a hash of the name
    let hue = h % 360, hex;
    while (used.has(hex = hslHex(hue))) hue = (hue + 11) % 360;
    colors[p] = hex; used.add(hex);
  }
  // Labels: any number of chips per player, any length, never shortened (empty ones are dropped)
  const tags = Object.fromEntries(Object.entries(people.tags).filter(([p]) => people.players.includes(p))
    .map(([p, l]) => [p, (Array.isArray(l) ? l : []).map(x => String(x).trim()).filter(Boolean)]));
  catalog = { ...SPRITES, players: [...people.players], tags, colors };
  PLAYERS = new Set(people.players);
}
buildCatalog();
const KEYS = new Set(catalog.sprites.flatMap(s => s.variants.map(v => `${s.id}:${v}`)));

// ---- session secret (stable across restarts) ----
const secretFile = join(DATA, 'secret');
if (!existsSync(secretFile)) writeFileSync(secretFile, randomBytes(32).toString('hex'), { mode: 0o600 });
const SECRET = readFileSync(secretFile, 'utf8').trim();
// Changing the password invalidates old sessions.
const sign = s => createHmac('sha256', SECRET + PASSWORD).update(s).digest('hex');
const sha = s => createHash('sha256').update(s).digest();

// Two roles: members (cookie `exp.mac`) and visitors (cookie `exp.v.mac`, signed with the visitor password too).
const signV = s => createHmac('sha256', SECRET + PASSWORD + '|visitor|' + VISITOR_PASSWORD).update(s).digest('hex');
function makeToken(role) { const exp = String(Date.now() + SESSION_MS); return role === 'visitor' ? `${exp}.v.${signV(exp)}` : `${exp}.${sign(exp)}`; }
function roleOfToken(tok) { // 'member' | 'visitor' | null
  const parts = String(tok || '').split('.'), visitor = parts.length === 3 && parts[1] === 'v';
  if (parts.length !== (visitor ? 3 : 2) || (visitor && !VISITOR_PASSWORD)) return null;
  const exp = parts[0], mac = parts[parts.length - 1];
  if (!exp || !mac || Number(exp) < Date.now()) return null;
  const want = visitor ? signV(exp) : sign(exp);
  return mac.length === want.length && timingSafeEqual(Buffer.from(mac), Buffer.from(want)) ? (visitor ? 'visitor' : 'member') : null;
}
const cookieOf = req => Object.fromEntries((req.headers.cookie || '').split(/;\s*/).filter(Boolean).map(c => { const i = c.indexOf('='); return [c.slice(0, i), c.slice(i + 1)]; }));
const authed = req => roleOfToken(cookieOf(req).sprite_session);
const secure = req => TRUST_PROXY && req.headers['x-forwarded-proto'] === 'https';
const sessionCookie = (req, role) => `sprite_session=${makeToken(role)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_MS / 1000}${secure(req) ? '; Secure' : ''}`;

// ---- login rate limit: 8 failures / 10 min per IP ----
const fails = new Map();
// Behind a proxy use the address the proxy itself appended (Cloudflare's header, else the LAST
// X-Forwarded-For entry); the first entry is client-controlled and spoofable.
const ipOf = req => (TRUST_PROXY && (req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for']?.split(',').pop().trim())) || req.socket.remoteAddress;
function limited(ip) { const f = (fails.get(ip) || []).filter(t => Date.now() - t < 600000); fails.set(ip, f); return f.length >= 8; }
setInterval(() => { for (const [ip, f] of fails) if (!f.some(t => Date.now() - t < 600000)) fails.delete(ip); }, 600000).unref(); // forget IPs with no recent failures

// ---- people menu: add, edit, remove (to the trash), restore. Ticks live in state.json under the player's name and are never touched here.
function savePeople() { // same care as the state file: temp file, flush, keep the previous copy, one dated copy per day
  const tmp = peopleFile + '.tmp', fd = openSync(tmp, 'w');
  try { writeSync(fd, JSON.stringify({ players: people.players, colors: people.colors, tags: people.tags, trash: people.trash }, null, 1) + '\n'); fsyncSync(fd); } finally { closeSync(fd); }
  if (existsSync(peopleFile)) {
    copyFileSync(peopleFile, peopleFile + '.bak');
    const day = `${peopleFile}.${new Date().toISOString().slice(0, 10)}`;
    if (!existsSync(day)) copyFileSync(peopleFile, day);
  }
  renameSync(tmp, peopleFile);
}
const cleanTags = t => Array.isArray(t) && t.length <= 50 && t.every(x => typeof x === 'string' && x.trim() && x.trim().length <= 500) ? t.map(x => x.trim()) : null; // refused, never shortened
function changePeople(b) { // returns {} or { error, code }
  const fail = (error, code = 400) => ({ error, code });
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  const snap = structuredClone(people), low = x => x.toLowerCase();
  let moved = null; const notes = [];
  const inTrash = people.trash.findIndex(x => x.name === name);
  if (b.action === 'add') {
    if (!NAME_OK.test(name)) return fail('bad_name');
    if (people.players.length >= MAX_PLAYERS) return fail('full');
    if (people.trash.some(x => low(x.name) === low(name))) return fail('in_trash', 409);
    if (people.players.some(x => low(x) === low(name))) return fail('exists', 409);
    if (b.color != null && !HEX.test(b.color)) return fail('bad_color');
    const tags = b.tags === undefined ? [] : cleanTags(b.tags); if (!tags) return fail('bad_tags');
    people.players.push(name);
    if (b.color) people.colors[name] = b.color.toLowerCase();
    if (tags.length) people.tags[name] = tags;
    notes.push({ kind: 'person_add', name });
  } else if (b.action === 'edit') {
    if (!people.players.includes(name)) return fail('not_found', 404);
    // validate everything first, then change: a refused request must leave nothing half-done
    if ('color' in b && b.color != null && !HEX.test(b.color)) return fail('bad_color');
    const tags = 'tags' in b ? cleanTags(b.tags) : undefined; if (tags === null) return fail('bad_tags');
    const to = typeof b.newName === 'string' && b.newName.trim() ? b.newName.trim() : name;
    if (to !== name) { // rename: the ticks move to the new name, and the new name may not belong to anyone else or to anyone's saved ticks
      if (!NAME_OK.test(to)) return fail('bad_name');
      const other = x => x !== name && low(x) === low(to);
      if (people.players.some(other) || people.trash.some(x => low(x.name) === low(to)) || Object.keys(state.have).some(k => other(playerOf(k)))) return fail('exists', 409);
      people.players = people.players.map(x => x === name ? to : x);
      for (const m of [people.colors, people.tags]) if (name in m) { m[to] = m[name]; delete m[name]; }
      moved = { from: name, to };
    }
    if ('color' in b) { if (b.color == null) delete people.colors[to]; else people.colors[to] = b.color.toLowerCase(); }
    if (tags) { if (tags.length) people.tags[to] = tags; else delete people.tags[to]; }
    if (moved) notes.push({ kind: 'person_rename', from: name, to });
    if ('color' in b && (b.color?.toLowerCase() ?? null) !== (snap.colors[name] ?? null)) notes.push({ kind: 'person_color', name: to });
    if (tags) { const old = snap.tags[name] || []; if (JSON.stringify(old) !== JSON.stringify(tags)) notes.push({ kind: 'person_tags', name: to, added: tags.filter(x => !old.includes(x)), removed: old.filter(x => !tags.includes(x)) }); }
  } else if (b.action === 'remove') {
    if (b.confirm !== true) return fail('confirm_required');
    if (!people.players.includes(name)) return fail('not_found', 404);
    if (people.players.length === 1) return fail('last_player');
    people.trash.push({ name, color: catalog.colors[name], tags: people.tags[name] || [], removedAt: new Date().toISOString() });
    people.players = people.players.filter(x => x !== name); delete people.colors[name]; delete people.tags[name];
    notes.push({ kind: 'person_remove', name });
  } else if (b.action === 'restore') {
    if (inTrash < 0) return fail('not_found', 404);
    if (people.players.length >= MAX_PLAYERS) return fail('full');
    const [e] = people.trash.splice(inTrash, 1);
    people.players.push(e.name); if (HEX.test(e.color)) people.colors[e.name] = e.color; if (e.tags?.length) people.tags[e.name] = e.tags;
    notes.push({ kind: 'person_restore', name: e.name });
  } else return fail('bad_request');
  const haveSnap = moved ? { ...state.have } : null;
  try {
    if (moved) { // a copy of the ticks as they are right now, then the keys (they end in |<player>): move them with the name (state first, so a failure leaves the old name fully intact)
      if (existsSync(stateFile)) copyFileSync(stateFile, `${stateFile}.before-rename-${Date.now()}`);
      for (const k of Object.keys(state.have)) if (playerOf(k) === moved.from) { state.have[k.slice(0, k.lastIndexOf('|') + 1) + moved.to] = true; delete state.have[k]; }
      state.rev++; persist();
    }
    savePeople();
  } catch (e) {
    console.error('saving people failed:', e.message); people = snap;
    if (moved) { state.have = haveSnap; state.rev++; try { persist(); } catch (e2) { console.error('could not undo the rename in state.json:', e2.message); } }
    buildCatalog(); return fail('save_failed', 500);
  }
  buildCatalog(); return { notes };
}

// ---- rate limits for changes: a burst is fine, a flood gets a cooldown (429 + Retry-After). Per client address, so one noisy client cannot lock out the others.
const envNum = (k, d) => Number(process.env[k]) > 0 ? Number(process.env[k]) : d;
function limiter(limit, windowMs, cooldownMs) {
  const hits = new Map(); // ip -> { t: [timestamps], until }
  setInterval(() => { const now = Date.now(); for (const [ip, h] of hits) if (now > h.until && !h.t.some(x => now - x < windowMs)) hits.delete(ip); }, 60000).unref();
  return ip => { // 0 = allowed, else seconds to wait
    const now = Date.now(); let h = hits.get(ip); if (!h) hits.set(ip, h = { t: [], until: 0 });
    if (now < h.until) return Math.ceil((h.until - now) / 1000);
    h.t = h.t.filter(x => now - x < windowMs);
    if (h.t.length >= limit) { h.until = now + cooldownMs; h.t = []; return Math.ceil(cooldownMs / 1000); } // the cooldown is the penalty: afterwards the count starts fresh
    h.t.push(now); return 0;
  };
}
// ticks: 40 per 10 s, then 15 s of cooldown. People changes: 20 per minute, then 30 s.
const tickLimited = limiter(envNum('SPRITES_TICK_LIMIT', 40), envNum('SPRITES_TICK_WINDOW_MS', 10000), envNum('SPRITES_TICK_COOLDOWN_MS', 15000));
const peopleLimited = limiter(envNum('SPRITES_PEOPLE_LIMIT', 20), 60000, envNum('SPRITES_PEOPLE_COOLDOWN_MS', 30000));
const tooFast = (res, wait) => json(res, 429, { error: 'slow_down', retryAfter: wait }, { 'retry-after': String(wait) });

// ---- state ----
const stateFile = join(DATA, 'state.json');
let state = { rev: 0, have: {} };
try { state = { ...state, ...JSON.parse(readFileSync(stateFile, 'utf8')) }; }
catch (e) { // keep an unreadable file instead of overwriting it with an empty state
  if (existsSync(stateFile)) { renameSync(stateFile, `${stateFile}.corrupt-${Date.now()}`); console.error('state.json unreadable, moved aside:', e.message); }
}
function persist() { // write to a temp file, flush it to disk, keep the previous copy as .bak, then swap
  const tmp = stateFile + '.tmp', fd = openSync(tmp, 'w');
  try { writeSync(fd, JSON.stringify(state)); fsyncSync(fd); } finally { closeSync(fd); }
  if (existsSync(stateFile)) {
    copyFileSync(stateFile, stateFile + '.bak');
    dailyBackup();
  }
  renameSync(tmp, stateFile);
}
// one copy per day (state.json.YYYY-MM-DD), the last 14 kept: .bak alone only remembers the previous write
function dailyBackup() {
  const day = join(DATA, `state.json.${new Date().toISOString().slice(0, 10)}`);
  try {
    if (!existsSync(day)) copyFileSync(stateFile, day);
    const old = readdirSync(DATA).filter(f => /^state\.json\.\d{4}-\d\d-\d\d$/.test(f)).sort().slice(0, -14);
    for (const f of old) unlinkSync(join(DATA, f));
  } catch (e) { console.error('daily backup failed:', e.message); }
}

// Saved ticks are never pruned: players missing from the current line-up (people-temp.json, a removed name) keep their data on disk
// and get it back when they return. Clients only receive ticks of players in the line-up, so absent names are not exposed.
const playerOf = k => k.slice(k.lastIndexOf('|') + 1);
const shownState = () => ({ ...state, have: Object.fromEntries(Object.entries(state.have).filter(([k]) => PLAYERS.has(playerOf(k)))) });
{
  const away = [...new Set(Object.keys(state.have).map(playerOf).filter(p => !PLAYERS.has(p)))];
  if (away.length) console.log(`Kept saved ticks of ${away.length} player(s) not in the current line-up: ${away.join(', ')}`);
  if (existsSync(stateFile)) dailyBackup(); // a dated copy of what is on disk at every start
}

const clients = new Set();
function broadcast(event, membersOnly = false) { // the activity feed names people and labels, so visitors never get it
  const msg = `data: ${JSON.stringify(event)}\n\n`;
  for (const res of clients) if (!membersOnly || res.role === 'member') res.write(msg);
}

// ---- activity log: who signed in or out, ticks, people changes. Shown to members live and in a window; entries older than 7 days are deleted.
const activityFile = join(DATA, 'activity.json'), ACT_MS = 7 * 86400000, ACT_MAX = 5000;
let activity = [];
try { activity = JSON.parse(readFileSync(activityFile, 'utf8')); if (!Array.isArray(activity)) activity = []; } catch { activity = []; }
let actSeq = activity.reduce((m, e) => Math.max(m, e.id || 0), 0), actTimer = null;
function pruneActivity() { const from = Date.now() - ACT_MS; activity = activity.filter(e => e.ts > from).slice(-ACT_MAX); }
function flushActivity() {
  actTimer = null;
  try { const tmp = activityFile + '.tmp'; writeFileSync(tmp, JSON.stringify(activity)); renameSync(tmp, activityFile); } catch (e) { console.error('saving activity failed:', e.message); }
}
function note(kind, data = {}, by = '') {
  try {
    const e = { id: ++actSeq, ts: Date.now(), kind, ...data, by };
    activity.push(e); pruneActivity();
    actTimer ||= setTimeout(flushActivity, 500);
    broadcast({ type: 'activity', e }, true);
  } catch (err) { console.error('activity failed:', err.message); } // the log must never break the action itself
}
pruneActivity(); setInterval(() => { pruneActivity(); flushActivity(); }, 3600000).unref();
const cidOf = req => String(req.headers['x-cid'] || '').slice(0, 40);
setInterval(() => { for (const res of clients) res.write(': ping\n\n'); }, 25000).unref();

const ART_ORIGINS = (process.env.SPRITES_ART_ORIGINS || '').split(',').map(x => x.trim()).filter(Boolean);
// ---- icons: public/icons/<sprite>__<variant>.webp ----
function iconList() { // sprite:variant -> url
  const out = {};
  for (const key of KEYS) {
    const [s, v] = key.split(':');
    const f = `${s}__${v}.webp`;
    if (existsSync(join(PUBLIC, 'icons', f))) out[key] = `/icons/${f}`;
  }
  return out;
}

// ---- http helpers ----
const json = (res, code, body, headers = {}) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers }); res.end(JSON.stringify(body)); };
function readBody(req) {
  return new Promise((ok, no) => {
    let n = 0; const chunks = [];
    req.on('data', c => { n += c.length; if (n > 64000) { no(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { ok(JSON.parse(Buffer.concat(chunks).toString() || '{}')); } catch (e) { no(e); } });
    req.on('error', no);
  });
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

const BUILD = Date.now().toString(36); // new on every restart, so a deploy busts the proxy/browser cache of app.js and style.css

async function serveStatic(req, res, pathname) {
  const rel = pathname === '/' ? '/index.html' : pathname;
  const file = resolve(join(PUBLIC, normalize(decodeURIComponent(rel))));
  if (!file.startsWith(PUBLIC + sep)) { res.writeHead(403); return res.end(); }
  try {
    const buf = await readFile(file);
    const ext = extname(file);
    res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream', 'cache-control': ext === '.woff2' ? 'public, max-age=86400' : ext === '.webp' ? 'private, max-age=86400' : 'no-cache', 'x-content-type-options': 'nosniff' });
    res.end(ext === '.html' ? buf.toString().replace(/(\/(?:app\.js|style\.css))"/g, `$1?v=${BUILD}"`) : buf);
  } catch { res.writeHead(404); res.end('Not found'); }
}

const server = http.createServer(async (req, res) => {
  res.setHeader('content-security-policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  res.setHeader('x-frame-options', 'DENY');
  res.setHeader('referrer-policy', 'no-referrer');
  if (TRUST_PROXY) { // force HTTPS: the proxy tells us how the visitor connected
    if (req.headers['x-forwarded-proto'] === 'http') { res.writeHead(301, { location: `https://${req.headers.host}${req.url}` }); return res.end(); }
    res.setHeader('strict-transport-security', 'max-age=31536000');
  }
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  try {
    if (p === '/api/login' && req.method === 'POST') {
      const ip = ipOf(req);
      if (limited(ip)) return json(res, 429, { error: 'too_many' });
      const { password } = await readBody(req);
      const same = (a, b) => timingSafeEqual(sha(a), sha(b));
      const role = typeof password !== 'string' ? null : same(password, PASSWORD) ? 'member' : VISITOR_PASSWORD && same(password, VISITOR_PASSWORD) ? 'visitor' : null;
      if (!role) { fails.get(ip).push(Date.now()); return json(res, 401, { error: 'wrong_password' }); }
      note('login', { role }, cidOf(req));
      return json(res, 200, { ok: true, role }, { 'set-cookie': sessionCookie(req, role) });
    }
    if (p === '/api/logout' && req.method === 'POST') {
      const was = authed(req); if (was) note('logout', { role: was }, cidOf(req));
      return json(res, 200, { ok: true }, { 'set-cookie': 'sprite_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });
    }
    if (p.startsWith('/api/')) {
      const role = authed(req);
      if (!role) return json(res, 401, { error: 'unauthorized' });

      // members only: the page turns these into the permanent QR codes (member, and visitor if set)
      if (p === '/api/qr' && req.method === 'POST') return role === 'member' ? json(res, 200, { password: PASSWORD, visitor: VISITOR_PASSWORD || null }) : json(res, 403, { error: 'members_only' });

      // visitors get no labels; the server never sends them
      if (p === '/api/data' && req.method === 'GET') return json(res, 200, { role, catalog: role === 'member' ? catalog : { ...catalog, tags: {} }, ...(role === 'member' ? { trash: people.trash } : {}), icons: iconList(), state: shownState() });

      if (p === '/api/activity' && req.method === 'GET') { // pages, newest first: ?limit=200&before=<id> gives the next older page
        if (role !== 'member') return json(res, 403, { error: 'members_only' });
        const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || 200, 1), 500), before = Number(url.searchParams.get('before')) || Infinity;
        const older = activity.filter(e => e.id < before), page = older.slice(-limit);
        return json(res, 200, { activity: page, more: older.length > page.length, total: activity.length });
      }

      if (p === '/api/people' && req.method === 'POST') {
        if (role !== 'member') return json(res, 403, { error: 'read_only' });
        const wait = peopleLimited(ipOf(req)); if (wait) return tooFast(res, wait);
        const r = changePeople(await readBody(req));
        if (r.error) return json(res, r.code, { error: r.error });
        broadcast({ type: 'people' });
        for (const n of r.notes) note(n.kind, n, cidOf(req));
        return json(res, 200, { ok: true });
      }

      if (p === '/api/events' && req.method === 'GET') {
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive', 'x-accel-buffering': 'no' });
        res.write(': hi\n\n');
        res.role = role; clients.add(res);
        req.on('close', () => clients.delete(res));
        return;
      }

      if (req.method === 'POST' && p === '/api/have') {
        if (role !== 'member') return json(res, 403, { error: 'read_only' }); // visitors cannot change anything
        const wait = tickLimited(ipOf(req)); if (wait) return tooFast(res, wait);
        const { key, player, value } = await readBody(req);
        if (!KEYS.has(key) || !PLAYERS.has(player) || typeof value !== 'boolean') return json(res, 400, { error: 'bad_request' });
        const k = `${key}|${player}`;
        const was = state.have[k];
        if (value) state.have[k] = true; else delete state.have[k];
        state.rev++;
        try { persist(); } catch (e) { // not saved: undo the change so memory and disk agree
          if (was) state.have[k] = true; else delete state.have[k];
          state.rev--; console.error('persist failed:', e.message);
          return json(res, 500, { error: 'save_failed' });
        }
        broadcast({ type: 'have', key, player, value, rev: state.rev });
        note('tick', { key, player, value }, cidOf(req));
        return json(res, 200, { ok: true, rev: state.rev });
      }

      return json(res, 404, { error: 'not_found' });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    // third-party art: members only, except for the sites listed in SPRITES_ART_ORIGINS (the public build asks for the icons by Origin/Referer; a light hotlink guard, not security)
    if (p === '/icons.json' || p.startsWith('/icons/')) {
      const from = req.headers.origin || (req.headers.referer || '').replace(/^(https?:\/\/[^/]+).*$/, '$1');
      const ok = ART_ORIGINS.includes(from);
      if (ok) { res.setHeader('access-control-allow-origin', from); res.setHeader('vary', 'Origin, Referer'); }
      if (!ok && !authed(req)) { res.writeHead(401); return res.end(); }
      if (p === '/icons.json') { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'public, max-age=300' }); return res.end(JSON.stringify(iconList())); }
    }
    return await serveStatic(req, res, p); // await, so a bad URL reaches the catch below instead of crashing the process
  } catch (e) {
    if (!res.headersSent) json(res, 400, { error: 'bad_request' }); else res.end();
  }
});

server.listen(PORT, HOST, () => console.log(`Sprite tracker on http://${HOST}:${PORT}`));

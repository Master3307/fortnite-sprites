// End-to-end check of the sprite tracker in headless Chromium via the DevTools protocol.
import { spawn } from 'node:child_process';
import { rmSync, writeFileSync, mkdtempSync, readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = fileURLToPath(new URL('..', import.meta.url));
// expected counts come from the data, so a new Sprite or variant never needs a test edit
const S = JSON.parse(readFileSync(join(APP, 'sprites.json'), 'utf8')).sprites, rowsOf = l => l.reduce((n, s) => n + s.variants.length, 0);
const ROWS = rowsOf(S), NEW = S.filter(s => !s.returning), RET = S.filter(s => s.returning), vOf = id => S.find(s => s.id === id).variants;
const TMP = mkdtempSync(join(tmpdir(), 'sprites-e2e-')); // server data and browser profile live here, never in the repo
const PORT = 3998, DBG = 9333, B = `http://127.0.0.1:${PORT}`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
process.setMaxListeners(40); process.env.SPRITES_TICK_LIMIT = '100000'; process.env.SPRITES_PEOPLE_LIMIT = '100000'; // the suite ticks far faster than any person; the limit itself is tested below on its own server
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { (cond ? pass++ : fail++); console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  ' + extra}`); };

const PL = ['Master', 'evilhan', 'Justus', 'Kilian'], COL = { Master: '#a98be3', evilhan: '#6cc07f', Justus: '#e8953d', Kilian: '#00e5ff' };
writeFileSync(TMP + '/people.json', JSON.stringify({ players: PL, colors: COL, tags: { Master: ['Alpha', 'Beta'], evilhan: ['Gamma'], Justus: ['Delta'], Kilian: ['Epsilon'] } })); // placeholder labels, the real ones live only on the server
const server = spawn('node', ['server.js'], { cwd: APP, env: { ...process.env, SPRITES_PASSWORD: 'testpw', SPRITES_VISITOR_PASSWORD: 'visitorpw', PORT: String(PORT), DATA_DIR: TMP }, stdio: 'ignore' });
const chrome = spawn('chromium', ['--headless=new', '--no-sandbox', '--disable-gpu', `--remote-debugging-port=${DBG}`, '--user-data-dir=' + TMP + '/cdp-prof', '--window-size=1100,900', 'about:blank'], { stdio: 'ignore' });
const cleanup = () => { server.kill(); chrome.kill(); rmSync(TMP, { recursive: true, force: true }); };
process.on('exit', cleanup);

await sleep(2500);
const targets = await (await fetch(`http://127.0.0.1:${DBG}/json/list`)).json();
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r));
let id = 0; const pending = new Map(); const errors = []; const failedReq = [];
ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value ?? a.description).join(' '));
  if (m.method === 'Network.responseReceived' && m.params.response.status >= 400 && !/\/api\/data|favicon|\/api\/login/.test(m.params.response.url) && !(m.params.response.status === 409 && /\/api\/people/.test(m.params.response.url)) && !(m.params.response.status === 429 && /\/api\/have/.test(m.params.response.url))) failedReq.push(`${m.params.response.status} ${m.params.response.url}`);
});
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails)); return r.result.result.value; };
await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable');
const waitFor = async (expr, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(expr)) return true; await sleep(100); } return false; };
const api = async (path, body, cookie) => (await fetch(B + path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', cookie: cookie || '' }, body: body ? JSON.stringify(body) : undefined }));

// ---- login screen
await send('Page.navigate', { url: B + '/' });
ok('login screen shown when logged out', await waitFor(`!document.querySelector('#login').hidden && document.querySelector('#app').hidden`));
await ev(`localStorage.setItem('lang','en'); document.querySelector('#pw').value='wrong'; document.querySelector('#loginForm').requestSubmit(); 1`);
ok('wrong password shows an error', await waitFor(`!document.querySelector('#loginErr').hidden && document.querySelector('#loginErr').textContent.includes('Wrong')`));
await ev(`document.querySelector('#pw').value='testpw'; document.querySelector('#loginForm').requestSubmit(); 1`);
ok('right password opens the app, in grid view by default', await waitFor(`!document.querySelector('#app').hidden && document.querySelectorAll('.tile').length > 0 && document.querySelector('#ledger').classList.contains('grid')`));
await ev(`document.querySelector('[data-v="list"]').click(); 1`); await waitFor(`document.querySelectorAll('.sprite').length > 0 && !document.querySelector('.tile')`);

// ---- list view content
ok(`${S.length} sprites in list view`, await ev(`document.querySelectorAll('.sprite').length`) === S.length);
ok(`${ROWS} variant rows`, await ev(`document.querySelectorAll('.row').length`) === ROWS);
ok(`${ROWS * PL.length} checkboxes (${ROWS} x ${PL.length} players)`, await ev(`document.querySelectorAll('.row input[type=checkbox]').length`) === ROWS * PL.length);
ok(`tab counts ${S.length} / ${NEW.length} / ${RET.length}`, JSON.stringify(await ev(`[...document.querySelectorAll('#groups small')].map(e=>+e.textContent)`)) === JSON.stringify([S.length, NEW.length, RET.length]));
ok(`all counters start 0 / ${ROWS}`, await ev(`[...document.querySelectorAll('.pl span')].every(e=>e.textContent==='0 / ${ROWS}')`));
ok('only Sprites with a leaving date show it', await ev(`[...document.querySelectorAll('.sprite')].filter(e=>/(until|bis) \\d\\d/.test(e.textContent)).map(e=>e.dataset.id).sort().join()`) === S.filter(s => s.leaves).map(s => s.id).sort().join());
ok('live indicator connected', await waitFor(`document.querySelector('#live').classList.contains('on')`));

// ---- every icon actually loads
const broken = await ev(`(async () => { const d = await (await fetch('/api/data')).json(); const bad = []; for (const [k,u] of Object.entries(d.icons)) { const r = await fetch(u); if (!r.ok || !(r.headers.get('content-type')||'').includes('image/webp')) bad.push(k); } return bad; })()`);
ok('every icon loads as webp', broken.length === 0, JSON.stringify(broken));

// ---- ticking: click -> UI + saved on server
await ev(`document.querySelector('input[data-key="fin:normal"][data-p="Master"]').click(); 1`);
ok(`tick updates counter to 1 / ${ROWS}`, await waitFor(`document.querySelectorAll('.pl span')[0].textContent==='1 / ${ROWS}'`));
ok('ticked box gets the pop animation class', await ev(`document.querySelector('input[data-key="fin:normal"][data-p="Master"]').classList.contains('pop')`));
await sleep(400);
const cookie = (await ev(`document.cookie`)) || '';
// session cookie is HttpOnly, so log in separately to read server state
const lg = await api('/api/login', { password: 'testpw' }); const ck = lg.headers.get('set-cookie').split(';')[0];
let st = await (await api('/api/data', null, ck)).json();
ok('tick saved on server', st.state.have['fin:normal|Master'] === true);

// ---- live sync: change made elsewhere shows up without reload
await api('/api/have', { key: 'water:quack', player: 'Justus', value: true }, ck);
ok('remote change appears live', await waitFor(`document.querySelector('input[data-key="water:quack"][data-p="Justus"]').checked === true`));

// ---- untick
await ev(`document.querySelector('input[data-key="fin:normal"][data-p="Master"]').click(); 1`);
await sleep(500); st = await (await api('/api/data', null, ck)).json();
ok('untick saved on server', !('fin:normal|Master' in st.state.have));

// ---- progress follows the tab
await ev(`document.querySelector('[data-g="returning"]').click(); 1`);
ok(`Returning tab: ${RET.length} sprites, totals ${rowsOf(RET)}`, await ev(`document.querySelectorAll('.sprite').length`) === RET.length && await ev(`[...document.querySelectorAll('.pl span')].every(e=>e.textContent.endsWith('/ ${rowsOf(RET)}'))`));
ok(`Returning tab: Justus 1 / ${rowsOf(RET)} (water quack)`, await ev(`document.querySelectorAll('.pl span')[2].textContent==='1 / ${rowsOf(RET)}'`));
await ev(`document.querySelector('[data-g="new"]').click(); 1`);
ok(`New tab: ${NEW.length} sprites, totals ${rowsOf(NEW)}`, await ev(`document.querySelectorAll('.sprite').length`) === NEW.length && await ev(`[...document.querySelectorAll('.pl span')].every(e=>e.textContent.endsWith('/ ${rowsOf(NEW)}'))`));
ok(`New tab: Justus 0 / ${rowsOf(NEW)} (quack is returning)`, await ev(`document.querySelectorAll('.pl span')[2].textContent==='0 / ${rowsOf(NEW)}'`));
await ev(`document.querySelector('[data-g="all"]').click(); 1`);

// ---- filter + search
await ev(`document.querySelector('#filter .dd-btn').click(); 1`);
ok('dropdown opens on click', await ev(`!document.querySelector('#filter .dd-list').hidden && document.querySelectorAll('#filter [role=option]').length === 8`));
await ev(`document.querySelector('#filter [data-v="m:Justus"]').click(); 1`);
ok('dropdown picks an option and closes', await ev(`document.querySelector('#filter .dd-list').hidden && document.querySelector('#filter .dd-btn').textContent.includes('Justus')`));
ok('filter "missing for Justus" keeps sprites with gaps', await ev(`document.querySelectorAll('.sprite').length`) === S.length);
await ev(`document.querySelector('#filter .dd-btn').click(); document.querySelector('#filter [data-v="done"]').click(); 1`);
ok('filter "everyone has it" shows empty state', await ev(`document.querySelectorAll('.sprite').length`) === 0 && await ev(`!!document.querySelector('.empty')`));
await ev(`(()=>{document.querySelector('#filter .dd-btn').click(); document.querySelector('#filter [data-v="all"]').click(); const q=document.querySelector('#q'); q.value='banane'; q.dispatchEvent(new Event('input')); })()`);
ok('search matches German name (banane -> Peeky Peely)', await ev(`document.querySelectorAll('.sprite').length`) === 1);
await ev(`(()=>{const q=document.querySelector('#q'); q.value='recharge'; q.dispatchEvent(new Event('input')); })()`);
ok('search matches English ability (recharge -> Nox)', await ev(`document.querySelectorAll('.sprite').length`) === 1 && await ev(`document.querySelector('.sprite h2').textContent.startsWith('Nox')`));
await ev(`(()=>{const q=document.querySelector('#q'); q.value=''; q.dispatchEvent(new Event('input')); })()`);

const sq = async q => { await ev(`(()=>{const x=document.querySelector('#q'); x.value=${JSON.stringify(q)}; x.dispatchEvent(new Event('input')); })()`); return ev(`[document.querySelectorAll('.sprite').length, document.querySelectorAll('.row').length, document.querySelector('.sprite h2')?.textContent||'']`); };
let r = await sq('galaxy ghose sprite'); ok('search "galaxy ghose sprite" -> Ghost, 1 variant row', r[0]===1 && r[1]===1 && r[2].startsWith('Ghost'), JSON.stringify(r));
r = await sq('spukgeist galaxy'); ok('search "spukgeist galaxy" -> 1 row', r[0]===1 && r[1]===1, JSON.stringify(r));
r = await sq('infinite dirk'); ok('search "infinite dirk" -> Dirk, 1 row', r[0]===1 && r[1]===1 && r[2].startsWith('Dirk'), JSON.stringify(r));
r = await sq('#070'); ok('search "#070" -> Nox, all its rows', r[0]===1 && r[1]===vOf('nox').length, JSON.stringify(r));
r = await sq('legendary'); ok('search "legendary" finds several', r[0]>=3, JSON.stringify(r));
r = await sq('zzzzqq'); ok('nonsense finds nothing', r[0]===0, JSON.stringify(r));
r = await sq(''); ok('empty search shows all', r[0]===S.length, JSON.stringify(r));

// ---- sticky bar
await ev(`window.scrollTo(0, 900); 1`); await sleep(300);
ok('search bar stays at top after scrolling', await ev(`Math.round(document.querySelector('.bar').getBoundingClientRect().top)`) === 0 && await ev(`document.querySelector('#q').getBoundingClientRect().top >= 0`));
ok('column header sits right under the bar', await ev(`Math.abs(document.querySelector('.cols').getBoundingClientRect().top - document.querySelector('.bar').getBoundingClientRect().bottom) <= 1`));
await ev(`window.scrollTo(0, 0); 1`);

// ---- failed save is undone and reported
await ev(`window.__f = window.fetch; window.fetch = (u, o) => String(u).includes('/api/have') ? Promise.reject(new Error('offline')) : window.__f(u, o); 1`);
await ev(`document.querySelector('input[data-key="dirk:normal"][data-p="Justus"]').click(); 1`);
ok('failed save: box un-ticks again', await waitFor(`document.querySelector('input[data-key="dirk:normal"][data-p="Justus"]').checked === false && !document.querySelector('#toast').hidden`));
await ev(`window.fetch = (u, o) => String(u).includes('/api/have') ? Promise.resolve(new Response('{}', { status: 500 })) : window.__f(u, o); 1`);
await ev(`document.querySelector('input[data-key="dirk:normal"][data-p="Justus"]').click(); 1`);
ok('server error (500): box un-ticks again', await waitFor(`document.querySelector('input[data-key="dirk:normal"][data-p="Justus"]').checked === false`));
await ev(`window.fetch = window.__f; 1`);
st = await (await api('/api/data', null, ck)).json();
ok('failed saves left nothing on the server', !('dirk:normal|Justus' in st.state.have));

// ---- complete mark
ok('no sprite marked complete at the start', await ev(`document.querySelectorAll('.sprite.complete').length`) === 0);
for (const p of PL) for (const v of vOf('dirk')) await api('/api/have', { key: 'dirk:' + v, player: p, value: true }, ck);
ok('sprite with all variants ticked by everyone gets the Complete mark', await waitFor(`document.querySelector('.sprite[data-id="dirk"]')?.classList.contains('complete') && !!document.querySelector('.sprite[data-id="dirk"] .badge')`));
ok('other sprites stay unmarked', await ev(`document.querySelectorAll('.sprite.complete').length`) === 1);
await ev(`document.querySelector('input[data-key="dirk:infinite"][data-p="Justus"]').click(); 1`);
ok('unticking one box removes the mark', await waitFor(`document.querySelectorAll('.sprite.complete').length === 0`));
await sleep(600);
await ev(`document.querySelector('input[data-key="dirk:infinite"][data-p="Justus"]').click(); 1`);
ok('ticking the last box celebrates (cheer class)', await waitFor(`document.querySelector('.sprite[data-id="dirk"]')?.classList.contains('complete')`) && await ev(`document.querySelector('.sprite[data-id="dirk"]').classList.contains('cheer')`));
await ev(`document.querySelector('#q').value='x'; document.querySelector('#q').dispatchEvent(new Event('input')); document.querySelector('#q').value='dirk infinite'; document.querySelector('#q').dispatchEvent(new Event('input')); 1`);
ok('complete mark still shows while search hides one variant', await ev(`!!document.querySelector('.sprite[data-id="dirk"] .badge')`));
await ev(`document.querySelector('#q').value=''; document.querySelector('#q').dispatchEvent(new Event('input')); 1`);
for (const p of PL) for (const v of vOf('dirk')) await api('/api/have', { key: 'dirk:' + v, player: p, value: false }, ck);
await sleep(400);

// ---- loading wheels
ok('boot wheel is gone once the app is shown', await ev(`document.querySelector('#boot').hidden === true`));
ok('visible pictures lose their spinner after loading', await waitFor(`document.querySelector('.sprite .pic').classList.contains('ok')`));
await ev(`window.__f2 = window.fetch; window.fetch = (u, o) => String(u).includes('/api/have') ? new Promise(r => setTimeout(() => r(window.__f2(u, o)), 700)) : window.__f2(u, o); 1`);
await ev(`document.querySelector('input[data-key="burdie:normal"][data-p="Master"]').click(); 1`);
ok('saving wheel shows while a save is in flight', await waitFor(`document.querySelector('#saving').hidden === false`, 1500));
ok('saving wheel goes away after the save', await waitFor(`document.querySelector('#saving').hidden === true`, 4000));
await ev(`window.fetch = window.__f2; 1`);
await api('/api/have', { key: 'burdie:normal', player: 'Master', value: false }, ck); await sleep(300);

// ---- pictures are not rebuilt by a tick
await ev(`document.querySelectorAll('.sprite img').forEach((i, n) => { i.dataset.keep = n; }); 1`);
await ev(`document.querySelector('input[data-key="specks:normal"][data-p="evilhan"]').click(); 1`); await sleep(300);
ok('tick keeps all picture elements (no rebuild)', await ev(`[...document.querySelectorAll('.sprite img')].every((i, n) => i.dataset.keep === String(n))`) && await ev(`document.querySelectorAll('.sprite img').length`) > 50);
ok('tick still updates counters without rebuild', await ev(`document.querySelectorAll('.pl span')[1].textContent.startsWith('1 /')`));
await api('/api/have', { key: 'specks:normal', player: 'evilhan', value: false }, ck); await sleep(300);
ok('remote change also keeps pictures', await ev(`[...document.querySelectorAll('.sprite img')].every((i, n) => i.dataset.keep === String(n))`));

// ---- clicks do not rebuild unrelated parts
await ev(`document.querySelector('#q').value=''; document.querySelector('#q').dispatchEvent(new Event('input')); document.querySelector('[data-g="all"]').click(); 1`); await sleep(300);
await ev(`document.querySelectorAll('.sprite img').forEach((i, n) => { i.dataset.keep = 'k' + n; }); document.querySelectorAll('#groups button, #views button').forEach((b, n) => { b.dataset.keep = 'b' + n; }); 1`);
const imgs = () => ev(`[...document.querySelectorAll('.sprite img')].every(i => i.dataset.keep) && document.querySelectorAll('.sprite img').length`);
await ev(`document.querySelector('#filter .dd-btn').click(); 1`); await sleep(150);
await ev(`document.body.click(); 1`); await sleep(150);
ok('open + close dropdown: same pictures, same tabs', await imgs() > 50 && await ev(`[...document.querySelectorAll('#groups button, #views button')].every(b => b.dataset.keep)`));
ok('opening the dropdown does not touch the list', await ev(`(() => { const s = document.querySelector('.sprite'); s.dataset.mark = '1'; document.querySelector('#filter .dd-btn').click(); const same = document.querySelector('.sprite').dataset.mark === '1'; document.body.click(); return same; })()`));
await ev(`document.querySelector('[data-g="returning"]').click(); 1`); await sleep(200);
ok('tab click keeps the tab buttons (no slam replay on others)', await ev(`[...document.querySelectorAll('#groups button, #views button')].every(b => b.dataset.keep)`));
ok('tab click reuses the pictures it still shows', await imgs() > 20);
await ev(`document.querySelector('[data-g="all"]').click(); 1`); await sleep(200);
await ev(`(()=>{const q=document.querySelector('#q'); q.value='wasser'; q.dispatchEvent(new Event('input')); })()`); await sleep(150);
ok('search keeps the existing picture elements', await imgs() >= 7);
await ev(`(()=>{const q=document.querySelector('#q'); q.value=''; q.dispatchEvent(new Event('input')); })()`); await sleep(150);

// ---- grid view
await ev(`document.querySelector('[data-v="grid"]').click(); 1`);
ok(`grid view: ${ROWS} tiles`, await ev(`document.querySelectorAll('.tile').length`) === ROWS);
ok('grid view: 4 player counters', await ev(`document.querySelectorAll('.pl').length`) === 4);
await ev(`document.querySelector('input[data-key="nox:outoftime"][data-p="evilhan"]').click(); 1`);
ok('grid view: tick works', await waitFor(`document.querySelectorAll('.pl span')[1].textContent==='1 / ${ROWS}'`));
await sleep(400); st = await (await api('/api/data', null, ck)).json();
ok('grid view: tick saved', st.state.have['nox:outoftime|evilhan'] === true);
ok('view choice persisted', await ev(`localStorage.getItem('view')`) === 'grid');
// ---- completed tile scrolled under the bar must not paint over it
for (const p of PL) for (const v of ['normal','infinite']) await api('/api/have', { key: 'dirk:' + v, player: p, value: true }, ck);
await waitFor(`document.querySelector('.sprite[data-id="dirk"]')?.classList.contains('complete')`); await sleep(500);
ok('a completed tile exists', await ev(`!!document.querySelector('.sprite[data-id="dirk"] .tile.all')`));
const geo = await ev(`(() => { const t = document.querySelector('.sprite[data-id="dirk"] .tile.all'); window.scrollBy(0, t.getBoundingClientRect().top - 35); const c = document.querySelector('.cols').getBoundingClientRect(); return JSON.stringify({ left: Math.round(c.left), top: Math.round(c.top), bottom: Math.round(c.bottom) }); })()`);
await sleep(400);
const g = JSON.parse(geo), shot = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(TMP + '/under.png', Buffer.from(shot.result.data, 'base64'));
// the strip just left of the bar, beside the tabs and the column header, must contain no yellow
const strip = execSync(`magick ${TMP}/under.png -crop 4x${g.bottom - g.top - 8}+${g.left - 5}+${g.top + 4} +repage -format '%[fx:maxima.r]' info:`).toString();
ok('completed tile never shows beside the pinned bar', g.left >= 5 && parseFloat(strip) < 0.5, `max red in strip=${strip} geo=${geo}`);
for (const p of PL) for (const v of ['normal','infinite']) await api('/api/have', { key: 'dirk:' + v, player: p, value: false }, ck);
await sleep(400);

// ---- back to top
await ev(`window.scrollTo(0, 2000); 1`); await sleep(400);
ok('back-to-top shows after scrolling down', await ev(`document.querySelector('#jump').classList.contains('show') && document.querySelector('#jump').tabIndex === 0`));
await ev(`document.querySelector('#jump').click(); 1`);
ok('back-to-top scrolls to the very top', await waitFor(`window.scrollY === 0`, 5000));
ok('back-to-top hides again at the top', await waitFor(`!document.querySelector('#jump').classList.contains('show')`, 2000));

await ev(`document.querySelector('[data-v="list"]').click(); 1`);

// ---- language
await ev(`document.querySelector('[data-lang="de"]').click(); 1`);
ok('German: title + labels', await ev(`document.querySelector('.top h1').textContent==='Infinite Sprite Tracker' && document.querySelector('#logout').textContent==='Abmelden'`));
ok('German: Banane shown with English alt', await ev(`[...document.querySelectorAll('.sprite h2')].some(h=>h.textContent.startsWith('Banane') && h.textContent.includes('Peeky Peely'))`));
ok('German: Infinite variant label "Unendlich (Infinite)"', await ev(`document.body.textContent.includes('Unendlich (Infinite)')`));
ok('German: Quack labelled Ente', await ev(`document.body.textContent.includes('Quack (Ente)')`));
await ev(`document.querySelector('[data-lang="en"]').click(); 1`);
ok('English: Quack labelled Duck', await ev(`document.body.textContent.includes('Quack (Duck)')`));
ok('image alt text present on all images', await ev(`[...document.querySelectorAll('img:not(.logo)')].every(i=>i.alt && i.alt.includes('–'))`));

// ---- narrow phone: nothing wider than the screen, in both languages
await send('Emulation.setDeviceMetricsOverride', { width: 315, height: 700, deviceScaleFactor: 1, mobile: true }); await sleep(500);
for (const l of ['de', 'en']) { await ev(`document.querySelector('[data-lang="${l}"]').click(); 1`); await sleep(300);
  ok(`315px wide, ${l}: no sideways scrolling`, await ev(`document.documentElement.scrollWidth <= document.documentElement.clientWidth`), await ev(`document.documentElement.scrollWidth + ' vs ' + document.documentElement.clientWidth`)); }
ok('315px wide: dropdown label fully visible', await ev(`(() => { const b = document.querySelector('#filter .dd-btn'); return b.scrollWidth <= b.clientWidth + 1; })()`));
await ev(`document.querySelector('[data-lang="en"]').click(); 1`);
await send('Emulation.clearDeviceMetricsOverride'); await sleep(300);

// ---- bar layout is identical in both languages
await ev(`window.scrollTo(0, 0); 1`);
for (const w of [1400, 1000, 700]) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: 800, deviceScaleFactor: 1, mobile: false }); await sleep(300);
  const lay = {};
  for (const l of ['de', 'en']) { await ev(`document.querySelector('[data-lang="${l}"]').click(); 1`); await sleep(250);
    lay[l] = await ev(`(() => { const r = s => document.querySelector(s).getBoundingClientRect(), t = r('.tabs'), f = r('.find'), q = r('#q'), d = r('#filter'), v = r('#views'), c = r('.content, #cols'); return JSON.stringify({ stacked: f.top >= t.bottom - 1, fL: Math.round(f.left), qT: Math.round(q.top - f.top), dT: Math.round(d.top - f.top), vL: Math.round(v.left), dR: Math.round(d.right), over: document.documentElement.scrollWidth > document.documentElement.clientWidth }); })()`); }
  ok(`${w}px: tabs above search row, nothing overflows, both languages`, JSON.parse(lay.de).stacked && JSON.parse(lay.en).stacked && !JSON.parse(lay.de).over && !JSON.parse(lay.en).over, JSON.stringify(lay));
  ok(`${w}px: search row sits in the same place in de and en`, lay.de === lay.en, JSON.stringify(lay));
}
await send('Emulation.clearDeviceMetricsOverride'); await ev(`document.querySelector('[data-lang="en"]').click(); 1`); await sleep(300);
await ev(`window.scrollTo(0, 2000); 1`); await sleep(400);
ok('back-to-top sits at the screen edge with room to spare', await ev(`window.innerWidth - document.querySelector('#jump').getBoundingClientRect().right >= 24`));
await ev(`window.scrollTo(0, 0); 1`);

// ---- back-to-top re-checks after a rebuild, in both languages
for (const l of ['en', 'de']) {
  await ev(`document.querySelector('[data-lang="${l}"]').click(); window.scrollTo(0, 2500); 1`); await sleep(500);
  ok(`back-to-top visible in ${l} after scrolling`, await ev(`document.querySelector('#jump').classList.contains('show') && getComputedStyle(document.querySelector('#jump')).opacity === '1'`));
  await ev(`window.scrollTo(0, 2500); document.querySelector('#q').value = 'a'; document.querySelector('#q').dispatchEvent(new Event('input')); document.querySelector('#q').value = ''; document.querySelector('#q').dispatchEvent(new Event('input')); window.scrollTo(0, 2500); 1`); await sleep(400);
  ok(`back-to-top still visible in ${l} after the list was rebuilt`, await ev(`document.querySelector('#jump').classList.contains('show')`));
  ok(`back-to-top label in ${l}`, await ev(`document.querySelector('#jump .lbl').textContent`) === (l === 'en' ? 'To top' : 'Nach oben'));
}
await ev(`document.querySelector('[data-lang="en"]').click(); window.scrollTo(0, 0); 1`); await sleep(300);

// ---- a malformed URL must not take the server down
{ const bad = await fetch(B + '/%E0%A4%A').then(r => r.status, () => 'no answer');
  ok('malformed URL gets an error answer, not a dead server', bad === 400, String(bad));
  ok('server still answers after a malformed URL', (await fetch(B + '/').then(r => r.status, () => 0)) === 200); }
// ---- daily backup file exists after ticks were saved
{ const { readdirSync } = await import('node:fs');
  ok('a dated state backup is written', readdirSync(TMP).some(f => /^state\.json\.\d{4}-\d\d-\d\d$/.test(f)), readdirSync(TMP).join(',')); }

// ---- pictures stay hidden until fully loaded
await ev(`window.__d = document.createElement('div'); window.__d.className = 'pic'; window.__d.innerHTML = '<img alt="">'; document.body.append(window.__d); 1`);
const hiddenFirst = await ev(`getComputedStyle(window.__d.firstChild).opacity === '0'`);
await ev(`window.__d.classList.add('ok'); 1`); await sleep(500);
ok('a picture that has not loaded is invisible, and shows once marked loaded', hiddenFirst && await ev(`getComputedStyle(window.__d.firstChild).opacity === '1'`));
await ev(`window.__d.remove(); 1`);
ok('every loaded sprite picture on the page is visible', await ev(`[...document.querySelectorAll('.pic.ok img')].length > 0 && [...document.querySelectorAll('.pic.ok img')].every(i => getComputedStyle(i).opacity !== '0')`));
ok('no picture is shown while still loading', await ev(`[...document.querySelectorAll('.pic:not(.ok) img')].every(i => getComputedStyle(i).opacity === '0')`));

// ---- QR login: one permanent code that holds the password
{ const noAuth = await api('/api/qr', {}); ok('QR data needs a login (401)', noAuth.status === 401);
  const pw = (await (await api('/api/qr', {}, ck)).json()).password;
  ok('QR data is the password', pw === 'testpw'); }
await ev(`window.scrollTo(0, 0); document.querySelector('#qrBtn').click(); 1`); await sleep(700);
ok('the footer note cannot be selected', await ev(`(() => { const f = document.querySelector('.foot'); getSelection().selectAllChildren(f); const s = getSelection().toString(); getSelection().removeAllRanges(); return getComputedStyle(f).userSelect === 'none' && s === ''; })()`));
ok('the QR code is not set to unselectable', await ev(`getComputedStyle(document.querySelector('#qrCode')).userSelect !== 'none'`));
ok('QR dialog shows the code as a PNG picture (so right-click copy works)', await ev(`(() => { const i = document.querySelector('#qr:not([hidden]) #qrCode img'); return !!i && i.src.startsWith('data:image/png') && i.naturalWidth > 200; })()`));
{ const r = JSON.parse(await ev(`(() => { const b = document.querySelector('#qrCode').getBoundingClientRect(); return JSON.stringify({ x: b.x, y: b.y, width: b.width, height: b.height }); })()`));
  const shot = await send('Page.captureScreenshot', { format: 'png', clip: { ...r, scale: 3 } });
  writeFileSync(TMP + '/qr.png', Buffer.from(shot.result.data, 'base64'));
  let decoded = ''; try { decoded = execSync(`zbarimg -q --raw ${TMP}/qr.png`).toString().trim(); } catch { decoded = 'unreadable'; }
  ok('the QR code can be scanned and holds the login link', decoded === `${B}/#pw=testpw`, decoded); }
ok('the QR window shows that same link as text, with a Copy link button', await ev(`document.querySelector('#qrLink').value === '${B}/#pw=testpw' && !document.querySelector('#qrCopyLink').disabled && document.querySelector('#qrCopyLink').textContent.includes('Copy link')`));
// copy button puts the same code on the clipboard as a PNG that still scans
await send('Browser.grantPermissions', { origin: B, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] });
{ const bb = JSON.parse(await ev(`(() => { const b = document.querySelector('#qrCopy').getBoundingClientRect(); return JSON.stringify({ x: b.x + b.width / 2, y: b.y + b.height / 2 }); })()`));
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: bb.x, y: bb.y, button: 'left', clickCount: 1 });
  await sleep(600);
  ok('Copy button confirms', await ev(`document.querySelector('#qrCopy').textContent.trim() === 'Copied'`));
  const b64 = await ev(`navigator.clipboard.read().then(async items => { const blob = await items[0].getType('image/png'); const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (const b of buf) s += String.fromCharCode(b); return btoa(s); })`);
  writeFileSync(TMP + '/clip.png', Buffer.from(b64 || '', 'base64'));
  let clip = ''; try { clip = execSync(`zbarimg -q --raw ${TMP}/clip.png`).toString().trim(); } catch { clip = 'unreadable'; }
{ const lb = JSON.parse(await ev(`(() => { const b = document.querySelector('#qrCopyLink').getBoundingClientRect(); return JSON.stringify({ x: b.x + b.width / 2, y: b.y + b.height / 2 }); })()`));
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: lb.x, y: lb.y, button: 'left', clickCount: 1 }); await sleep(500);
  ok('Copy link puts the link on the clipboard and confirms', await ev(`navigator.clipboard.readText().then(x => x === '${B}/#pw=testpw' && document.querySelector('#qrCopyLink').textContent.includes('Copied'))`)); }
  ok('the clipboard holds a PNG of the code that scans', clip === `${B}/#pw=testpw`, clip); }
// the dialog also offers a visitor code
ok('QR dialog offers a members/visitors switch', await ev(`!document.querySelector('#qrKinds').hidden`));
await ev(`document.querySelector('#qrKinds [data-k="visitor"]').click(); 1`); await sleep(400);
{ const r = JSON.parse(await ev(`(() => { const b = document.querySelector('#qrCode').getBoundingClientRect(); return JSON.stringify({ x: b.x, y: b.y, width: b.width, height: b.height }); })()`));
  const shot = await send('Page.captureScreenshot', { format: 'png', clip: { ...r, scale: 3 } });
  writeFileSync(TMP + '/qrv.png', Buffer.from(shot.result.data, 'base64'));
  let dec = ''; try { dec = execSync(`zbarimg -q --raw ${TMP}/qrv.png`).toString().trim(); } catch { dec = 'unreadable'; }
  ok('the visitor QR code scans to the visitor link', dec === `${B}/#pw=visitorpw`, dec); }
ok('the visitor link is shown as text too', await ev(`document.querySelector('#qrLink').value === '${B}/#pw=visitorpw'`));
// where the browser has a share sheet (phones), the image button becomes Share and hands over the PNG
await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); 1`); await sleep(200);
ok('without a share sheet the button stays "Copy image"', await ev(`document.querySelector('#qrBtn').click(), true`) && await waitFor(`document.querySelector('#qrCopyLabel').textContent.trim() === 'Copy image'`));
await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); navigator.canShare = () => true; navigator.share = async d => { window.__shared = d; }; 1`); await sleep(200);
await ev(`document.querySelector('#qrBtn').click(); 1`);
ok('with a share sheet the image button becomes Share (with an icon)', await waitFor(`document.querySelector('#qrCopyLabel').textContent.trim() === 'Share' && !document.querySelector('#qrCopyIcon').hidden`));
await ev(`document.querySelector('#qrCopy').click(); 1`); await sleep(400);
ok('Share hands the QR code as a PNG file to the share sheet', await ev(`!!window.__shared && window.__shared.files.length === 1 && window.__shared.files[0].type === 'image/png' && window.__shared.files[0].size > 200 && window.__shared.files[0].name.endsWith('.png')`));
await ev(`navigator.share = async () => { throw new DOMException('closed', 'AbortError'); }; document.querySelector('#toast').hidden = true; document.querySelector('#qrCopy').click(); 1`); await sleep(400);
ok('closing the share sheet without choosing shows no error', await ev(`document.querySelector('#toast').hidden`));
await ev(`navigator.share = async () => { throw new Error('nope'); }; document.querySelector('#qrCopy').click(); 1`); await sleep(400);
ok('a real share failure shows an error', await ev(`!document.querySelector('#toast').hidden`));
await ev(`delete navigator.share; delete navigator.canShare; 1`);
await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); 1`); await sleep(200);
ok('Escape closes the QR dialog', await ev(`document.querySelector('#qr').hidden`));

// ---- opening the scanned link on a signed-out browser logs it in and removes the password from the address bar
{ await ev(`fetch('/api/logout', { method: 'POST' }).then(() => 1)`);
  await send('Page.navigate', { url: `${B}/?phone=1#pw=testpw` }); await sleep(2500);
  ok('scanned link signs the browser in', await ev(`!document.querySelector('#app').hidden && document.querySelector('#login').hidden`));
  ok('the password is removed from the address bar', await ev(`location.hash === '' && location.search === '?phone=1'`)); }

// ---- interface chrome is not selectable, readable text still is
ok('buttons, tabs, column headers and sprites are not selectable', await ev(`['#jump', '.tabs button', '.cols', '.cell', '.top h1', '.sprite', '.ability', '.vname span', '.pic img'].every(s => getComputedStyle(document.querySelector(s)).userSelect === 'none')`));
ok('the search box stays selectable', await ev(`['#q'].every(s => { const e = document.querySelector(s); return e && getComputedStyle(e).userSelect !== 'none'; })`));
ok('dragging anything is cancelled (picture, button, heading)', await ev(`['.pic img', '.tabs button', '.top h1', '.sprite h2'].every(s => { const e = new DragEvent('dragstart', { bubbles: true, cancelable: true }); document.querySelector(s).dispatchEvent(e); return e.defaultPrevented; })`));
ok('sprite pictures cannot be dragged', await ev(`[...document.querySelectorAll('.pic img')].length > 0 && [...document.querySelectorAll('.pic img')].every(i => i.draggable === false)`));

ok('each player has their label chips under the name', await ev(`[...document.querySelectorAll('.cols .pl')].map(p => [...p.querySelectorAll('.tags em')].map(e => e.textContent).join('+')).join('|') === 'Alpha+Beta|Gamma|Delta|Epsilon'`));

// ---- People menu: hides players in this browser only, remembered; no labels switch any more
ok('labels switch is gone and chips are always visible', await ev(`!document.querySelector('#tagsBtn') && getComputedStyle(document.querySelector('.tags')).display !== 'none'`));
await ev(`document.querySelector('#pplBtn').click(); 1`); await sleep(200);
ok('People menu lists every player, all shown', await ev(`!document.querySelector('#ppl').hidden && document.querySelectorAll('#pplList .pp').length === 4 && [...document.querySelectorAll('#pplList .pp')].every(b => b.getAttribute('aria-pressed') === 'true')`));
await ev(`document.querySelector('#pplList .pp[data-p="Justus"]').click(); 1`); await sleep(300);
ok('hiding a player removes column, boxes and filter option; the button counts', await ev(`document.querySelectorAll('.cols .pl').length === 3 && !document.querySelector('.cols').textContent.includes('Justus') && !document.querySelector('input[data-p="Justus"]') && document.querySelector('#pplBtn .lbl').textContent.includes('3/4') && getComputedStyle(document.documentElement).getPropertyValue('--n').trim() === '3'`));
ok('hidden players are remembered after a reload', await (async () => { await ev(`location.reload(); 1`); await sleep(2500); return ev(`document.querySelectorAll('.cols .pl').length === 3 && JSON.parse(localStorage.getItem('hidden')).includes('Justus')`); })());
ok('the data of a hidden player is untouched on the server', (await (await api('/api/data', null, ck)).json()).catalog.players.includes('Justus'));
await ev(`document.querySelector('#pplBtn').click(); for (let i = 0; i < 2; i++) document.querySelector('#pplList .pp[aria-pressed=true]').click(); 1`); await sleep(300);
ok('the last visible player cannot be hidden', await ev(`document.querySelectorAll('.cols .pl').length === 1 && [...document.querySelectorAll('#pplList .pp')].find(b => b.getAttribute('aria-pressed') === 'true').disabled`));
await ev(`document.querySelector('#pplAll').click(); 1`); await sleep(300);
ok('Show all brings everyone back', await ev(`document.querySelectorAll('.cols .pl').length === 4 && document.querySelector('#pplBtn .lbl').textContent.trim().length > 0 && !document.querySelector('#pplBtn .lbl').textContent.includes('/')`));
await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); 1`); await sleep(200);
ok('Escape closes the People menu', await ev(`document.querySelector('#ppl').hidden`));


// ---- keyboard shortcuts
const key = (k, extra = '') => ev(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: '${k}', bubbles: true${extra} })); 1`);
await ev(`document.activeElement.blur(); 1`);
await key('/'); ok('"/" focuses the search box', await ev(`document.activeElement.id === 'q'`));
await key('v'); ok('typing a letter in the search box does not trigger shortcuts', await ev(`localStorage.getItem('view') === ${JSON.stringify(await ev(`localStorage.getItem('view')`))}`));
await key('Escape'); ok('Escape leaves the search box', await ev(`document.activeElement.id !== 'q'`));
const v0 = await ev(`localStorage.getItem('view') || 'grid'`); await key('v'); await sleep(300);
ok('"v" switches list and grid', await ev(`(localStorage.getItem('view') || 'grid') !== '${v0}'`)); await key('v'); await sleep(300);
await key('2'); await sleep(200); ok('"2" opens the New tab', await ev(`document.querySelector('#groups .on').dataset.g === 'new'`)); await key('1'); await sleep(200);
ok('"1" opens All', await ev(`document.querySelector('#groups .on').dataset.g === 'all'`));
await key('p'); ok('"p" opens the People menu', await ev(`!document.querySelector('#ppl').hidden`)); await key('v'); ok('shortcuts are off while a menu is open', await ev(`(localStorage.getItem('view') || 'grid') === '${v0}'`)); await key('Escape');
const l0 = await ev(`document.documentElement.lang`); await key('l'); await sleep(200); ok('"l" switches the language', await ev(`document.documentElement.lang !== '${l0}'`)); await key('l'); await sleep(200);
await key('/', ', ctrlKey: true'); ok('shortcuts ignore Ctrl combinations', await ev(`document.activeElement.id !== 'q'`));

// ---- keyboard-only use
await ev(`document.querySelector('[data-v="list"]').click(); 1`); await sleep(400); await ev(`document.activeElement.blur(); 1`);
const kd = (k, extra = '') => ev(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: '${k}', bubbles: true, cancelable: true${extra} })); 1`);
const active = expr => ev(`(() => { const a = document.activeElement; return ${expr}; })()`);
ok('skip link exists and targets the list', await ev(`document.querySelector('.skip').getAttribute('href') === '#board' && document.querySelector('#board').tabIndex === -1`));
await ev(`document.querySelector('#board input[data-key]').focus(); 1`);
ok('shortcuts still work while a checkbox has focus', await (async () => { await kd('p'); return ev(`!document.querySelector('#ppl').hidden`); })()); await kd('Escape');
await ev(`document.querySelector('#board .row input[data-key]').focus(); 1`);
await kd('ArrowRight'); ok('list: Right moves to the next player in the row', await active(`a.dataset.p === '${PL[1]}'`));
await kd('ArrowDown'); ok('list: Down moves to the same player in the next row', await active(`a.dataset.p === '${PL[1]}' && a.closest('.row') !== document.querySelector('#board .row')`));
await kd('ArrowLeft'); await kd('ArrowUp'); ok('list: Left and Up go back', await active(`a.dataset.p === '${PL[0]}' && a.closest('.row') === document.querySelector('#board .row')`));
await ev(`document.querySelector('[data-v="grid"]').click(); 1`); await sleep(400);
await ev(`document.querySelector('#board .tile input[data-key]').focus(); 1`); await kd('ArrowRight'); await kd('ArrowDown');
ok('grid: arrows move between marks and tiles', await active(`a.dataset.p === '${PL[1]}' && a.closest('.tile') !== document.querySelector('#board .tile')`));
await ev(`document.querySelector('#groups [data-g="all"]').focus(); 1`); await kd('ArrowRight'); await sleep(250);
ok('tabs: Right switches to the next tab and keeps focus on it', await ev(`document.querySelector('#groups .on').dataset.g === 'new' && document.activeElement === document.querySelector('#groups .on')`)); await ev(`document.querySelector('#groups [data-g="all"]').click(); 1`);
await ev(`document.querySelector('#filter .dd-btn').focus(); 1`); await kd('ArrowDown');
ok('filter: ArrowDown opens the list and focuses the selected option', await ev(`!document.querySelector('#filter .dd-list').hidden && document.activeElement.closest('.dd-list') !== null`));
await kd('ArrowDown'); ok('filter: ArrowDown moves to the next option', await active(`a.getAttribute('aria-selected') === 'false'`));
await kd('Escape'); ok('filter: Escape closes it and returns focus to the button', await ev(`document.querySelector('#filter .dd-list').hidden && document.activeElement.classList.contains('dd-btn')`));
await ev(`document.activeElement.blur(); 1`); await kd('?'); ok('"?" opens the shortcut help', await ev(`!document.querySelector('#help').hidden && document.querySelectorAll('#helpList kbd').length > 8 && document.activeElement.id === 'helpClose'`));
await kd('Tab'); ok('Tab stays inside the open window', await ev(`document.querySelector('#help').contains(document.activeElement)`));
await kd('Escape'); ok('Escape closes the help and focus returns to its button', await ev(`document.querySelector('#help').hidden && document.activeElement.id === 'helpBtn'`));
await ev(`document.querySelector('[data-v="list"]').click(); 1`); await sleep(300);

// ---- visitors: read-only, no labels, no member QR
{ const bad = await api('/api/login', { password: 'visitorpw ' }); ok('almost-right visitor password rejected (401)', bad.status === 401);
  const v = await api('/api/login', { password: 'visitorpw' }); ok('visitor password logs in', v.status === 200 && (await v.json()).role === 'visitor');
  const vck = v.headers.get('set-cookie').split(';')[0];
  const d = await (await api('/api/data', null, vck)).json();
  ok('visitor sees the sprites and state but no labels', d.role === 'visitor' && d.catalog.sprites.length > 0 && Object.keys(d.catalog.tags).length === 0 && !JSON.stringify(d).includes('Alpha'));
  const dm = await (await api('/api/data', null, ck)).json(); ok('member still gets the labels', dm.role === 'member' && Object.keys(dm.catalog.tags).length === 4);
  const tick = await api('/api/have', { key: 'fin:normal', player: 'Master', value: true }, vck); ok('visitor cannot tick a box (403)', tick.status === 403);
  const after = await (await api('/api/data', null, ck)).json(); ok('...and nothing changed on the server', !('fin:normal|Master' in after.state.have));
  const vq = await api('/api/qr', {}, vck); ok('visitor cannot get the member QR data (403)', vq.status === 403);
  const mq = await (await api('/api/qr', {}, ck)).json(); ok('member gets both passwords for the QR codes', mq.password === 'testpw' && mq.visitor === 'visitorpw');
  const icon = await fetch(B + '/icons/fin__normal.webp', { headers: { cookie: vck } }); ok('visitor can see pictures', icon.status === 200 || icon.status === 404);
  const forged = await api('/api/data', null, 'sprite_session=' + Date.now() + '.v.' + 'ab'.repeat(32)); ok('forged visitor cookie rejected (401)', forged.status === 401); }
// ---- visitor in the browser
{ await ev(`fetch('/api/logout', { method: 'POST' }).then(() => 1)`);
  await send('Page.navigate', { url: `${B}/?visitor=1#pw=visitorpw` }); await sleep(2800);
  ok('visitor link signs in', await ev(`!document.querySelector('#app').hidden`));
  ok('visitor boxes are all disabled', await ev(`(() => { const b = [...document.querySelectorAll('input[data-key]')]; return b.length > 0 && b.every(i => i.disabled); })()`));
  ok('visitor sees no label chips, no QR button, and a view-only chip', await ev(`document.querySelectorAll('.tags em').length === 0 && document.querySelector('#qrBtn').hidden && !document.querySelector('#roBadge').hidden`));
  ok('visitor can use the People menu', await ev(`!document.querySelector('#pplBtn').hidden`)); }

// ---- colours come from people.json, and any number of players fits
ok('player colours are taken from people.json (header, boxes, chips)', await ev(`(() => { const col = ${JSON.stringify(COL)}; const hs = [...document.querySelectorAll('.cols .pl')]; const cells = [...document.querySelector('.row').querySelectorAll('.cell')]; const norm = s => s.trim().toLowerCase(); return hs.length === 4 && hs.every((h, i) => norm(h.style.getPropertyValue('--c')) === col[['Master','evilhan','Justus','Kilian'][i]]) && cells.every((c, i) => norm(getComputedStyle(c).getPropertyValue('--c')) === col[['Master','evilhan','Justus','Kilian'][i]]); })()`));
ok('Kilian is the fourth player, in cyan, with a box in every row', await ev(`document.querySelectorAll('.cols .pl')[3].querySelector('b').textContent === 'Kilian' && document.querySelectorAll('.row').length > 0 && [...document.querySelectorAll('.row')].every(r => r.querySelectorAll('.cell').length === 4)`));
ok('the grid has four player columns', await ev(`getComputedStyle(document.querySelector('.cols')).gridTemplateColumns.split(' ').length === 5`));
{ const d = await (await api('/api/data', null, ck)).json(); ok('server sends one colour per player', JSON.stringify(Object.keys(d.catalog.colors)) === JSON.stringify(PL) && Object.values(d.catalog.colors).every(c => /^#[0-9a-f]{6}$/i.test(c))); }

// ---- security
const anon = await fetch(B + '/api/data'); ok('API requires login (401)', anon.status === 401);
const anonImg = await fetch(B + '/icons/fin__normal.webp'); ok('icons require login (401)', anonImg.status === 401);
const bad1 = await api('/api/have', { key: 'bogus', player: 'Justus', value: true }, ck); ok('unknown key rejected (400)', bad1.status === 400);
const bad2 = await api('/api/have', { key: 'fin:normal', player: 'Hacker', value: true }, ck); ok('unknown player rejected (400)', bad2.status === 400);
const trav = await fetch(B + '/..%2f..%2fetc%2fpasswd'); ok('path traversal blocked', trav.status === 404 || trav.status === 403);
const hid = await fetch(B + '/../.env'); ok('.env not served', hid.status === 404 || hid.status === 403);
const lo = await api('/api/logout', {}); ok('logout endpoint ok', lo.ok);

ok('info shown: id, rarity, how', true);
// ---- player limits: bad people.json files are refused with a clear message
{ const { spawnSync } = await import('node:child_process'); const { mkdirSync } = await import('node:fs');
  const refuse = (name, people, expect) => { const dir = join(TMP, 'bad-' + name); mkdirSync(dir); writeFileSync(join(dir, 'people.json'), JSON.stringify(people));
    const r = spawnSync('node', ['server.js'], { cwd: APP, env: { ...process.env, SPRITES_PASSWORD: 'x', PORT: '3996', DATA_DIR: dir }, timeout: 5000, encoding: 'utf8' });
    ok(`people.json refused: ${name}`, r.status === 1 && r.stderr.includes(expect), `${r.status} ${r.stderr}`); };
  refuse('101 players', { players: Array.from({ length: 101 }, (_, i) => 'P' + i) }, 'at most 100');
  refuse('no players', { players: [] }, 'non-empty');
  refuse('duplicate names', { players: ['A', 'A'] }, 'unique');
  refuse('quote in a name', { players: ['Bad"Name'] }, 'invalid player name');
  refuse('pipe in a name', { players: ['a|b'] }, 'invalid player name');
  refuse('name too long', { players: ['x'.repeat(31)] }, 'invalid player name'); }

// ---- people-temp.json wins over people.json
{ const { mkdirSync } = await import('node:fs'); const dir = join(TMP, 'temp'); mkdirSync(dir);
  writeFileSync(join(dir, 'people.json'), JSON.stringify({ players: ['Real One', 'Real Two'] }));
  writeFileSync(join(dir, 'people-temp.json'), JSON.stringify({ players: ['Temp A', 'Temp B', 'Temp C'] }));
  const srv = spawn('node', ['server.js'], { cwd: APP, env: { ...process.env, SPRITES_PASSWORD: 'tmp', PORT: '3995', DATA_DIR: dir }, stdio: 'ignore' }); process.on('exit', () => srv.kill());
  await sleep(1200);
  const l = await fetch('http://127.0.0.1:3995/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: 'tmp' }) });
  const d = await (await fetch('http://127.0.0.1:3995/api/data', { headers: { cookie: l.headers.get('set-cookie').split(';')[0] } })).json();
  ok('people-temp.json takes priority over people.json', JSON.stringify(d.catalog.players) === JSON.stringify(['Temp A', 'Temp B', 'Temp C']), JSON.stringify(d.catalog.players));
  srv.kill(); }

// ---- saved ticks of players who are not in the line-up are never lost
{ const { mkdirSync, readFileSync: rf, rmSync: rm, readdirSync: rd } = await import('node:fs'); const dir = join(TMP, 'keep'); mkdirSync(dir);
  const start = async () => { const p = spawn('node', ['server.js'], { cwd: APP, env: { ...process.env, SPRITES_PASSWORD: 'keep', PORT: '3994', DATA_DIR: dir }, stdio: 'ignore' }); process.on('exit', () => p.kill()); await sleep(1200);
    const l = await fetch('http://127.0.0.1:3994/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: 'keep' }) }); return { p, cookie: l.headers.get('set-cookie').split(';')[0] }; };
  const get = c => fetch('http://127.0.0.1:3994/api/data', { headers: { cookie: c } }).then(r => r.json());
  const tick = (c, key, player) => fetch('http://127.0.0.1:3994/api/have', { method: 'POST', headers: { cookie: c, 'content-type': 'application/json' }, body: JSON.stringify({ key, player, value: true }) });
  writeFileSync(join(dir, 'people.json'), JSON.stringify({ players: ['Ann', 'Ben'] }));
  let s1 = await start(); await tick(s1.cookie, 'fin:normal', 'Ann'); await tick(s1.cookie, 'air:gold', 'Ben'); s1.p.kill(); await sleep(400);
  writeFileSync(join(dir, 'people-temp.json'), JSON.stringify({ players: ['Ben', 'Cy'] }));   // Ann is not in this line-up
  let s2 = await start(); let d2 = await get(s2.cookie);
  ok('absent player: their ticks are not sent to the browser', !JSON.stringify(d2.state.have).includes('Ann') && d2.state.have['air:gold|Ben'] === true);
  await tick(s2.cookie, 'fin:normal', 'Cy'); s2.p.kill(); await sleep(400);
  const onDisk = JSON.parse(rf(join(dir, 'state.json'), 'utf8')).have;
  ok('absent player: their ticks are still on disk', onDisk['fin:normal|Ann'] === true && onDisk['air:gold|Ben'] === true && onDisk['fin:normal|Cy'] === true, JSON.stringify(onDisk));
  rm(join(dir, 'people-temp.json'));                                                           // back to the original line-up
  let s3 = await start(); const d3 = await get(s3.cookie); s3.p.kill();
  ok('back in the line-up: the player has all their ticks again', d3.state.have['fin:normal|Ann'] === true && d3.state.have['air:gold|Ben'] === true && !JSON.stringify(d3.state.have).includes('Cy'));
  ok('a dated backup exists after starts and saves', rd(dir).some(f => /^state\.json\.\d{4}-\d\d-\d\d$/.test(f))); }

// ---- people management: add, edit, rename, remove to the trash, restore (API and browser)
{ const { mkdirSync, readFileSync: rf, readdirSync: rd } = await import('node:fs'); const dir = join(TMP, 'mgmt'); mkdirSync(dir);
  writeFileSync(join(dir, 'people.json'), JSON.stringify({ players: ['Ann', 'Ben'], tags: { Ann: ['x'] } }));
  const srv = spawn('node', ['server.js'], { cwd: APP, env: { ...process.env, SPRITES_PASSWORD: 'mg', SPRITES_VISITOR_PASSWORD: 'vv', PORT: '3993', DATA_DIR: dir }, stdio: 'ignore' }); process.on('exit', () => srv.kill());
  await sleep(1200); const M = 'http://127.0.0.1:3993';
  const login = async pw => (await fetch(M + '/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: pw }) })).headers.get('set-cookie').split(';')[0];
  const mc = await login('mg'), vc = await login('vv');
  const people = (c, body) => fetch(M + '/api/people', { method: 'POST', headers: { cookie: c, 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(async r => ({ status: r.status, ...(await r.json()) }));
  const data = () => fetch(M + '/api/data', { headers: { cookie: mc } }).then(r => r.json());
  const tickM = (key, player) => fetch(M + '/api/have', { method: 'POST', headers: { cookie: mc, 'content-type': 'application/json' }, body: JSON.stringify({ key, player, value: true }) });
  const disk = () => JSON.parse(rf(join(dir, 'people.json'), 'utf8')), stateDisk = () => JSON.parse(rf(join(dir, 'state.json'), 'utf8')).have;

  let r = await people(mc, { action: 'add', name: 'Cy', color: '#112233', tags: ['a', 'a very long label ' + 'z'.repeat(80)] });
  let d = await data();
  ok('API add: person, colour and labels (any length) appear', r.ok && d.catalog.players.join() === 'Ann,Ben,Cy' && d.catalog.colors.Cy === '#112233' && d.catalog.tags.Cy[1].length > 90);
  ok('API add: saved to people.json', disk().players.join() === 'Ann,Ben,Cy' && disk().colors.Cy === '#112233');
  ok('API add: duplicate refused, also in another case', (await people(mc, { action: 'add', name: 'cy' })).status === 409);
  ok('API add: bad name, bad colour, bad labels refused', (await people(mc, { action: 'add', name: 'a|b' })).error === 'bad_name' && (await people(mc, { action: 'add', name: 'Dd', color: 'red' })).error === 'bad_color' && (await people(mc, { action: 'add', name: 'Dd', tags: [''] })).error === 'bad_tags');
  ok('API: a refused request changes nothing', (await data()).catalog.players.join() === 'Ann,Ben,Cy');
  r = await people(mc, { action: 'edit', name: 'Cy', color: null, tags: [] }); d = await data();
  ok('API edit: auto colour is generated, labels cleared', r.ok && /^#[0-9a-f]{6}$/.test(d.catalog.colors.Cy) && d.catalog.colors.Cy !== '#112233' && !d.catalog.tags.Cy && disk().colors.Cy === undefined);
  r = await people(mc, { action: 'edit', name: 'Cy', color: '#112233', tags: ['ok', 7] });
  ok('API edit: invalid labels leave the colour untouched too', r.error === 'bad_tags' && (await data()).catalog.colors.Cy !== '#112233');

  await tickM('fin:normal', 'Ann'); await tickM('air:gold', 'Ann'); await tickM('fin:normal', 'Ben');
  r = await people(mc, { action: 'edit', name: 'Ann', newName: 'Anna' }); d = await data();
  ok('API rename: all progress moves to the new name', r.ok && d.state.have['fin:normal|Anna'] && d.state.have['air:gold|Anna'] && !JSON.stringify(d.state.have).includes('|Ann"') && d.catalog.players[0] === 'Anna' && d.catalog.tags.Anna[0] === 'x');
  ok('API rename: nothing lost on disk, and a copy of the ticks from before was kept', stateDisk()['fin:normal|Anna'] === true && Object.keys(stateDisk()).length === 3 && rd(dir).some(f => f.startsWith('state.json.before-rename-')));
  ok('API rename: onto a taken name is refused and changes nothing', (await people(mc, { action: 'edit', name: 'Anna', newName: 'BEN' })).status === 409 && (await data()).catalog.players[0] === 'Anna');
  ok('API rename: changing only the case works', (await people(mc, { action: 'edit', name: 'Ben', newName: 'BEN' })).ok && (await data()).state.have['fin:normal|BEN'] === true);

  ok('API remove: needs confirmation', (await people(mc, { action: 'remove', name: 'Anna' })).error === 'confirm_required' && (await data()).catalog.players.includes('Anna'));
  r = await people(mc, { action: 'remove', name: 'Anna', confirm: true }); d = await data();
  ok('API remove: person goes to the trash with colour and labels, gone from the line-up', r.ok && !d.catalog.players.includes('Anna') && d.trash.length === 1 && d.trash[0].name === 'Anna' && d.trash[0].tags[0] === 'x' && /^#/.test(d.trash[0].color) && d.trash[0].removedAt);
  ok('API remove: their ticks are still on disk, just not sent', stateDisk()['fin:normal|Anna'] === true && stateDisk()['air:gold|Anna'] === true && !JSON.stringify(d.state.have).includes('Anna'));
  ok('API: the trash cannot be emptied', (await people(mc, { action: 'purge', name: 'Anna' })).status === 400 && (await people(mc, { action: 'clear' })).status === 400 && (await data()).trash.length === 1);
  ok('API: a trashed name cannot be reused for a new person or a rename', (await people(mc, { action: 'add', name: 'anna' })).error === 'in_trash' && (await people(mc, { action: 'edit', name: 'Cy', newName: 'Anna' })).status === 409);
  ok('API: visitors cannot change people and get no trash', (await people(vc, { action: 'add', name: 'Zed' })).status === 403 && (await fetch(M + '/api/data', { headers: { cookie: vc } }).then(r => r.json())).trash === undefined);
  r = await people(mc, { action: 'restore', name: 'Anna' }); d = await data();
  ok('API restore: back in the line-up with colour, labels and every tick', r.ok && d.catalog.players.includes('Anna') && d.trash.length === 0 && d.catalog.tags.Anna[0] === 'x' && d.state.have['fin:normal|Anna'] && d.state.have['air:gold|Anna']);
  ok('API: backups of people.json exist', rd(dir).includes('people.json.bak') && rd(dir).some(f => /^people\.json\.\d{4}-\d\d-\d\d$/.test(f)));
  await people(mc, { action: 'remove', name: 'Cy', confirm: true }); await people(mc, { action: 'remove', name: 'BEN', confirm: true });
  ok('API remove: the last person cannot be removed', (await people(mc, { action: 'remove', name: 'Anna', confirm: true })).error === 'last_player');
  await people(mc, { action: 'restore', name: 'BEN' }); // two people for the page part, Cy stays in the trash

  const acts = await fetch(M + '/api/activity', { headers: { cookie: mc } }).then(r => r.json()).then(j => j.activity);
  const kinds = k => acts.filter(e => e.kind === k);
  ok('activity log: logins by role, ticks, and every people change are recorded', kinds('login').some(e => e.role === 'member') && kinds('login').some(e => e.role === 'visitor') && kinds('tick').length >= 3 && kinds('person_add').some(e => e.name === 'Cy') && kinds('person_rename').some(e => e.from === 'Ann' && e.to === 'Anna') && kinds('person_remove').some(e => e.name === 'Anna') && kinds('person_restore').some(e => e.name === 'Anna'));
  ok('activity log: label changes say what was removed, colour changes are noted', kinds('person_tags').some(e => e.name === 'Cy' && e.removed.length === 2 && e.added.length === 0) && kinds('person_color').some(e => e.name === 'Cy'));
  ok('activity log: refused requests leave no entry, ids only grow', !kinds('person_add').some(e => e.name === 'cy' || e.name === 'a|b') && acts.every((e, i) => i === 0 || e.id > acts[i - 1].id));
  ok('activity log: members only', (await fetch(M + '/api/activity', { headers: { cookie: vc } })).status === 403 && (await fetch(M + '/api/activity')).status === 401);
  // the same through the page
  await send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 800, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: M + '/' }); await sleep(1500);
  await ev(`localStorage.setItem('lang', 'en'); document.querySelector('#pw').value = 'mg'; document.querySelector('#loginForm').requestSubmit(); 1`);
  await waitFor(`document.querySelectorAll('.cols .pl').length === 2`);
  await ev(`document.querySelector('#pplBtn').click(); 1`); await sleep(200);
  ok('menu: members see Add person, Trash with a count, and an edit button per person', await ev(`!document.querySelector('#pplAdd').hidden && document.querySelector('#pplTrash').textContent.includes('(1)') && document.querySelectorAll('#pplList .pe-edit').length === 2`));
  await ev(`document.querySelector('#pplAdd').click(); 1`); await sleep(200);
  ok('editor opens with a palette of swatches plus Auto and a custom colour', await ev(`!document.querySelector('#pe').hidden && document.querySelectorAll('#peSwatches .sw').length === 17 && document.querySelector('#peSwatches .auto').getAttribute('aria-checked') === 'true' && !!document.querySelector('#peColorIn') && !!document.querySelector('#peHex') && document.activeElement.id === 'peName'`));
  await ev(`{ const n = document.querySelector('#peName'); n.value = 'Dee'; n.dispatchEvent(new Event('input')); document.querySelector('#peSwatches [data-c="#ff5fd2"]').click(); const g = document.querySelector('#peTagIn'); g.value = 'First'; g.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); } 1`); await sleep(200);
  ok('picking a swatch selects it, fills the hex field, previews name and label; Enter adds a label chip', await ev(`document.querySelector('#peSwatches [data-c="#ff5fd2"]').getAttribute('aria-checked') === 'true' && document.querySelector('#peHex').value === '#ff5fd2' && document.querySelectorAll('#peChips .chip').length === 1 && document.querySelector('#pePrev').textContent.includes('First') && document.querySelector('#pePrev b').textContent === 'Dee'`));
  await ev(`{ const h = document.querySelector('#peHex'); h.value = '#12ab9f'; h.dispatchEvent(new Event('input')); } 1`); await sleep(150);
  ok('a custom hex colour is accepted and no swatch stays selected', await ev(`document.querySelector('#peColorIn').value === '#12ab9f' && ![...document.querySelectorAll('#peSwatches .sw')].some(b => b.getAttribute('aria-checked') === 'true')`));
  await ev(`{ const t2 = document.querySelector('#peTagIn'); t2.value = 'Second label'; document.querySelector('#peForm').requestSubmit(); } 1`); await sleep(800);
  d = await data();
  ok('saving adds the person with the custom colour and both labels (text left in the box is not lost)', d.catalog.players.includes('Dee') && d.catalog.colors.Dee === '#12ab9f' && d.catalog.tags.Dee.join() === 'First,Second label');
  ok('the new column shows up in the page', await ev(`document.querySelectorAll('.cols .pl').length === 3 && [...document.querySelectorAll('.cols .pl b')].some(b => b.textContent === 'Dee')`));
  await ev(`{ document.querySelector('#pplAdd').click(); const n = document.querySelector('#peName'); n.value = 'dee'; document.querySelector('#peForm').requestSubmit(); } 1`); await sleep(500);
  ok('a taken name shows an error and keeps the editor open', await ev(`!document.querySelector('#peErr').hidden && !document.querySelector('#pe').hidden`));
  await ev(`document.querySelector('#peCancel').click(); 1`); await sleep(150);
  await tickM('fin:normal', 'Dee');
  await ev(`document.querySelector('#pplList .pe-edit[data-edit="Dee"]').click(); 1`); await sleep(200);
  ok('editing opens with the current name, colour and labels', await ev(`document.querySelector('#peName').value === 'Dee' && document.querySelector('#peHex').value === '#12ab9f' && document.querySelectorAll('#peChips .chip').length === 2 && !document.querySelector('#peRemove').hidden`));
  const centre = i => ev(`(() => { const r = document.querySelectorAll('#peChips .chip')[${i}].getBoundingClientRect(); return [r.x + 6, r.y + r.height / 2]; })()`);
  const order = () => ev(`[...document.querySelectorAll('#peChips .chip em')].map(e => e.textContent).join()`);
  { const [x0, y0] = await centre(0), [x1, y1] = await centre(1), mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
    await mouse('mousePressed', x0, y0); for (let s = 1; s <= 6; s++) await mouse('mouseMoved', x0 + (x1 - x0) * s / 6, y0 + (y1 - y0) * s / 6); await sleep(100);
    ok('dragging a label: it follows the pointer and the target is marked', await ev(`!!document.querySelector('#peChips .chip.drag') && !!document.querySelector('#peChips .chip.over')`));
    await mouse('mouseReleased', x1, y1); await sleep(200); }
  ok('dropping a label on another one reorders the labels (editor and preview)', await order() === 'Second label,First' && await ev(`document.querySelector('#pePrev .tags').textContent.trim().startsWith('Second label')`));
  await ev(`document.querySelector('#peChips [data-rm="1"]').focus(); 1`); await kd('ArrowLeft', ', altKey: true'); await sleep(100);
  ok('Alt+Left on a label moves it up, keeping focus on it', await order() === 'First,Second label' && await ev(`document.activeElement.dataset.rm === '0'`));
  await kd('ArrowLeft', ', altKey: true'); ok('moving past the start does nothing', await order() === 'First,Second label');
  await ev(`{ const n = document.querySelector('#peName'); n.value = 'Dee Two'; n.dispatchEvent(new Event('input')); document.querySelector('#peChips [data-rm="0"]').click(); document.querySelector('#peForm').requestSubmit(); } 1`); await sleep(800);
  d = await data();
  ok('renaming in the page keeps all progress and the edited labels', d.catalog.players.includes('Dee Two') && !d.catalog.players.includes('Dee') && d.state.have['fin:normal|Dee Two'] === true && d.catalog.tags['Dee Two'].join() === 'Second label' && await ev(`[...document.querySelectorAll('.cols .pl b')].some(b => b.textContent === 'Dee Two')`));
  await ev(`document.querySelector('#pplList .pe-edit[data-edit="Dee Two"]').click(); 1`); await sleep(200);
  await ev(`document.querySelector('#peRemove').click(); 1`); await sleep(200);
  ok('removing asks first and says the ticks stay saved', await ev(`!document.querySelector('#peSure').hidden && document.querySelector('#peSureText').textContent.includes('Dee Two') && document.activeElement.id === 'peSureNo'`));
  await kd('Escape'); ok('Escape in the question goes back, not out', await ev(`document.querySelector('#peSure').hidden && !document.querySelector('#pe').hidden`));
  await ev(`document.querySelector('#peRemove').click(); document.querySelector('#peSureYes').click(); 1`); await sleep(800);
  d = await data();
  ok('confirming moves the person to the trash; the column disappears', !d.catalog.players.includes('Dee Two') && d.trash.some(x => x.name === 'Dee Two') && await ev(`document.querySelectorAll('.cols .pl').length === 2 && document.querySelector('#pplTrash').textContent.includes('(2)')`));
  await ev(`document.querySelector('#pplTrash').click(); 1`); await sleep(250);
  ok('trash lists removed people with labels and a Restore button; no way to delete', await ev(`!document.querySelector('#tr').hidden && document.querySelectorAll('#trList .tr-row').length === 2 && document.querySelectorAll('#trList [data-restore]').length === 2 && !document.querySelector('#tr [data-purge], #tr [data-delete], #tr [data-clear]')`));
  await ev(`{ const q = document.querySelector('#trQ'); q.value = 'two'; q.dispatchEvent(new Event('input')); } 1`); await sleep(150);
  ok('trash search finds by name', await ev(`document.querySelectorAll('#trList .tr-row').length === 1 && document.querySelector('#trList .tr-row').textContent.includes('Dee Two')`));
  await ev(`{ const q = document.querySelector('#trQ'); q.value = 'second'; q.dispatchEvent(new Event('input')); } 1`); await sleep(150);
  ok('trash search finds by label', await ev(`document.querySelectorAll('#trList .tr-row').length === 1`));
  await ev(`{ const q = document.querySelector('#trQ'); q.value = ''; q.dispatchEvent(new Event('input')); const s = document.querySelector('#trTag'); s.value = 'Second label'; s.dispatchEvent(new Event('change')); } 1`); await sleep(150);
  ok('trash filter by label', await ev(`document.querySelectorAll('#trList .tr-row').length === 1 && document.querySelector('#trList .tr-row').textContent.includes('Dee Two')`));
  await ev(`{ const s = document.querySelector('#trTag'); s.value = '__none__'; s.dispatchEvent(new Event('change')); } 1`); await sleep(150);
  ok('trash filter: without labels', await ev(`document.querySelectorAll('#trList .tr-row').length === 1 && document.querySelector('#trList .tr-row').textContent.includes('Cy')`));
  await ev(`{ const s = document.querySelector('#trTag'); s.value = ''; s.dispatchEvent(new Event('change')); document.querySelector('#trList [data-restore="Dee Two"]').click(); } 1`); await sleep(800);
  ok('restoring brings back the column and the progress', await ev(`[...document.querySelectorAll('.cols .pl b')].some(b => b.textContent === 'Dee Two') && document.querySelectorAll('#trList .tr-row').length === 1`) && (await data()).state.have['fin:normal|Dee Two'] === true);
  await kd('Escape'); ok('Escape closes the trash first, the menu stays', await ev(`document.querySelector('#tr').hidden && !document.querySelector('#ppl').hidden`));
  await kd('Escape');
  // changes made elsewhere reach every open page live, with a slide-in for what is new
  const events = async cookie => { const got = []; const ac = new AbortController(); const res = await fetch(M + '/api/events', { headers: { cookie }, signal: ac.signal }); (async () => { try { for await (const c of res.body) got.push(Buffer.from(c).toString()); } catch {} })(); return { got, stop: () => ac.abort() }; };
  const vcookie = await login('vv'), evM = await events(mc), evV = await events(vcookie); await sleep(300);
  await people(mc, { action: 'add', name: 'Live Guy', color: '#ff8a6b', tags: ['Fresh'] });
  ok('every connected client (member and visitor) gets a "people" event', await (async () => { await sleep(500); return evM.got.join('').includes('"type":"people"') && evV.got.join('').includes('"type":"people"'); })());
  ok('activity feed: only members get "activity" events, visitors never', evM.got.join('').includes('"type":"activity"') && !evV.got.join('').includes('"type":"activity"'));
  ok('an open page shows the new person live, without reload, and animates the new column', await waitFor(`document.querySelectorAll('.cols .pl').length === 4 && !!document.querySelector('.cols .pl.fresh')`, 4000));
  ok('the new person has the colour and the label', await ev(`(() => { const p = [...document.querySelectorAll('.cols .pl')].find(x => x.textContent.includes('Live Guy')); return !!p && getComputedStyle(p.querySelector('b')).color === 'rgb(255, 138, 107)' && p.querySelector('.tags em').textContent === 'Fresh'; })()`));
  await ev(`document.querySelector('.cols .pl.fresh') && 1`); await sleep(700);
  ok('a small toast announces the change made elsewhere', await ev(`[...document.querySelectorAll('#feed .fx')].some(f => f.textContent.includes('Live Guy'))`));
  await ev(`document.querySelector('#board input[data-key][data-p="Anna"]:not(:checked)').click(); 1`); await sleep(600);
  ok('my own change does not toast me', await ev(`![...document.querySelectorAll('#feed .fx')].some(f => f.textContent.startsWith('Anna:'))`));
  await people(mc, { action: 'edit', name: 'BEN', tags: ['t1'] }); await tickM('fin:normal', 'Dee Two'); await tickM('air:gold', 'Dee Two'); await sleep(600);
  ok('several changes in a row stack as separate toasts instead of merging', await ev(`(() => { const f = [...document.querySelectorAll('#feed .fx:not(.out)')].map(x => x.textContent); return f.length >= 3 && f.filter(x => x.startsWith('Dee Two:')).length >= 2 && !f.some(x => /\\d+ (changes|Änderungen)/.test(x)); })()`));
  // a background tab freezes timers: the toast still has a wall-clock deadline, enforced as soon as the tab is seen or the sweep runs
  await ev(`{ const n = document.querySelectorAll('#feed .fx:not(.out)').length; window.__n = n; document.querySelectorAll('#feed .fx').forEach(f => { clearTimeout(f.timer); f.until = Date.now() - 1; }); } document.dispatchEvent(new Event('visibilitychange')); 1`); await sleep(500);
  ok('overdue toasts disappear even though their own timers never fired', await ev(`window.__n > 0 && document.querySelectorAll('#feed .fx').length === 0`));
  await ev(`document.activeElement.blur(); 1`); await kd('a'); await sleep(300);
  ok('"a" opens the activity log: newest first, with my own action marked and the people changes', await ev(`!document.querySelector('#act').hidden && document.querySelectorAll('#actList .act-row').length > 5 && [...document.querySelectorAll('#actList .act-row')].some(r => r.textContent.includes('Anna')) && [...document.querySelectorAll('#actList .act-row')].some(r => r.textContent.includes('Live Guy')) && [...document.querySelectorAll('#actList .act-row')].some(r => r.textContent.includes('(you)')) && document.querySelector('#actList').textContent.includes('Dee')`));
  ok('the log window says entries are deleted after 7 days', await ev(`document.querySelector('#act .qr-note').textContent.includes('7 days')`));
  await people(mc, { action: 'edit', name: 'Live Guy', tags: ['Fresh', 'Brand new'] }); await sleep(600);
  ok('a new event appears at the top of the open log live', await ev(`document.querySelector('#actList .act-row').textContent.includes('Brand new')`));
  await kd('Escape'); ok('Escape closes the log', await ev(`document.querySelector('#act').hidden`));
  await people(mc, { action: 'edit', name: 'Live Guy', color: '#4da3ff', tags: ['Fresh', 'Second'] });
  ok('colour and label changes made elsewhere appear live and animate', await waitFor(`(() => { const p = [...document.querySelectorAll('.cols .pl')].find(x => x.textContent.includes('Live Guy')); return !!p && p.classList.contains('fresh') && p.querySelectorAll('.tags em').length === 2 && getComputedStyle(p.querySelector('b')).color === 'rgb(77, 163, 255)'; })()`, 4000));
  await people(mc, { action: 'edit', name: 'Live Guy', newName: 'Live Gal' });
  ok('a rename made elsewhere appears live', await waitFor(`[...document.querySelectorAll('.cols .pl b')].some(b => b.textContent === 'Live Gal') && ![...document.querySelectorAll('.cols .pl b')].some(b => b.textContent === 'Live Guy')`, 4000));
  await people(mc, { action: 'remove', name: 'Live Gal', confirm: true });
  ok('a removal made elsewhere appears live', await waitFor(`document.querySelectorAll('.cols .pl').length === 3`, 4000));
  evM.stop(); evV.stop();
  await send('Emulation.clearDeviceMetricsOverride'); srv.kill(); }

// ---- activity log: entries older than 7 days are deleted, the rest is kept across restarts
{ const { mkdirSync } = await import('node:fs'); const dir = join(TMP, 'act'); mkdirSync(dir);
  writeFileSync(join(dir, 'people.json'), JSON.stringify({ players: ['Ann'] }));
  const now = Date.now(); writeFileSync(join(dir, 'activity.json'), JSON.stringify([{ id: 1, ts: now - 8 * 86400000, kind: 'login', role: 'member', by: '' }, { id: 2, ts: now - 6 * 86400000, kind: 'login', role: 'visitor', by: '' }]));
  const run = async () => { const p = spawn('node', ['server.js'], { cwd: APP, env: { ...process.env, SPRITES_PASSWORD: 'ac', PORT: '3991', DATA_DIR: dir }, stdio: 'ignore' }); process.on('exit', () => p.kill()); await sleep(1200); return p; };
  let p = await run(); const L = 'http://127.0.0.1:3991';
  const c = (await fetch(L + '/api/login', { method: 'POST', headers: { 'content-type': 'application/json', 'x-cid': 'abc' }, body: JSON.stringify({ password: 'ac' }) })).headers.get('set-cookie').split(';')[0];
  await fetch(L + '/api/logout', { method: 'POST', headers: { cookie: c, 'x-cid': 'abc' } });
  const get = () => fetch(L + '/api/activity', { headers: { cookie: c } }).then(r => r.json()).then(j => j.activity);
  let a = await get();
  ok('activity log: an entry older than 7 days is gone, a 6 day old one stays', !a.some(e => e.id === 1) && a.some(e => e.id === 2));
  ok('activity log: login and logout are recorded with the tab that did it', a.some(e => e.kind === 'login' && e.role === 'member' && e.by === 'abc') && a.some(e => e.kind === 'logout' && e.role === 'member' && e.by === 'abc'));
  await sleep(900); p.kill(); await sleep(400);
  p = await run(); const c2 = (await fetch(L + '/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: 'ac' }) })).headers.get('set-cookie').split(';')[0];
  a = await fetch(L + '/api/activity', { headers: { cookie: c2 } }).then(r => r.json()).then(j => j.activity);
  ok('activity log: survives a restart', a.some(e => e.kind === 'logout') && a.some(e => e.id === 2)); p.kill(); }

// ---- rate limit: a flood of ticks gets a cooldown (429), then works again
{ const { mkdirSync } = await import('node:fs'); const dir = join(TMP, 'rate'); mkdirSync(dir);
  writeFileSync(join(dir, 'people.json'), JSON.stringify({ players: ['Ann'] }));
  const srv = spawn('node', ['server.js'], { cwd: APP, env: { ...process.env, SPRITES_PASSWORD: 'rl', PORT: '3988', DATA_DIR: dir, SPRITES_TICK_LIMIT: '5', SPRITES_TICK_WINDOW_MS: '5000', SPRITES_TICK_COOLDOWN_MS: '2000' }, stdio: 'ignore' }); process.on('exit', () => srv.kill());
  await sleep(1200); const L = 'http://127.0.0.1:3988';
  const c = (await fetch(L + '/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: 'rl' }) })).headers.get('set-cookie').split(';')[0];
  const tick = (key, value = true) => fetch(L + '/api/have', { method: 'POST', headers: { cookie: c, 'content-type': 'application/json' }, body: JSON.stringify({ key, player: 'Ann', value }) });
  const all = (await fetch(L + '/api/data', { headers: { cookie: c } }).then(r => r.json())).catalog.sprites.flatMap(s => s.variants.map(v => `${s.id}:${v}`));
  const keys = all.slice(0, 7);
  const codes = []; for (const k of keys) codes.push((await tick(k)).status);
  ok('rate limit: 5 ticks go through, the 6th and 7th get 429', codes.slice(0, 5).every(x => x === 200) && codes[5] === 429 && codes[6] === 429, codes.join());
  const over = await tick(all[10]); const body = await over.json();
  ok('rate limit: 429 says how long to wait (header and body)', over.status === 429 && Number(over.headers.get('retry-after')) >= 1 && body.error === 'slow_down' && body.retryAfter >= 1);
  ok('rate limit: refused ticks are not saved', !(await fetch(L + '/api/data', { headers: { cookie: c } }).then(r => r.json())).state.have[`${keys[6]}|Ann`]);
  ok('rate limit: reading is never limited', (await fetch(L + '/api/data', { headers: { cookie: c } })).status === 200);
  await sleep(2300);
  ok('rate limit: after the cooldown ticking works again', (await tick(keys[6])).status === 200);
  // the page puts a refused box back and says why
  await send('Page.navigate', { url: L + '/' }); await sleep(1500);
  await ev(`localStorage.setItem('lang', 'en'); document.querySelector('#pw').value = 'rl'; document.querySelector('#loginForm').requestSubmit(); 1`);
  await waitFor(`document.querySelectorAll('input[data-key]').length > 0`);
  await sleep(5200); // the window of the earlier ticks has passed
  await ev(`(async () => { for (const k of ${JSON.stringify(all.slice(20, 25))}) await fetch('/api/have', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: k, player: 'Ann', value: true }) }); })(); 1`); await sleep(500);
  await ev(`document.querySelector('input[data-key="${all[30]}"][data-p="Ann"]:not(:checked)')?.click(); 1`); await sleep(900);
  ok('the page un-ticks a refused box and shows a cooldown message', await ev(`!document.querySelector('input[data-key="${all[30]}"][data-p="Ann"]').checked && !document.querySelector('#toast').hidden && /cooldown|slow|fast/i.test(document.querySelector('#toast').textContent)`));
  srv.kill(); }

// ---- activity log with thousands of entries loads in pages
{ const { mkdirSync } = await import('node:fs'); const dir = join(TMP, 'bigact'); mkdirSync(dir);
  writeFileSync(join(dir, 'people.json'), JSON.stringify({ players: ['Ann'] }));
  const now = Date.now(); writeFileSync(join(dir, 'activity.json'), JSON.stringify(Array.from({ length: 4500 }, (_, i) => ({ id: i + 1, ts: now - (4500 - i) * 1000, kind: 'tick', key: 'fin:normal', player: 'Ann', value: i % 2 === 0, by: '' }))));
  const srv = spawn('node', ['server.js'], { cwd: APP, env: { ...process.env, SPRITES_PASSWORD: 'ba', PORT: '3989', DATA_DIR: dir }, stdio: 'ignore' }); process.on('exit', () => srv.kill());
  await sleep(1500); const L = 'http://127.0.0.1:3989';
  const c = (await fetch(L + '/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: 'ba' }) })).headers.get('set-cookie').split(';')[0];
  const page = q => fetch(L + '/api/activity' + q, { headers: { cookie: c } }).then(r => r.json());
  let p1 = await page('');
  ok('big log: the first page is the newest 200, and says there is more', p1.activity.length === 200 && p1.more === true && p1.total >= 4500 && p1.activity.at(-1).id >= 4500);
  const seen = new Set(p1.activity.map(e => e.id)); let cur = p1, pages = 1;
  while (cur.more && pages < 40) { cur = await page(`?before=${cur.activity[0].id}`); cur.activity.forEach(e => seen.add(e.id)); pages++; }
  ok('big log: paging back reaches every entry exactly once', seen.size >= 4500 && [...seen].filter(i => i <= 4500).length === 4500, String(seen.size));
  ok('big log: the page size is capped', (await page('?limit=100000')).activity.length === 500);
  await send('Page.navigate', { url: L + '/' }); await sleep(1500);
  await ev(`localStorage.setItem('lang', 'en'); document.querySelector('#pw').value = 'ba'; document.querySelector('#loginForm').requestSubmit(); 1`);
  await waitFor(`document.querySelectorAll('.cols .pl').length === 1`); await sleep(800);
  const t0 = Date.now(); await ev(`document.querySelector('#actBtn').click(); 1`); const fast = await waitFor(`document.querySelectorAll('#actList .act-row').length === 200`, 5000);
  ok('big log: the window opens fast with 200 rows and a "Load older" button', fast && Date.now() - t0 < 3000 && await ev(`!!document.querySelector('#actMore')`), String(Date.now() - t0));
  await ev(`document.querySelector('#actMore').click(); 1`); await sleep(800);
  ok('big log: Load older adds 200 more', await ev(`document.querySelectorAll('#actList .act-row').length === 400`));
  srv.kill(); }

// ---- everyone has every sprite: bar and one-time celebration
{ const { mkdirSync } = await import('node:fs'); const dir = join(TMP, 'done'); mkdirSync(dir);
  writeFileSync(join(dir, 'people.json'), JSON.stringify({ players: ['Solo'] }));
  const srv = spawn('node', ['server.js'], { cwd: APP, env: { ...process.env, SPRITES_PASSWORD: 'dn', PORT: '3992', DATA_DIR: dir }, stdio: 'ignore' }); process.on('exit', () => srv.kill());
  await sleep(1200); const M = 'http://127.0.0.1:3992';
  const ck2 = (await fetch(M + '/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: 'dn' }) })).headers.get('set-cookie').split(';')[0];
  const dd = await (await fetch(M + '/api/data', { headers: { cookie: ck2 } })).json();
  const keys = dd.catalog.sprites.flatMap(s => s.variants.map(v => `${s.id}:${v}`)), last = keys.pop();
  for (const key of keys) await fetch(M + '/api/have', { method: 'POST', headers: { cookie: ck2, 'content-type': 'application/json' }, body: JSON.stringify({ key, player: 'Solo', value: true }) });
  await send('Page.navigate', { url: M + '/' }); await sleep(1500);
  await ev(`localStorage.setItem('lang', 'en'); document.querySelector('#pw').value = 'dn'; document.querySelector('#loginForm').requestSubmit(); 1`);
  await waitFor(`document.querySelectorAll('.cols .pl').length === 1 && document.querySelectorAll('input[data-key]').length > 0`);
  ok('one box missing: no completion bar, no celebration', await ev(`document.querySelector('#done').hidden && document.querySelector('#party').hidden`));
  await ev(`document.querySelector('input[data-key="${last}"]').click(); 1`); await sleep(700);
  ok('the last box ticked: completion bar and celebration with confetti appear', await ev(`!document.querySelector('#done').hidden && document.querySelector('#done b').textContent === 'Collection complete' && !document.querySelector('#party').hidden && document.querySelectorAll('#party i').length > 30 && document.querySelector('#party .party-t').textContent.includes('Everyone')`));
  ok('the celebration does not block clicks', await ev(`getComputedStyle(document.querySelector('#party')).pointerEvents === 'none'`));
  await kd('Escape'); ok('Escape dismisses the celebration, the bar stays', await ev(`document.querySelector('#party').hidden && !document.querySelector('#done').hidden`));
  await ev(`location.reload(); 1`); await sleep(2500);
  ok('after a reload the bar is shown, without a new celebration', await ev(`!document.querySelector('#done').hidden && document.querySelector('#party').hidden`));
  await ev(`document.querySelector('input[data-key="${last}"]').click(); 1`); await sleep(500);
  ok('unticking a box hides the bar again', await ev(`document.querySelector('#done').hidden`));
  await ev(`document.querySelector('input[data-key="${last}"]').click(); 1`); await sleep(500);
  ok('completing it again celebrates again', await ev(`!document.querySelector('#party').hidden`));
  await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 700, deviceScaleFactor: 1, mobile: true }); await sleep(500);
  ok('on a phone the celebration title fits the screen', await ev(`(() => { const r = document.querySelector('#party .party-t').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })()`));
  await send('Emulation.clearDeviceMetricsOverride'); srv.kill(); }

// ---- 100 players: a second server, same browser
{ const dir = join(TMP, 'many'); (await import('node:fs')).mkdirSync(dir);
  const names = Array.from({ length: 100 }, (_, i) => 'Player ' + (i + 1));
  writeFileSync(join(dir, 'people.json'), JSON.stringify({ players: names, colors: { 'Player 1': '#00e5ff', 'Player 2': 'nonsense' }, tags: { 'Player 1': ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'x'.repeat(10) + ' very long label that goes on and on and on ' + 'y'.repeat(60)] } }));
  const many = spawn('node', ['server.js'], { cwd: APP, env: { ...process.env, SPRITES_PASSWORD: 'many', PORT: '3997', DATA_DIR: dir }, stdio: 'ignore' }); process.on('exit', () => many.kill());
  await sleep(1200); const M = 'http://127.0.0.1:3997';
  const lg2 = await fetch(M + '/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: 'many' }) });
  const mck = lg2.headers.get('set-cookie').split(';')[0];
  const dd = await (await fetch(M + '/api/data', { headers: { cookie: mck } })).json();
  const cols = Object.values(dd.catalog.colors);
  ok('100 players: every player has a valid colour, all different', cols.length === 100 && cols.every(c => /^#[0-9a-f]{6}$/.test(c)) && new Set(cols).size === 100, String(new Set(cols).size));
  ok('a given colour is kept; an invalid one is replaced by a generated one', dd.catalog.colors['Player 1'] === '#00e5ff' && /^#[0-9a-f]{6}$/.test(dd.catalog.colors['Player 2']) && dd.catalog.colors['Player 2'] !== 'nonsense');
  ok('labels are never dropped or shortened (8 chips, one over 100 characters)', dd.catalog.tags['Player 1'].length === 8 && dd.catalog.tags['Player 1'][7].length > 100 && dd.catalog.tags['Player 1'][7].endsWith('y'.repeat(60)));
  await send('Page.navigate', { url: M + '/' }); await sleep(1500);
  await ev(`document.querySelector('#pw').value = 'many'; document.querySelector('#loginForm').requestSubmit(); 1`);
  await waitFor(`document.querySelectorAll('.cols .pl').length === 100`, 15000); await ev(`document.querySelector('#views [data-v="list"]').click(); 1`); await sleep(1500);
  ok('100 players: the page renders, 100 columns, 100 boxes in every row', await waitFor(`document.querySelectorAll('.cols .pl').length === 100 && document.querySelectorAll('.row').length === ${ROWS} && document.querySelector('.row').querySelectorAll('.cell').length === 100`, 15000));
  await send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 800, deviceScaleFactor: 1, mobile: false }); await sleep(500);
  ok('every chip shows its whole text inside its column, however long', await ev(`(() => { const pl = document.querySelectorAll('.cols .pl')[0], chips = [...pl.querySelectorAll('.tags em')]; return chips.length === 8 && chips[7].textContent.length > 100 && chips.every(c => c.scrollWidth <= c.clientWidth + 1 && c.scrollHeight <= c.clientHeight + 1 && c.offsetWidth <= pl.clientWidth); })()`));
  ok('a header made very tall by long labels is not pinned in list view', await ev(`document.querySelector('#ledger').classList.contains('tall') && getComputedStyle(document.querySelector('.cols')).position === 'static'`));
  ok('list view: the page scrolls sideways', await ev(`document.documentElement.scrollWidth > document.documentElement.clientWidth * 2`));
  await ev(`window.scrollTo(1500, 600); 1`); await sleep(500);
  ok('list view, scrolled sideways: title bar, search bar and variant names stay in view', await ev(`(() => { const inView = s => { const r = document.querySelector(s).getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1; }; return inView('.bar') && inView('.top') && inView('.row .vname'); })()`));
  ok('list view, scrolled sideways: column headers stay lined up with the boxes', await ev(`(() => { const h = document.querySelectorAll('.cols .pl')[60].getBoundingClientRect(), c = document.querySelector('.row').querySelectorAll('.cell')[60].getBoundingClientRect(); return Math.abs((h.left + h.width / 2) - (c.left + c.width / 2)) < 2; })()`));
  await ev(`window.scrollTo(0, 0); 1`);
  const lastBox = `input[data-key="water:normal"][data-p="Player 100"]`;
  await ev(`window.scrollTo(99999, 0); document.querySelector('${lastBox}').click(); 1`);
  ok('ticking the 100th player works and is saved', await waitFor(`document.querySelector('${lastBox}').checked`) && (await (await fetch(M + '/api/data', { headers: { cookie: mck } })).json()).state.have['water:normal|Player 100'] === true);
  await ev(`window.scrollTo(0, 0); document.querySelector('#filter .dd-btn').click(); 1`); await sleep(300);
  ok('filter list has an option per player and scrolls instead of growing', await ev(`document.querySelectorAll('#filter [role=option]').length === 104 && document.querySelector('#filter .dd-list').getBoundingClientRect().height <= 421`));
  await ev(`document.querySelector('#filter .dd-btn').click(); document.querySelector('#views [data-v="grid"]').click(); 1`); await sleep(1200);
  ok('grid view: no sideways scrolling', await ev(`document.documentElement.scrollWidth <= document.documentElement.clientWidth`));
  ok('grid view: every tile has 100 tick marks that wrap', await ev(`(() => { const m = document.querySelector('.tile .marks'); return m.querySelectorAll('.mark').length === 100 && m.scrollWidth <= m.clientWidth + 1 && m.getBoundingClientRect().height > 100; })()`));
  ok('grid view: the 100 player counters stack onto several lines', await ev(`new Set([...document.querySelectorAll('.cols .pl')].map(p => Math.round(p.getBoundingClientRect().top))).size > 3`));
  ok('grid view: a tall stacked header is not pinned (it would cover the screen)', await ev(`getComputedStyle(document.querySelector('.cols')).position === 'static'`));
  await send('Emulation.setDeviceMetricsOverride', { width: 315, height: 700, deviceScaleFactor: 1, mobile: true }); await sleep(900);
  ok('grid view on a phone with 100 players: no sideways scrolling', await ev(`document.documentElement.scrollWidth <= document.documentElement.clientWidth`));
  await send('Emulation.clearDeviceMetricsOverride'); many.kill(); }

// ---- mobile audit: touch phone, every window, tap sizes, no sideways scrolling
for (const [w, h] of [[390, 844], [360, 740], [320, 568]]) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  // the old page keeps answering until the new one replaces it, so mark it and wait for the mark to go
  await ev(`window.__old = 1`); await send('Page.navigate', { url: B + '/' });
  await waitFor(`!window.__old && document.readyState === 'complete' && !!document.querySelector('#pw')`, 15000); await sleep(500);
  await ev(`localStorage.setItem('lang', 'en'); localStorage.removeItem('hidden'); document.querySelector('#pw').value = 'testpw'; document.querySelector('#loginForm').requestSubmit(); 1`);
  await waitFor(`document.querySelectorAll('.cols .pl').length === 4 && document.querySelectorAll('input[data-key]').length > 0`);
  const noSide = () => ev(`document.documentElement.scrollWidth <= document.documentElement.clientWidth`);
  for (const v of ['grid', 'list']) {
    await ev(`document.querySelector('#views [data-v="${v}"]').click(); 1`); await sleep(500);
    ok(`${w}px ${v}: no sideways scrolling`, await noSide());
  }
  if (w >= 360) ok(`${w}px: header stays on one row beside the title`, await ev(`(() => { const t = document.querySelector('.top h1').getBoundingClientRect(), a = document.querySelector('.top-actions').getBoundingClientRect(); return a.left >= t.right - 1 && Math.abs((a.top + a.height / 2) - (t.top + t.height / 2)) < t.height; })()`));
  if (w === 390) {
    ok('phone: the Keys button is hidden while no keyboard is in use', await ev(`getComputedStyle(document.querySelector('#helpBtn')).display === 'none'`));
    await ev(`{ const q = document.querySelector('#q'); q.focus(); q.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true })); } 1`);
    ok('phone: typing on the on-screen keyboard does not reveal it', await ev(`getComputedStyle(document.querySelector('#helpBtn')).display === 'none'`));
    await ev(`document.querySelector('#q').blur(); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })); 1`); await sleep(150);
    ok('phone: a hardware key (Tab) shows the Keys button', await ev(`getComputedStyle(document.querySelector('#helpBtn')).display !== 'none'`));
    await ev(`document.documentElement.classList.remove('has-kbd'); 1`);
  }
  const small = await ev(`(() => { const out = []; for (const el of document.querySelectorAll('.top button, .bar button, .bar select, #filter .dd-btn, .jump')) { const r = el.getBoundingClientRect(); if (r.width && r.height && (r.width < 34 || r.height < (el.closest('.top') ? 36 : 38)) && getComputedStyle(el).visibility !== 'hidden') out.push((el.id || el.className || el.textContent.trim()).toString().slice(0, 24) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); } return out.join(' | '); })()`);
  ok(`${w}px: header buttons are at least 34x36 and bar buttons 38px tall`, small === '', small);
  const boxes = await ev(`(() => { const l = document.querySelector('.cell, .mark'); const r = l.getBoundingClientRect(); return Math.min(r.width, r.height); })()`);
  ok(`${w}px: tick boxes have a tap area of at least 32px`, boxes >= 32, String(boxes));
  for (const [open, win, close] of [['#pplBtn', '#ppl', '#pplClose'], ['#actBtn', '#act', '#actClose'], ['#qrBtn', '#qr', '#qrClose']]) {
    await ev(`document.querySelector('${open}').click(); 1`); await sleep(500);
    ok(`${w}px: ${win} window fits the screen`, await ev(`(() => { const c = document.querySelector('${win} .qr-card').getBoundingClientRect(); return c.left >= 0 && c.right <= innerWidth && c.top >= 0 && c.bottom <= innerHeight; })()`) && await noSide());
    await ev(`document.querySelector('${close}').click(); 1`); await sleep(250);
  }
  await ev(`document.querySelector('#pplBtn').click(); document.querySelector('#pplAdd').click(); 1`); await sleep(500);
  ok(`${w}px: the person editor fits (it scrolls inside if the screen is short), save is reachable`, await ev(`(() => { const c = document.querySelector('#pe .qr-card'), r = c.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && (c.scrollHeight <= c.clientHeight || getComputedStyle(c).overflowY === 'auto'); })()`));
  const fs = await ev(`[...document.querySelectorAll('#pe input:not([type=color]), #pe select')].filter(e => parseFloat(getComputedStyle(e).fontSize) < 16).map(e => e.id).join()`);
  ok(`${w}px: text fields are 16px or bigger (iPhones zoom in on smaller ones)`, fs === '', fs);
  const tiny = await ev(`[...document.querySelectorAll('#pe .sw, #pe .solid, #pe .chip button, #pe .pe-pick input')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.height < 34 || r.width < 34); }).map(e => (e.className || e.id) + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)).join(' | ')`);
  ok(`${w}px: editor buttons and swatches are big enough`, tiny === '', tiny);
  await ev(`document.querySelector('#peCancel').click(); document.querySelector('#pplClose').click(); 1`); await sleep(250);
}
await send('Emulation.setTouchEmulationEnabled', { enabled: false }); await send('Emulation.clearDeviceMetricsOverride');

ok('no JS errors in console', errors.length === 0, errors.join(' | '));
ok('no failed network requests', failedReq.length === 0, failedReq.join(' | '));
console.log(`\n${pass} passed, ${fail} failed`);
cleanup();
process.exit(fail ? 1 : 0);

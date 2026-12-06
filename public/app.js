const $ = s => document.querySelector(s);
const COLORS = ['var(--p0)', 'var(--p1)', 'var(--p2)'];

const I18N = {
  de: {
    appTitle: 'Geister-Tracker', login: 'Anmelden', pw: 'Passwort', logout: 'Abmelden',
    live: 'Live', offline: 'Getrennt',
    list: 'Liste', grid: 'Raster', search: 'Suchen …', all: 'Alle', new: 'Neu', returning: 'Zurückgekehrt',
    fAll: 'Alles', fAny: 'Fehlt irgendwo', fNone: 'Fehlt allen', fDone: 'Komplett', fMiss: 'Fehlt bei',
    saveFail: 'Nicht gespeichert – bitte noch mal versuchen.', wrong: 'Falsches Passwort.', many: 'Zu viele Versuche. Bitte später erneut.', empty: 'Nichts gefunden.',
    from: 'ab', complete: 'Komplett', soundOn: 'Ton: an', soundOff: 'Ton: aus', how: 'Fundort', cost: 'Kosten', rarity: { rare: 'Selten', epic: 'Episch', legendary: 'Legendär', mythic: 'Mythisch' }, foot: 'Sprites heißen im deutschen Spiel „Geister“. Änderungen erscheinen sofort bei allen.',
    v: { normal: 'Normal', infinite: 'Unendlich (Infinite)', outoftime: 'Out of Time', gold: 'Gold', gummi: 'Gummi', galaxy: 'Galaxy', holo: 'Holo', gem: 'Gem', cube: 'Cube', quack: 'Quack (Ente)' },
  },
  en: {
    appTitle: 'Sprite Tracker', login: 'Sign in', pw: 'Password', logout: 'Sign out',
    live: 'Live', offline: 'Disconnected',
    list: 'List', grid: 'Grid', search: 'Search …', all: 'All', new: 'New', returning: 'Returning',
    fAll: 'Everything', fAny: 'Missing somewhere', fNone: 'Missing for all', fDone: 'Complete', fMiss: 'Missing for',
    saveFail: 'Not saved – please try again.', wrong: 'Wrong password.', many: 'Too many attempts. Try again later.', empty: 'Nothing found.',
    from: 'from', complete: 'Complete', soundOn: 'Sound: on', soundOff: 'Sound: off', how: 'Where', cost: 'Cost', rarity: { rare: 'Rare', epic: 'Epic', legendary: 'Legendary', mythic: 'Mythic' }, foot: 'In the German game, Sprites are called “Geister”. Changes show up for everyone instantly.',
    v: { normal: 'Normal', infinite: 'Infinite', outoftime: 'Out of Time', gold: 'Gold', gummi: 'Gummi', galaxy: 'Galaxy', holo: 'Holo', gem: 'Gem', cube: 'Cube', quack: 'Quack (Duck)' },
  },
};

let lang = localStorage.getItem('lang') || (navigator.language.startsWith('de') ? 'de' : 'en');
let tab = 'all', filter = 'all', query = '', online = false;
let view = localStorage.getItem('view') === 'grid' ? 'grid' : 'list';
let anim = true, popKey = null, cheer = null, ddOpen = false; // anim: fade the list in once; popKey: the box that just changed
let D = null; // { catalog, icons, state }
let es = null;
const t = k => I18N[lang][k];

// ---------- sound: tiny synthesized blips (no audio files), quiet and short ----------
let ac, bus, muted = localStorage.getItem('mute') === '1';
function setup() { // one shared output: a limiter so stacked or quick sounds never jump in volume
  ac = new AudioContext();
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -26; comp.knee.value = 12; comp.ratio.value = 14; comp.attack.value = .002; comp.release.value = .12;
  const master = ac.createGain(); master.gain.value = .9;
  comp.connect(master).connect(ac.destination); bus = comp;
}
// vol is the loudness we want to hear: low notes need more gain than high ones to sound equally loud
function note(freq, at, dur, { type = 'triangle', vol = .06, to = 0, bell = false } = {}) {
  const t0 = ac.currentTime + at, level = vol * Math.min(1.7, Math.max(.45, Math.sqrt(520 / freq)));
  const g = ac.createGain();
  g.gain.setValueAtTime(.0001, t0); g.gain.linearRampToValueAtTime(level, t0 + .006); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
  g.connect(bus);
  for (const [mul, share] of bell ? [[1, 1], [2, .3]] : [[1, 1]]) {
    const o = ac.createOscillator(), og = ac.createGain();
    o.type = bell ? 'sine' : type; o.frequency.setValueAtTime(freq * mul, t0);
    if (to) o.frequency.exponentialRampToValueAtTime(to * mul, t0 + dur);
    og.gain.value = share; o.connect(og).connect(g); o.start(t0); o.stop(t0 + dur + .03);
  }
}
const SOUNDS = {
  tick: () => { note(784, 0, .16, { bell: true, vol: .07 }); note(1175, .07, .22, { bell: true, vol: .07 }); },
  untick: () => note(330, 0, .1, { type: 'sine', vol: .06, to: 220 }),
  complete: () => { [523, 659, 784, 1047].forEach((f, i) => note(f, i * .09, .22, { bell: true, vol: .08 })); note(1568, .38, .4, { bell: true, vol: .06 }); },
  tab: () => note(560, 0, .06, { vol: .05 }),
  open: () => note(400, 0, .09, { type: 'sine', vol: .05, to: 720 }),
  pick: () => note(880, 0, .07, { vol: .05 }),
  error: () => note(180, 0, .18, { type: 'sawtooth', vol: .05, to: 125 }),
};
function sfx(name) {
  if (muted) return;
  try { if (!ac) setup(); if (ac.state === 'suspended') ac.resume(); SOUNDS[name](); } catch {}
}

// ---------- api ----------
async function post(path, body) {
  const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (r.status === 401) showLogin();
  return r;
}

// ---------- login ----------
function showLogin() { es?.close(); $('#app').hidden = true; $('#login').hidden = false; $('#pw').focus(); }
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const r = await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: $('#pw').value }) });
  if (r.ok) { $('#pw').value = ''; $('#loginErr').hidden = true; start(); return; }
  $('#loginErr').textContent = r.status === 429 ? t('many') : t('wrong');
  $('#loginErr').hidden = false;
});
$('#logout').addEventListener('click', async () => { await fetch('/api/logout', { method: 'POST' }); showLogin(); });

// ---------- live updates ----------
function connect() {
  es?.close();
  es = new EventSource('/api/events');
  es.onopen = () => { online = true; renderLive(); resync(); };
  es.onerror = () => { online = false; renderLive(); };
  es.onmessage = m => {
    const e = JSON.parse(m.data);
    if (e.type === 'have') { const k = `${e.key}|${e.player}`; if (has(e.key, e.player) === e.value) return; /* echo of our own change */ if (e.value) D.state.have[k] = true; else delete D.state.have[k]; popKey = k; render(); }
  };
}
async function resync() { // pick up anything missed while disconnected
  try { const r = await fetch('/api/data'); if (r.ok) { D.state = (await r.json()).state; render(); } } catch {}
}
let toastTimer;
function toast(msg) { const el = $('#toast'); el.textContent = msg; el.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 4000); }
function renderLive() { const el = $('#live'); el.classList.toggle('on', online); el.textContent = online ? t('live') : t('offline'); }

async function start() {
  const r = await fetch('/api/data');
  if (r.status === 401) return showLogin();
  D = await r.json();
  $('#login').hidden = true; $('#app').hidden = false;
  connect(); render();
}

// ---------- search ----------
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const words = s => norm(s).split(/[^a-z0-9#]+/).filter(Boolean);
function near(a, b) { // true if the edit distance is at most 1
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  const x = a.slice(i), y = b.slice(i);
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1);
}
const tokenHit = (tok, text, ws) => text.includes(tok) || (tok.length >= 4 && !/[0-9#]/.test(tok) && ws.some(w => w.length >= 4 && near(tok, w)));
function spriteHaystack(s) {
  const text = norm([s.name, s.nameDe, 'sprite sprites geist geister', s.ability.en, s.ability.de, s.how?.en, s.how?.de, s.rarity, s.rarity && I18N.de.rarity[s.rarity], s.returning ? 'returning zurueckgekehrt' : 'new neu', s.number ? `#${String(s.number).padStart(3, "0")} #${s.number} ${s.number}` : ''].filter(Boolean).join(' '));
  return { text, ws: words(text) };
}
function variantHaystack(v) {
  const text = norm(`${v} ${I18N.en.v[v] || ''} ${I18N.de.v[v] || ''}`);
  return { text, ws: words(text) };
}
// the variants of s that match the query (all of them when the words only describe the sprite); [] = no match
function matchVariants(s, q) {
  const toks = words(q); if (!toks.length) return s.variants;
  const sh = spriteHaystack(s);
  const rest = toks.filter(t => !tokenHit(t, sh.text, sh.ws));
  if (!rest.length) return s.variants;
  return s.variants.filter(v => { const vh = variantHaystack(v); return rest.every(t => tokenHit(t, vh.text, vh.ws)); });
}

// ---------- render ----------
const has = (key, p) => !!D.state.have[`${key}|${p}`];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const isComplete = s => s.variants.every(v => D.catalog.players.every(p => has(`${s.id}:${v}`, p)));
const inTab = s => tab === 'all' || (tab === 'returning') === !!s.returning;

const metaOf = s => {
  const date = s.release ? new Date(s.release).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', { day: '2-digit', month: '2-digit' }) : '';
  return [s.number ? `<b class="no">#${String(s.number).padStart(3, '0')}</b>` : '', s.rarity ? `<b class="rar">${t('rarity')[s.rarity]}</b>` : '', s.cost ? `${t('cost')} ${s.cost}` : '', s.returning ? t('returning') : '', date ? `${t('from')} ${date}` : ''].filter(Boolean).join(' · ');
};
const howOf = s => s.how ? `<p class="how"><b>${t('how')}:</b> ${esc(s.how[lang])}</p>` : '';

function pic(sp, v) {
  const src = D.icons[`${sp.id}:${v}`];
  const label = `${lang === 'de' ? sp.nameDe : sp.name} – ${t('v')[v] || v}`;
  return `<div class="pic" title="${esc(label)}">${src ? `<img src="${src}" alt="${esc(label)}" loading="lazy">` : `<div class="ph" role="img" aria-label="${esc(label)}">${esc(sp.name[0])}</div>`}</div>`;
}

function renderMute() { const b = $('#mute'); b.textContent = t(muted ? 'soundOff' : 'soundOn'); b.setAttribute('aria-pressed', String(!muted)); }
function applyStaticText() {
  renderMute();
  document.documentElement.lang = lang;
  document.title = t('appTitle');
  document.querySelectorAll('[data-i]').forEach(el => { el.textContent = t(el.dataset.i); });
  $('#q').placeholder = t('search');
  document.querySelectorAll('[data-lang]').forEach(b => { b.classList.toggle('on', b.dataset.lang === lang); b.setAttribute('aria-pressed', b.dataset.lang === lang); });
}

function render() {
  applyStaticText();
  if (!D) return;
  renderLive();
  const { players, sprites } = D.catalog;

  $('#ledger').classList.toggle('grid', view === 'grid');
  $('#views').innerHTML = ['list', 'grid'].map(k => `<button data-v="${k}" aria-pressed="${k === view}" class="${k === view ? 'on' : ''}">${t(k)}</button>`).join('');

  const count = k => sprites.filter(s => k === 'all' || (k === 'returning') === !!s.returning).length;
  $('#groups').innerHTML = ['all', 'new', 'returning'].map(k =>
    `<button role="tab" aria-selected="${k === tab}" data-g="${k}" class="${k === tab ? 'on' : ''}">${t(k)}<small>${count(k)}</small></button>`).join('');

  const opts = [['all', t('fAll')], ['any', t('fAny')], ['none', t('fNone')], ['done', t('fDone')], ...players.map(p => [`m:${p}`, `${t('fMiss')} ${p}`])];
  $('#filter').innerHTML = `<button type="button" class="dd-btn" aria-haspopup="listbox" aria-expanded="${ddOpen}">${esc(opts.find(o => o[0] === filter)?.[1] || '')}</button>` +
    `<div class="dd-list" role="listbox" ${ddOpen ? '' : 'hidden'}>${opts.map(([v, l]) => `<button type="button" role="option" data-v="${esc(v)}" aria-selected="${v === filter}" class="${v === filter ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>`;

  // progress follows the active tab only
  const scope = sprites.filter(inTab);
  const total = scope.reduce((n, s) => n + s.variants.length, 0);
  $('#cols').innerHTML = '<div></div>' + players.map((p, i) => {
    const n = scope.reduce((a, s) => a + s.variants.filter(v => has(`${s.id}:${v}`, p)).length, 0);
    return `<div class="pl" style="--c:${COLORS[i]}"><b>${esc(p)}</b><span>${n} / ${total}</span><i style="--w:${total ? (100 * n / total).toFixed(1) : 0}%"></i></div>`;
  }).join('');

  const q = query.trim();
  const list = scope.map(s => ({ ...s, variants: matchVariants(s, q), complete: isComplete(s) })).filter(s => {
    if (!s.variants.length) return false;
    const rows = s.variants.map(v => players.map(p => has(`${s.id}:${v}`, p)));
    const gaps = rows.some(r => !r.every(Boolean));
    if (filter === 'any') return gaps;
    if (filter === 'done') return !gaps;
    if (filter === 'none') return rows.some(r => r.every(x => !x));
    if (filter.startsWith('m:')) return rows.some(r => !r[players.indexOf(filter.slice(2))]);
    return true;
  });
  $('#board').classList.toggle('enter', anim); anim = false;
  $('#board').innerHTML = list.length ? list.map(view === 'grid' ? gridSprite : sprite).join('') : `<p class="empty">${t('empty')}</p>`;
  if (cheer) { document.querySelector(`.sprite[data-id="${cheer}"]`)?.classList.add('cheer'); cheer = null; }
  if (popKey) { const [k, pl] = popKey.split('|'); document.querySelector(`input[data-key="${k}"][data-p="${pl}"]`)?.classList.add('pop'); popKey = null; }
}

function sprite(s) {
  const { players } = D.catalog;
  const name = lang === 'de' ? s.nameDe : s.name, alt = lang === 'de' ? s.name : s.nameDe;
  const meta = metaOf(s);
  return `<section class="sprite ${s.rarity || ''} ${s.complete ? 'complete' : ''}" data-id="${s.id}">
    <div class="head">${pic(s, s.variants[0])}
      <div><h2>${esc(name)}${alt !== name ? `<span>${esc(alt)}</span>` : ''}${s.complete ? `<em class="badge">${t('complete')}</em>` : ''}</h2>
        <p class="meta">${meta}</p>
        <p class="ability">${esc(s.ability[lang])}</p>${howOf(s)}</div>
    </div>
    ${s.variants.map(v => {
      const key = `${s.id}:${v}`, all = players.every(p => has(key, p)), vl = t('v')[v] || v;
      return `<div class="row ${all ? 'all' : ''}"><div class="vname">${pic(s, v)}<span>${esc(vl)}</span></div>${players.map(p =>
        `<label class="cell"><input type="checkbox" data-key="${key}" data-p="${esc(p)}" ${has(key, p) ? 'checked' : ''} aria-label="${esc(`${p}: ${name} – ${vl}`)}"></label>`).join('')}</div>`;
    }).join('')}
  </section>`;
}

function gridSprite(s) {
  const { players } = D.catalog;
  const name = lang === 'de' ? s.nameDe : s.name, alt = lang === 'de' ? s.name : s.nameDe;
  const meta = metaOf(s);
  return `<section class="sprite g ${s.rarity || ''} ${s.complete ? 'complete' : ''}" data-id="${s.id}">
    <h2>${esc(name)}${alt !== name ? `<span>${esc(alt)}</span>` : ''}${s.complete ? `<em class="badge">${t('complete')}</em>` : ''}</h2>
    <p class="meta">${meta}</p>
    <p class="ability">${esc(s.ability[lang])}</p>${howOf(s)}
    <div class="tiles">${s.variants.map(v => {
      const key = `${s.id}:${v}`, all = players.every(p => has(key, p)), vl = t('v')[v] || v;
      return `<div class="tile ${all ? 'all' : ''}">${pic(s, v)}<div class="tl" title="${esc(vl)}">${esc(vl)}</div><div class="marks">${players.map((p, i) =>
        `<label class="mark" style="--c:${COLORS[i]}"><input type="checkbox" data-key="${key}" data-p="${esc(p)}" ${has(key, p) ? 'checked' : ''} aria-label="${esc(`${p}: ${name} – ${vl}`)}"><span aria-hidden="true">${esc(p[0].toUpperCase())}</span></label>`).join('')}</div></div>`;
    }).join('')}</div>
  </section>`;
}

// ---------- events ----------
$('#board').addEventListener('change', e => {
  const c = e.target.closest('input[data-key]'); if (!c) return;
  const key = c.dataset.key, player = c.dataset.p, value = c.checked, k = `${key}|${player}`;
  const sp = D.catalog.sprites.find(x => x.id === key.split(':')[0]), was = isComplete(sp);
  if (value) D.state.have[k] = true; else delete D.state.have[k]; // optimistic
  const done = !was && isComplete(sp); if (done) cheer = sp.id;
  sfx(done ? 'complete' : value ? 'tick' : 'untick');
  popKey = k; render();
  const undo = () => { if (value) delete D.state.have[k]; else D.state.have[k] = true; render(); toast(t('saveFail')); sfx('error'); };
  post('/api/have', { key, player, value }).then(r => { if (!r.ok && r.status !== 401) undo(); }, undo);
});
$('#groups').addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (b) { tab = b.dataset.g; anim = true; sfx('tab'); render(); } });
$('#views').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) { view = b.dataset.v; localStorage.setItem('view', view); anim = true; sfx('tab'); render(); } });
$('#filter').addEventListener('click', e => {
  const o = e.target.closest('[data-v]');
  if (o) { filter = o.dataset.v; ddOpen = false; anim = true; sfx('pick'); render(); return; }
  if (e.target.closest('.dd-btn')) { ddOpen = !ddOpen; if (ddOpen) sfx('open'); render(); }
});
document.addEventListener('click', e => { if (ddOpen && !e.composedPath().includes($('#filter'))) { ddOpen = false; render(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ddOpen) { ddOpen = false; render(); $('#filter .dd-btn').focus(); } });
$('#q').addEventListener('input', e => { query = e.target.value; render(); });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-lang]'); if (!b) return;
  lang = b.dataset.lang; localStorage.setItem('lang', lang); render();
});

$('#mute').addEventListener('click', () => { muted = !muted; localStorage.setItem('mute', muted ? '1' : '0'); renderMute(); sfx('pick'); });
applyStaticText();
new ResizeObserver(() => document.documentElement.style.setProperty('--barh', `${$('.bar').offsetHeight}px`)).observe($('.bar'));
start();

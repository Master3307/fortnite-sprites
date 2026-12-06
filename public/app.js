const $ = s => document.querySelector(s);
const COLORS = ['var(--p0)', 'var(--p1)', 'var(--p2)'];

const I18N = {
  de: {
    appTitle: 'Sprite-Tracker', login: 'Anmelden', pw: 'Passwort', live: 'Live', logout: 'Abmelden',
    search: 'Suche (Name DE/EN, Fähigkeit)…', all: 'Alle', infinite: 'Infinite', returning: 'Rückkehrer', treasure: 'Treasure Hunters',
    fAll: 'Alle anzeigen', fAny: 'Fehlt mindestens einem', fNone: 'Fehlt allen', fDone: 'Alle haben es',
    fMiss: 'Fehlt bei', wrong: 'Falsches Passwort.', many: 'Zu viele Versuche. Bitte später erneut.', empty: 'Nichts gefunden.',
    num: '#', released: 'Ab',
    foot: 'Sprites heißen auf Deutsch „Geister“. Änderungen sind sofort für alle sichtbar. Das # ist ein freies Feld (Nummern wiederholen sich je Familie).',
    v: { normal: 'Normal', infinite: 'Unendlich (Infinite)', outoftime: 'Out of Time', gold: 'Gold', gummi: 'Gummi', galaxy: 'Galaxy', holo: 'Holo', gem: 'Gem', cube: 'Cube', quack: 'Quack', cursed: 'Cursed', fortune: 'Fortune' },
  },
  en: {
    appTitle: 'Sprite Tracker', login: 'Sign in', pw: 'Password', live: 'Live', logout: 'Sign out',
    search: 'Search (name DE/EN, ability)…', all: 'All', infinite: 'Infinite', returning: 'Returning', treasure: 'Treasure Hunters',
    fAll: 'Show all', fAny: 'Missing for at least one', fNone: 'Missing for everyone', fDone: 'Everyone has it',
    fMiss: 'Missing for', wrong: 'Wrong password.', many: 'Too many attempts. Try again later.', empty: 'Nothing found.',
    num: '#', released: 'From',
    foot: 'In German, Sprites are called “Geister”. Changes show up for everyone instantly. The # is a free field (numbers repeat per family).',
    v: { normal: 'Normal', infinite: 'Infinite', outoftime: 'Out of Time', gold: 'Gold', gummi: 'Gummi', galaxy: 'Galaxy', holo: 'Holo', gem: 'Gem', cube: 'Cube', quack: 'Quack', cursed: 'Cursed', fortune: 'Fortune' },
  },
};

let lang = localStorage.getItem('lang') || (navigator.language.startsWith('de') ? 'de' : 'en');
let group = 'all', filter = 'all', query = '';
let D = null; // { catalog, icons, state }
const t = k => I18N[lang][k];

// ---------- API ----------
async function api(path, body) {
  const r = await fetch(path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : undefined);
  if (r.status === 401 && path !== '/api/login') { showLogin(); throw new Error('401'); }
  return r;
}

// ---------- login ----------
function showLogin() { $('#app').hidden = true; $('#login').hidden = false; es?.close(); $('#pw').focus(); }
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const r = await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: $('#pw').value }) });
  if (r.ok) { $('#pw').value = ''; $('#loginErr').hidden = true; start(); return; }
  $('#loginErr').textContent = r.status === 429 ? t('many') : t('wrong');
  $('#loginErr').hidden = false;
});
$('#logout').addEventListener('click', async () => { await fetch('/api/logout', { method: 'POST' }); showLogin(); });

// ---------- live ----------
let es = null;
function connect() {
  es?.close();
  es = new EventSource('/api/events');
  es.onopen = () => $('#live').classList.add('on');
  es.onerror = () => { $('#live').classList.remove('on'); };
  es.onmessage = m => {
    const e = JSON.parse(m.data);
    if (e.type === 'have') { const k = `${e.key}|${e.player}`; if (e.value) D.state.have[k] = true; else delete D.state.have[k]; }
    if (e.type === 'num') { if (e.value) D.state.nums[e.sprite] = e.value; else delete D.state.nums[e.sprite]; }
    render(document.activeElement?.classList.contains('num'));
  };
}

async function start() {
  const r = await fetch('/api/data');
  if (r.status === 401) return showLogin();
  D = await r.json();
  $('#login').hidden = true; $('#app').hidden = false;
  connect(); render();
}

// ---------- render ----------
const has = (key, p) => !!D.state.have[`${key}|${p}`];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function img(sp, v, cls) {
  const src = D.icons[`${sp.id}:${v}`];
  const label = `${lang === 'de' ? sp.nameDe : sp.name} – ${I18N[lang].v[v] || v}`;
  const inner = src ? `<img src="${src}" alt="${esc(label)}" loading="lazy">` : `<div class="ph" role="img" aria-label="${esc(label)}">${esc(sp.name[0])}</div>`;
  return `<div class="${cls}" title="${esc(label)}">${inner}</div>`;
}

function render(keepFocus) {
  if (!D) return;
  const { players, sprites } = D.catalog;
  document.documentElement.lang = lang;
  document.title = t('appTitle');
  document.querySelectorAll('[data-i]').forEach(el => { el.textContent = t(el.dataset.i); });
  $('#pw').placeholder = t('pw'); $('#q').placeholder = t('search');
  document.querySelectorAll('[data-lang]').forEach(b => b.classList.toggle('on', b.dataset.lang === lang));

  const total = sprites.reduce((n, s) => n + s.variants.length, 0);
  $('#players').innerHTML = players.map((p, i) => {
    const n = sprites.reduce((a, s) => a + s.variants.filter(v => has(`${s.id}:${v}`, p)).length, 0);
    return `<div class="player" style="--c:${COLORS[i % 3]}"><span class="n">${n}/${total}</span><b>${esc(p)}</b><div class="meter"><i style="width:${(100 * n / total).toFixed(1)}%"></i></div></div>`;
  }).join('');

  $('#groups').innerHTML = ['all', 'infinite', 'treasure'].map(g => `<button data-g="${g}" class="${g === group ? 'on' : ''}">${t(g)} <small>${g === 'all' ? sprites.length : sprites.filter(x => x.group === g).length}</small></button>`).join('');

  const fsel = $('#filter');
  fsel.innerHTML = `<option value="all">${t('fAll')}</option><option value="any">${t('fAny')}</option><option value="none">${t('fNone')}</option><option value="done">${t('fDone')}</option>` +
    players.map(p => `<option value="m:${esc(p)}">${t('fMiss')} ${esc(p)}</option>`).join('');
  fsel.value = filter;

  const q = query.trim().toLowerCase();
  const cards = sprites.filter(s => {
    if (group !== 'all' && s.group !== group) return false;
    if (q && !`${s.name} ${s.nameDe} ${s.ability.en} ${s.ability.de}`.toLowerCase().includes(q)) return false;
    const rows = s.variants.map(v => players.map(p => has(`${s.id}:${v}`, p)));
    const any = rows.some(r => !r.every(Boolean));
    if (filter === 'any') return any;
    if (filter === 'done') return !any;
    if (filter === 'none') return rows.some(r => r.every(x => !x));
    if (filter.startsWith('m:')) { const i = players.indexOf(filter.slice(2)); return rows.some(r => !r[i]); }
    return true;
  });

  if (keepFocus) { updateInPlace(); return; }
  $('#grid').innerHTML = cards.length ? cards.map(card).join('') : `<p class="empty">${t('empty')}</p>`;
}

function card(s) {
  const { players } = D.catalog;
  const name = lang === 'de' ? s.nameDe : s.name, alt = lang === 'de' ? s.name : s.nameDe;
  const done = s.variants.every(v => players.every(p => has(`${s.id}:${v}`, p)));
  const date = s.release ? new Date(s.release).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', { day: '2-digit', month: '2-digit' }) : '';
  return `<article class="card ${done ? 'done' : ''}" data-s="${s.id}" style="--h:${s.hue};--a:${s.accent}">
    <div class="head">${img(s, s.variants[0], 'big')}
      <div class="meta">
        <h2>${esc(name)}</h2>
        <div class="tags"><span class="tag g-${s.group}">${t(s.group)}</span>${s.returning ? `<span class="tag g-returning">${t('returning')}</span>` : ''}${date ? `<span class="tag">${t('released')} ${date}</span>` : ''}</div>
        ${alt !== name ? `<div class="alt">${esc(alt)}</div>` : ''}
        <input class="num" data-num="${s.id}" maxlength="12" placeholder="${t('num')}" value="${esc(D.state.nums[s.id] || '')}">
      </div>
    </div>
    <div class="ability">${esc(s.ability[lang])}</div>
    <div class="vars">${s.variants.map(v => variantRow(s, v, players)).join('')}</div>
  </article>`;
}

function variantRow(s, v, players) {
  const key = `${s.id}:${v}`;
  const all = players.every(p => has(key, p));
  return `<div class="var ${all ? 'all' : ''}">${img(s, v, 'mini')}
    <span class="vl ${v}">${esc(I18N[lang].v[v] || v)}</span>
    <div class="chips">${players.map((p, i) =>
      `<button class="chip ${has(key, p) ? 'on' : ''}" style="--c:${COLORS[i % 3]}" data-key="${key}" data-p="${esc(p)}" title="${esc(p)}" aria-pressed="${has(key, p)}">${esc(p[0].toUpperCase())}</button>`).join('')}</div>
  </div>`;
}

// keep an input focused while remote updates arrive: only refresh chips + meters
function updateInPlace() {
  document.querySelectorAll('.chip').forEach(c => { const on = has(c.dataset.key, c.dataset.p); c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); });
  document.querySelectorAll('.num').forEach(i => { if (i !== document.activeElement) i.value = D.state.nums[i.dataset.num] || ''; });
}

// ---------- events ----------
$('#grid').addEventListener('click', async e => {
  const c = e.target.closest('.chip'); if (!c) return;
  const key = c.dataset.key, player = c.dataset.p, value = !has(key, player);
  const k = `${key}|${player}`;
  if (value) D.state.have[k] = true; else delete D.state.have[k];   // optimistic
  render();
  try { await api('/api/have', { key, player, value }); } catch { /* login screen shown on 401 */ }
});
let numTimer;
$('#grid').addEventListener('input', e => {
  const i = e.target.closest('.num'); if (!i) return;
  clearTimeout(numTimer);
  numTimer = setTimeout(() => { D.state.nums[i.dataset.num] = i.value; api('/api/num', { sprite: i.dataset.num, value: i.value }).catch(() => {}); }, 400);
});
$('#groups').addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (b) { group = b.dataset.g; render(); } });
$('#filter').addEventListener('change', e => { filter = e.target.value; render(); });
$('#q').addEventListener('input', e => { query = e.target.value; render(); });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-lang]'); if (!b) return;
  lang = b.dataset.lang; localStorage.setItem('lang', lang);
  D ? render() : applyStaticText();
});
function applyStaticText() {
  document.querySelectorAll('[data-i]').forEach(el => { el.textContent = t(el.dataset.i); });
  $('#pw').placeholder = t('pw');
  document.querySelectorAll('[data-lang]').forEach(b => b.classList.toggle('on', b.dataset.lang === lang));
}

applyStaticText();
start();

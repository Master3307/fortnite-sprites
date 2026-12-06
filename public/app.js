const $ = s => document.querySelector(s);
const COLORS = ['var(--p0)', 'var(--p1)', 'var(--p2)'];

const I18N = {
  de: {
    appTitle: 'Geister-Tracker', login: 'Anmelden', pw: 'Passwort', logout: 'Abmelden',
    live: 'Live', offline: 'Getrennt',
    list: 'Liste', grid: 'Raster', search: 'Suchen …', all: 'Alle', new: 'Neu', returning: 'Zurückgekehrt',
    fAll: 'Alles anzeigen', fAny: 'Fehlt mindestens einem', fNone: 'Fehlt allen', fDone: 'Alle haben es', fMiss: 'Fehlt bei',
    saveFail: 'Nicht gespeichert – bitte noch mal versuchen.', wrong: 'Falsches Passwort.', many: 'Zu viele Versuche. Bitte später erneut.', empty: 'Nichts gefunden.',
    from: 'ab', how: 'Fundort', cost: 'Kosten', rarity: { rare: 'Selten', epic: 'Episch', legendary: 'Legendär', mythic: 'Mythisch' }, foot: 'Sprites heißen im deutschen Spiel „Geister“. Änderungen erscheinen sofort bei allen.',
    v: { normal: 'Normal', infinite: 'Unendlich (Infinite)', outoftime: 'Out of Time', gold: 'Gold', gummi: 'Gummi', galaxy: 'Galaxy', holo: 'Holo', gem: 'Gem', cube: 'Cube', quack: 'Quack (Ente)' },
  },
  en: {
    appTitle: 'Sprite Tracker', login: 'Sign in', pw: 'Password', logout: 'Sign out',
    live: 'Live', offline: 'Disconnected',
    list: 'List', grid: 'Grid', search: 'Search …', all: 'All', new: 'New', returning: 'Returning',
    fAll: 'Show everything', fAny: 'Missing for at least one', fNone: 'Missing for everyone', fDone: 'Everyone has it', fMiss: 'Missing for',
    saveFail: 'Not saved – please try again.', wrong: 'Wrong password.', many: 'Too many attempts. Try again later.', empty: 'Nothing found.',
    from: 'from', how: 'Where', cost: 'Cost', rarity: { rare: 'Rare', epic: 'Epic', legendary: 'Legendary', mythic: 'Mythic' }, foot: 'In the German game, Sprites are called “Geister”. Changes show up for everyone instantly.',
    v: { normal: 'Normal', infinite: 'Infinite', outoftime: 'Out of Time', gold: 'Gold', gummi: 'Gummi', galaxy: 'Galaxy', holo: 'Holo', gem: 'Gem', cube: 'Cube', quack: 'Quack (Duck)' },
  },
};

let lang = localStorage.getItem('lang') || (navigator.language.startsWith('de') ? 'de' : 'en');
let tab = 'all', filter = 'all', query = '', online = false;
let view = localStorage.getItem('view') === 'grid' ? 'grid' : 'list';
let anim = true, popKey = null; // anim: fade the list in once; popKey: the box that just changed
let D = null; // { catalog, icons, state }
let es = null;
const t = k => I18N[lang][k];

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
    if (e.type === 'have') { const k = `${e.key}|${e.player}`; if (e.value) D.state.have[k] = true; else delete D.state.have[k]; popKey = k; render(); }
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
const inTab = s => tab === 'all' || (tab === 'returning') === !!s.returning;

const metaOf = s => {
  const date = s.release ? new Date(s.release).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', { day: '2-digit', month: '2-digit' }) : '';
  return [s.number ? `#${String(s.number).padStart(3, '0')}` : '', s.rarity ? t('rarity')[s.rarity] : '', s.cost ? `${t('cost')} ${s.cost}` : '', s.returning ? t('returning') : '', date ? `${t('from')} ${date}` : ''].filter(Boolean).join(' · ');
};
const howOf = s => s.how ? `<p class="how"><b>${t('how')}:</b> ${esc(s.how[lang])}</p>` : '';

function pic(sp, v) {
  const src = D.icons[`${sp.id}:${v}`];
  const label = `${lang === 'de' ? sp.nameDe : sp.name} – ${t('v')[v] || v}`;
  return `<div class="pic" title="${esc(label)}">${src ? `<img src="${src}" alt="${esc(label)}" loading="lazy">` : `<div class="ph" role="img" aria-label="${esc(label)}">${esc(sp.name[0])}</div>`}</div>`;
}

function applyStaticText() {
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

  const f = $('#filter');
  f.innerHTML = `<option value="all">${t('fAll')}</option><option value="any">${t('fAny')}</option><option value="none">${t('fNone')}</option><option value="done">${t('fDone')}</option>` +
    players.map(p => `<option value="m:${esc(p)}">${t('fMiss')} ${esc(p)}</option>`).join('');
  f.value = filter;

  // progress follows the active tab only
  const scope = sprites.filter(inTab);
  const total = scope.reduce((n, s) => n + s.variants.length, 0);
  $('#cols').innerHTML = '<div></div>' + players.map((p, i) => {
    const n = scope.reduce((a, s) => a + s.variants.filter(v => has(`${s.id}:${v}`, p)).length, 0);
    return `<div class="pl" style="--c:${COLORS[i]}"><b>${esc(p)}</b><span>${n} / ${total}</span><i style="--w:${total ? (100 * n / total).toFixed(1) : 0}%"></i></div>`;
  }).join('');

  const q = query.trim();
  const list = scope.map(s => ({ ...s, variants: matchVariants(s, q) })).filter(s => {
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
  if (popKey) { const [k, pl] = popKey.split('|'); document.querySelector(`input[data-key="${k}"][data-p="${pl}"]`)?.classList.add('pop'); popKey = null; }
}

function sprite(s) {
  const { players } = D.catalog;
  const name = lang === 'de' ? s.nameDe : s.name, alt = lang === 'de' ? s.name : s.nameDe;
  const meta = metaOf(s);
  return `<section class="sprite ${s.rarity || ''}">
    <div class="head">${pic(s, s.variants[0])}
      <div><h2>${esc(name)}${alt !== name ? `<span>${esc(alt)}</span>` : ''}</h2>
        <p class="meta">${esc(meta)}</p>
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
  return `<section class="sprite g ${s.rarity || ''}">
    <h2>${esc(name)}${alt !== name ? `<span>${esc(alt)}</span>` : ''}</h2>
    <p class="meta">${esc(meta)}</p>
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
  if (value) D.state.have[k] = true; else delete D.state.have[k]; // optimistic
  popKey = k; render();
  const undo = () => { if (value) delete D.state.have[k]; else D.state.have[k] = true; render(); toast(t('saveFail')); };
  post('/api/have', { key, player, value }).then(r => { if (!r.ok && r.status !== 401) undo(); }, undo);
});
$('#groups').addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (b) { tab = b.dataset.g; anim = true; render(); } });
$('#views').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) { view = b.dataset.v; localStorage.setItem('view', view); anim = true; render(); } });
$('#filter').addEventListener('change', e => { filter = e.target.value; anim = true; render(); });
$('#q').addEventListener('input', e => { query = e.target.value; render(); });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-lang]'); if (!b) return;
  lang = b.dataset.lang; localStorage.setItem('lang', lang); render();
});

applyStaticText();
new ResizeObserver(() => document.documentElement.style.setProperty('--barh', `${$('.bar').offsetHeight}px`)).observe($('.bar'));
start();

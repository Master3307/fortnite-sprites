const $ = s => document.querySelector(s);
const colorOf = p => D.catalog.colors[p]; // #rrggbb per player, from people.json (checked by the server)

const I18N = {
  de: {
    appTitle: 'Infinite Sprite Tracker', login: 'Anmelden', pw: 'Passwort', logout: 'Abmelden', skip: 'Zur Liste springen', helpBtn: 'Tasten', helpTitle: 'Tastenkürzel',
    keys: [['/', 'Suchen'], ['Esc', 'Suche verlassen, Fenster schließen'], ['v', 'Liste / Raster'], ['1 2 3', 'Alle / Neu / Zurück'], ['l', 'Sprache'], ['p', 'Personen'], ['q', 'QR-Login'], ['t', 'Nach oben'], ['← → ↑ ↓', 'Zwischen den Kästchen springen'], ['Leertaste', 'Kästchen abhaken'], ['?', 'Diese Hilfe']],
    pplTitle: 'Personen', pplNote: 'Nur in diesem Browser ausblenden. Ihre Daten bleiben gespeichert.', pplAll: 'Alle zeigen', ppl: 'Personen', viewOnly: 'Nur ansehen', qrMember: 'Mitglieder', qrVisitor: 'Besucher', qrNoteVisitor: 'Nur ansehen: Besucher können nichts ändern und sehen keine Labels.', qr: 'QR-Login', qrTitle: 'Mit QR-Code anmelden', qrNote: 'Mit dem Handy scannen, schon bist du drin. Enthält das Passwort, nur an die Gruppe weitergeben.', close: 'Schließen', copy: 'Bild kopieren', copied: 'Kopiert', copyFail: 'Kopieren hat nicht geklappt. Rechtsklick auf den Code geht auch.',
    live: 'Live', offline: 'Getrennt',
    list: 'Liste', grid: 'Raster', search: 'Suchen … ( / )', all: 'Alle', new: 'Neu', returning: 'Zurückgekehrt',
    fAll: 'Alles', fAny: 'Fehlt irgendwo', fNone: 'Fehlt allen', fDone: 'Komplett', fMiss: 'Fehlt bei',
    saveFail: 'Nicht gespeichert – bitte noch mal versuchen.', wrong: 'Falsches Passwort.', many: 'Zu viele Versuche. Bitte später erneut.', empty: 'Nichts gefunden.',
    from: 'ab', complete: 'Komplett', toTop: 'Nach oben', how: 'Fundort', cost: 'Kosten', rarity: { rare: 'Selten', epic: 'Episch', legendary: 'Legendär', mythic: 'Mythisch' }, foot: 'Sprites heißen im deutschen Spiel „Geister“. Änderungen erscheinen sofort bei allen.',
    v: { normal: 'Normal', infinite: 'Unendlich (Infinite)', outoftime: 'Out of Time', gold: 'Gold', gummi: 'Gummi', galaxy: 'Galaxy', holo: 'Holo', gem: 'Gem', cube: 'Cube', quack: 'Quack (Ente)' },
  },
  en: {
    appTitle: 'Infinite Sprite Tracker', login: 'Sign in', pw: 'Password', logout: 'Sign out', skip: 'Skip to the list', helpBtn: 'Keys', helpTitle: 'Keyboard shortcuts',
    keys: [['/', 'Search'], ['Esc', 'Leave search, close a window'], ['v', 'List / grid'], ['1 2 3', 'All / New / Returning'], ['l', 'Language'], ['p', 'People'], ['q', 'QR login'], ['t', 'To top'], ['← → ↑ ↓', 'Move between boxes'], ['Space', 'Tick a box'], ['?', 'This help']],
    pplTitle: 'People', pplNote: 'Hidden in this browser only. Their data stays saved.', pplAll: 'Show all', ppl: 'People', viewOnly: 'View only', qrMember: 'Members', qrVisitor: 'Visitors', qrNoteVisitor: 'View only: visitors cannot change anything and see no labels.', qr: 'QR login', qrTitle: 'Log in with a QR code', qrNote: 'Scan it with your phone and you are in. It contains the password, so only share it with the group.', close: 'Close', copy: 'Copy image', copied: 'Copied', copyFail: 'Copy failed. Right-click the code works too.',
    live: 'Live', offline: 'Disconnected',
    list: 'List', grid: 'Grid', search: 'Search … ( / )', all: 'All', new: 'New', returning: 'Returning',
    fAll: 'All', fAny: 'Missing somewhere', fNone: 'Missing for all', fDone: 'Complete', fMiss: 'Missing for',
    saveFail: 'Not saved – please try again.', wrong: 'Wrong password.', many: 'Too many attempts. Try again later.', empty: 'Nothing found.',
    from: 'from', complete: 'Complete', toTop: 'To top', how: 'Where', cost: 'Cost', rarity: { rare: 'Rare', epic: 'Epic', legendary: 'Legendary', mythic: 'Mythic' }, foot: 'In the German game, Sprites are called “Geister”. Changes show up for everyone instantly.',
    v: { normal: 'Normal', infinite: 'Infinite', outoftime: 'Out of Time', gold: 'Gold', gummi: 'Gummi', galaxy: 'Galaxy', holo: 'Holo', gem: 'Gem', cube: 'Cube', quack: 'Quack (Duck)' },
  },
};

let hidden = new Set(JSON.parse(localStorage.getItem('hidden') || '[]')); // people hidden in this browser
const allPlayers = () => D.catalog.players;
const shownPlayers = () => { const s = allPlayers().filter(p => !hidden.has(p)); return s.length ? s : allPlayers(); }; // never show nobody
let lang = localStorage.getItem('lang') || (navigator.language.startsWith('de') ? 'de' : 'en');
let tab = 'all', filter = 'all', query = '', online = false;
let view = localStorage.getItem('view') === 'list' ? 'list' : 'grid';
let pending = 0; // saves in flight
let popKey = null, ddOpen = false; // popKey: the box that just changed
let D = null; // { catalog, icons, state }
let es = null;
const t = k => I18N[lang][k];

// ---------- api ----------
async function post(path, body) {
  pending++; $('#saving').hidden = false;
  try {
    const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (r.status === 401) showLogin();
    return r;
  } finally { if (--pending === 0) $('#saving').hidden = true; }
}

// ---------- login ----------
function showLogin() { $('#boot').hidden = true; es?.close(); $('#app').hidden = true; $('#login').hidden = false; $('#pw').focus(); }
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('#loginForm .solid'); btn.disabled = true; btn.classList.add('busy');
  try {
    const r = await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: $('#pw').value }) });
    if (r.ok) { $('#pw').value = ''; $('#loginErr').hidden = true; await start(); return; }
    $('#loginErr').textContent = r.status === 429 ? t('many') : t('wrong');
    $('#loginErr').hidden = false;
  } catch { $('#loginErr').textContent = t('saveFail'); $('#loginErr').hidden = false; }
  finally { btn.disabled = false; btn.classList.remove('busy'); }
});
$('#logout').addEventListener('click', async () => { await fetch('/api/logout', { method: 'POST' }); showLogin(); });

document.addEventListener('dragstart', e => e.preventDefault()); // nothing on the site can be dragged: pictures, links, selected text

// ---------- QR login ----------
// Yellow panel, navy modules: normal polarity, so every phone scanner reads it. Drawn as a PNG picture,
// so the browser's right-click "Copy image" works as well as the Copy button.
let qrCanvas = null;
function qrPng(text) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(), m = 3, k = 12, size = (n + 2 * m) * k;
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const g = cv.getContext('2d'); g.fillStyle = '#ffe500'; g.fillRect(0, 0, size, size); g.fillStyle = '#0a1238';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect((c + m) * k, (r + m) * k, k, k);
  return cv;
}
let qrData = null, qrKind = 'member';
function showQr(kind) {
  qrKind = kind;
  const url = `${location.origin}/#pw=${encodeURIComponent(kind === 'visitor' ? qrData.visitor : qrData.password)}`;
  qrCanvas = qrPng(url);
  const img = new Image(); img.src = qrCanvas.toDataURL('image/png'); img.alt = t('qr');
  $('#qrCode').replaceChildren(img); $('#qrCopy').disabled = false;
  $('#qrNote').textContent = t(kind === 'visitor' ? 'qrNoteVisitor' : 'qrNote');
  $('#qrKinds').querySelectorAll('[data-k]').forEach(b => { const on = b.dataset.k === kind; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
}
async function openQr() {
  $('#qr').hidden = false; $('#qrClose').focus(); qrCanvas = null; $('#qrCopy').disabled = true; $('#qrKinds').hidden = true;
  $('#qrCode').innerHTML = '<span class="spin lg"></span>';
  try {
    const r = await fetch('/api/qr', { method: 'POST' });
    if (!r.ok) throw new Error(r.status);
    qrData = await r.json();
    $('#qrKinds').hidden = !qrData.visitor; // the visitor code only exists if the server has a visitor password
    showQr('member');
  } catch { $('#qrCode').textContent = t('saveFail'); }
}
async function copyQr() {
  if (!qrCanvas) return;
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': new Promise(res => qrCanvas.toBlob(res, 'image/png')) })]);
    $('#qrCopy').textContent = t('copied'); setTimeout(() => { $('#qrCopy').textContent = t('copy'); }, 1800);
  } catch { toast(t('copyFail')); }
}
const closeQr = () => { $('#qr').hidden = true; $('#qrCode').innerHTML = ''; $('#qrBtn').focus(); };
$('#qrBtn').addEventListener('click', openQr);
function renderPpl() {
  if (!D) return; // before the first load
  const shown = new Set(shownPlayers());
  $('#pplList').innerHTML = allPlayers().map(p => `<button type="button" class="pp" style="--c:${colorOf(p)}" data-p="${esc(p)}" aria-pressed="${shown.has(p)}" ${shown.has(p) && shown.size === 1 ? 'disabled' : ''}><i></i>${esc(p)}</button>`).join('');
  $('#pplBtn').querySelector('.lbl').textContent = shown.size < allPlayers().length ? `${t('ppl')} ${shown.size}/${allPlayers().length}` : t('ppl');
}
function setHidden(next) {
  hidden = next; localStorage.setItem('hidden', JSON.stringify([...hidden]));
  if (filter.startsWith('m:') && !shownPlayers().includes(filter.slice(2))) filter = 'all';
  renderPpl(); render();
}
const closePpl = () => { $('#ppl').hidden = true; $('#pplBtn').focus(); };
$('#pplBtn').addEventListener('click', () => { renderPpl(); $('#ppl').hidden = false; $('#pplClose').focus(); });
$('#pplClose').addEventListener('click', closePpl);
$('#ppl').addEventListener('click', e => { if (e.target === $('#ppl')) return closePpl(); const b = e.target.closest('.pp'); if (b) setHidden(new Set(hidden.has(b.dataset.p) ? [...hidden].filter(x => x !== b.dataset.p) : [...hidden, b.dataset.p])); });
const closeHelp = () => { $('#help').hidden = true; $('#helpBtn').focus(); };
const openHelp = () => { $('#helpList').innerHTML = t('keys').map(([k, d]) => `<dt>${k.split(' ').map(x => `<kbd>${esc(x)}</kbd>`).join('')}</dt><dd>${esc(d)}</dd>`).join(''); $('#help').hidden = false; $('#helpClose').focus(); };
$('#helpBtn').addEventListener('click', openHelp);
$('#helpClose').addEventListener('click', closeHelp);
$('#help').addEventListener('click', e => { if (e.target === $('#help')) closeHelp(); });
$('#pplAll').addEventListener('click', () => setHidden(new Set()));
$('#qrClose').addEventListener('click', closeQr);
$('#qrCopy').addEventListener('click', copyQr);
$('#qrKinds').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b && qrData) showQr(b.dataset.k); });
$('#qr').addEventListener('click', e => { if (e.target === $('#qr')) closeQr(); });
// opened from the QR code: the password is in the part after #, which never reaches the server; log in with it and clear the address bar
async function qrSignIn() {
  const m = location.hash.match(/^#pw=(.+)$/); if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  try { await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: decodeURIComponent(m[1]) }) }); } catch {}
}

// ---------- live updates ----------
function connect() {
  es?.close();
  es = new EventSource('/api/events');
  es.onopen = () => { online = true; renderLive(); resync(); };
  es.onerror = () => { online = false; renderLive(); };
  es.onmessage = m => {
    const e = JSON.parse(m.data);
    if (e.type === 'have') { const k = `${e.key}|${e.player}`; if (has(e.key, e.player) === e.value) return; /* echo of our own change */ if (e.value) D.state.have[k] = true; else delete D.state.have[k]; refresh(e.key, e.player); }
  };
}
async function resync() { // pick up anything missed while disconnected
  try { const r = await fetch('/api/data'); if (r.ok) { D.state = (await r.json()).state; render(); } } catch {}
}
let toastTimer;
function toast(msg) { const el = $('#toast'); el.textContent = msg; el.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 4000); }
function renderLive() { const el = $('#live'); el.classList.toggle('on', online); el.textContent = online ? t('live') : t('offline'); }

async function start() {
  $('#boot').hidden = false;
  try {
    const r = await fetch('/api/data');
    if (r.status === 401) return showLogin();
    D = await r.json();
    $('#login').hidden = true; $('#app').hidden = false;
    connect(); render();
  } catch (e) { console.error(e); showLogin(); }
  finally { $('#boot').hidden = true; }
}
// a picture shows a spinner until it has loaded (load/error do not bubble, so listen while capturing)
for (const ev of ['load', 'error']) document.addEventListener(ev, e => { if (e.target.tagName === 'IMG') e.target.parentNode.classList.add('ok'); }, true);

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
const isComplete = s => s.variants.every(v => shownPlayers().every(p => has(`${s.id}:${v}`, p)));
const inTab = s => tab === 'all' || (tab === 'returning') === !!s.returning;

const metaOf = s => {
  const date = s.release ? new Date(s.release).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', { day: '2-digit', month: '2-digit' }) : '';
  return [s.number ? `<b class="no">#${String(s.number).padStart(3, '0')}</b>` : '', s.rarity ? `<b class="rar">${t('rarity')[s.rarity]}</b>` : '', s.cost ? `${t('cost')} ${s.cost}` : '', s.returning ? t('returning') : '', date ? `${t('from')} ${date}` : ''].filter(Boolean).map(x => `<span>${x}</span>`).join('');
};
const howOf = s => s.how ? `<p class="how"><b>${t('how')}:</b> ${esc(s.how[lang])}</p>` : '';

function pic(sp, v) {
  const src = D.icons[`${sp.id}:${v}`];
  const label = `${lang === 'de' ? sp.nameDe : sp.name} – ${t('v')[v] || v}`;
  return `<div class="pic" title="${esc(label)}">${src ? `<img src="${src}" alt="${esc(label)}" loading="lazy" draggable="false">` : `<div class="ph" role="img" aria-label="${esc(label)}">${esc(sp.name[0])}</div>`}</div>`;
}

function applyStaticText() {
  document.documentElement.lang = lang;
  document.title = t('appTitle');
  document.querySelectorAll('[data-i]').forEach(el => { el.textContent = t(el.dataset.i); });
  $('#q').placeholder = t('search');
  renderPpl();
  document.querySelectorAll('[data-lang]').forEach(b => { b.classList.toggle('on', b.dataset.lang === lang); b.setAttribute('aria-pressed', b.dataset.lang === lang); });
}

const syncTall = () => $('#ledger').classList.toggle('tall', $('#cols').offsetHeight > innerHeight / 3); // stacked header too big to pin
addEventListener('resize', syncTall);

// progress follows the active tab only
function renderCols() {
  const { sprites } = D.catalog, players = shownPlayers();
  document.documentElement.style.setProperty('--n', players.length); // number of player columns, drives the layout
  $('#ledger').classList.toggle('many', players.length > 4); // many players: tick marks wrap in grid view
  $('#ledger').classList.toggle('dense', players.length > 8); // very many: names run vertically in the list header
  syncTall();
  const visitor = D.role === 'visitor';
  document.documentElement.classList.toggle('view-only', visitor); $('#roBadge').hidden = !visitor; $('#qrBtn').hidden = visitor;
  const scope = sprites.filter(inTab);
  const total = scope.reduce((n, s) => n + s.variants.length, 0);
  $('#cols').innerHTML = '<div></div>' + players.map((p, i) => {
    const n = scope.reduce((a, s) => a + s.variants.filter(v => has(`${s.id}:${v}`, p)).length, 0);
    return `<div class="pl" style="--c:${colorOf(p)}"><b>${esc(p)}</b>${D.catalog.tags?.[p] ? `<div class="tags">${D.catalog.tags[p].map(x => `<em>${esc(x)}</em>`).join('')}</div>` : ''}<span>${n} / ${total}</span><i style="--w:${total ? (100 * n / total).toFixed(1) : 0}%"></i></div>`;
  }).join('');
}

// One box changed: update just that box, its card, the Complete mark and the counters, so pictures are never rebuilt.
// With an active filter the list itself may change, so that case still re-renders.
function refresh(key, player) {
  if (filter !== 'all') { popKey = `${key}|${player}`; renderCols(); return renderBoard(); }
  renderCols();
  const input = document.querySelector(`input[data-key="${key}"][data-p="${player}"]`); if (!input) return;
  input.checked = has(key, player);
  const card = input.closest('.row, .tile'); card.classList.toggle('all', [...card.querySelectorAll('input')].every(i => i.checked));
  const sec = input.closest('.sprite'), sp = D.catalog.sprites.find(x => x.id === sec.dataset.id);
  const done = isComplete(sp), was = sec.classList.contains('complete'), h2 = sec.querySelector('h2'), badge = h2.querySelector('.badge');
  sec.classList.toggle('complete', done);
  if (done && !badge) h2.insertAdjacentHTML('beforeend', `<em class="badge">${t('complete')}</em>`);
  if (!done && badge) badge.remove();
  once(input, 'pop');
  if (done && !was) once(sec, 'cheer');
}

const once = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); el.addEventListener('animationend', () => el.classList.remove(cls), { once: true }); };

// Each part renders on its own, so a click only touches what it changes.
let barLang = null;
const VIEW_ICON = { // small line icons, drawn in the text colour
  list: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h12" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
  grid: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 2h5v5H2zM9 2h5v5H9zM2 9h5v5H2zM9 9h5v5H9z" fill="currentColor"/></svg>',
};
function renderBar() { // tabs and view buttons are built once per language; afterwards only their highlight changes
  const { sprites } = D.catalog;
  if (barLang !== lang) {
    barLang = lang;
    $('#views').innerHTML = ['list', 'grid'].map(k => `<button data-v="${k}">${VIEW_ICON[k]}${t(k)}</button>`).join('');
    const count = k => sprites.filter(s => k === 'all' || (k === 'returning') === !!s.returning).length;
    $('#groups').innerHTML = ['all', 'new', 'returning'].map(k => `<button role="tab" data-g="${k}">${t(k)}<small>${count(k)}</small></button>`).join('');
  }
  $('#ledger').classList.toggle('grid', view === 'grid');
  syncTall(); // the header is laid out differently in each view
  $('#views').querySelectorAll('[data-v]').forEach(b => { const on = b.dataset.v === view; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  $('#groups').querySelectorAll('[data-g]').forEach(b => { const on = b.dataset.g === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
}

function renderDropdown() {
  const players = shownPlayers();
  const opts = [['all', t('fAll')], ['any', t('fAny')], ['none', t('fNone')], ['done', t('fDone')], ...players.map(p => [`m:${p}`, `${t('fMiss')} ${p}`])];
  $('#filter').innerHTML = `<button type="button" class="dd-btn" aria-haspopup="listbox" aria-expanded="${ddOpen}">${esc(opts.find(o => o[0] === filter)?.[1] || '')}</button>` +
    `<div class="dd-list" role="listbox" ${ddOpen ? '' : 'hidden'}>${opts.map(([v, l]) => `<button type="button" role="option" data-v="${esc(v)}" aria-selected="${v === filter}" class="${v === filter ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>`;
}

function renderBoard(animate = false) {
  const { sprites } = D.catalog, players = shownPlayers(), board = $('#board');
  const q = query.trim();
  const list = sprites.filter(inTab).map(s => ({ ...s, variants: matchVariants(s, q), complete: isComplete(s) })).filter(s => {
    if (!s.variants.length) return false;
    const rows = s.variants.map(v => players.map(p => has(`${s.id}:${v}`, p)));
    const gaps = rows.some(r => !r.every(Boolean));
    if (filter === 'any') return gaps;
    if (filter === 'done') return !gaps;
    if (filter === 'none') return rows.some(r => r.every(x => !x));
    if (filter.startsWith('m:')) return rows.some(r => !r[players.indexOf(filter.slice(2))]);
    return true;
  });
  // keep the picture elements that already exist (already loaded and decoded) instead of letting new ones load again
  const old = new Map();
  board.querySelectorAll('.pic img').forEach(i => { const s = i.getAttribute('src'); if (!old.has(s)) old.set(s, []); old.get(s).push(i); });
  board.classList.toggle('enter', animate);
  board.innerHTML = list.length ? list.map(view === 'grid' ? gridSprite : sprite).join('') : `<p class="empty">${t('empty')}</p>`;
  board.querySelectorAll('.pic img').forEach(n => {
    const o = old.get(n.getAttribute('src'))?.pop(); if (!o) return;
    o.alt = n.alt; if (o.complete && o.naturalWidth) n.parentNode.classList.add('ok');
    n.replaceWith(o);
  });
  if (popKey) { const [k, pl] = popKey.split('|'); document.querySelector(`input[data-key="${k}"][data-p="${pl}"]`)?.classList.add('pop'); popKey = null; }
}

function render() { // everything, e.g. after a language change or a resync
  applyStaticText();
  if (!D) return;
  renderLive(); renderBar(); renderDropdown(); renderCols(); renderBoard();
  syncTop();
}

function sprite(s) {
  const players = shownPlayers();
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
        `<label class="cell" style="--c:${colorOf(p)}"><input type="checkbox" data-key="${key}" data-p="${esc(p)}" ${has(key, p) ? 'checked' : ''} ${D.role === 'visitor' ? 'disabled' : ''} aria-label="${esc(`${p}: ${name} – ${vl}`)}"></label>`).join('')}</div>`;
    }).join('')}
  </section>`;
}

function gridSprite(s) {
  const players = shownPlayers();
  const name = lang === 'de' ? s.nameDe : s.name, alt = lang === 'de' ? s.name : s.nameDe;
  const meta = metaOf(s);
  return `<section class="sprite g ${s.rarity || ''} ${s.complete ? 'complete' : ''}" data-id="${s.id}">
    <h2>${esc(name)}${alt !== name ? `<span>${esc(alt)}</span>` : ''}${s.complete ? `<em class="badge">${t('complete')}</em>` : ''}</h2>
    <p class="meta">${meta}</p>
    <p class="ability">${esc(s.ability[lang])}</p>${howOf(s)}
    <div class="tiles">${s.variants.map(v => {
      const key = `${s.id}:${v}`, all = players.every(p => has(key, p)), vl = t('v')[v] || v;
      return `<div class="tile ${all ? 'all' : ''}">${pic(s, v)}<div class="tl" title="${esc(vl)}">${esc(v === 'infinite' ? vl.split(' (')[0] : vl)}</div><div class="marks">${players.map((p, i) =>
        `<label class="mark" style="--c:${colorOf(p)}"><input type="checkbox" data-key="${key}" data-p="${esc(p)}" ${has(key, p) ? 'checked' : ''} ${D.role === 'visitor' ? 'disabled' : ''} aria-label="${esc(`${p}: ${name} – ${vl}`)}"><span aria-hidden="true">${esc(p[0].toUpperCase())}</span></label>`).join('')}</div></div>`;
    }).join('')}</div>
  </section>`;
}

// ---------- events ----------
$('#board').addEventListener('change', e => {
  const c = e.target.closest('input[data-key]'); if (!c) return;
  const key = c.dataset.key, player = c.dataset.p, value = c.checked, k = `${key}|${player}`;
  if (value) D.state.have[k] = true; else delete D.state.have[k]; // optimistic
  refresh(key, player);
  const undo = () => { if (value) delete D.state.have[k]; else D.state.have[k] = true; refresh(key, player); toast(t('saveFail')); };
  post('/api/have', { key, player, value }).then(r => { if (!r.ok && r.status !== 401) undo(); }, undo);
});
$('#groups').addEventListener('click', e => {
  const b = e.target.closest('[data-g]'); if (!b || b.dataset.g === tab) return;
  tab = b.dataset.g; renderBar(); once($('#groups [data-g].on'), 'slam'); renderCols(); renderBoard(true);
});
$('#views').addEventListener('click', e => {
  const b = e.target.closest('[data-v]'); if (!b || b.dataset.v === view) return;
  view = b.dataset.v; localStorage.setItem('view', view); renderBar(); renderBoard(true);
});
$('#filter').addEventListener('click', e => {
  const o = e.target.closest('[data-v]');
  if (o) { filter = o.dataset.v; ddOpen = false; renderDropdown(); renderBoard(true); $('#filter .dd-btn').focus(); return; }
  if (e.target.closest('.dd-btn')) { ddOpen = !ddOpen; renderDropdown(); (ddOpen ? $('#filter .dd-list .on') : $('#filter .dd-btn'))?.focus(); }
});
document.addEventListener('click', e => { if (ddOpen && !e.composedPath().includes($('#filter'))) { ddOpen = false; renderDropdown(); } });
const dialogOpen = () => ['#qr', '#ppl', '#help'].some(s => !$(s).hidden);
// Shortcuts (not while typing, in a menu, or with Ctrl/Alt/Meta): / search, v list/grid, 1-3 tabs, l language, p people, q QR, t to top
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.altKey || e.metaKey || $('#app').hidden || dialogOpen()) return;
  if (e.target.closest('input:not([type=checkbox]), textarea, select')) { if (e.key === 'Escape' && e.target.id === 'q') e.target.blur(); return; }
  const go = sel => { $(sel)?.click(); e.preventDefault(); };
  if (e.key === '/') { $('#q').focus(); e.preventDefault(); }
  else if (e.key === 'v') go(`#views [data-v="${view === 'grid' ? 'list' : 'grid'}"]`);
  else if ('123'.includes(e.key) && e.key) go(`#groups [data-g="${['all', 'new', 'returning'][e.key - 1]}"]`);
  else if (e.key === 'l') go(`.top [data-lang="${lang === 'de' ? 'en' : 'de'}"]`);
  else if (e.key === 'p') go('#pplBtn');
  else if (e.key === '?') go('#helpBtn');
  else if (e.key === 'q' && !$('#qrBtn').hidden) go('#qrBtn');
  else if (e.key === 't') scrollTo({ top: 0, behavior: 'smooth' });
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#help').hidden) closeHelp(); else if (e.key === 'Escape' && !$('#ppl').hidden) closePpl(); else if (e.key === 'Escape' && !$('#qr').hidden) closeQr(); else if (e.key === 'Escape' && ddOpen) { ddOpen = false; renderDropdown(); $('#filter .dd-btn').focus(); } });
$('#q').addEventListener('input', e => { query = e.target.value; renderBoard(); });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-lang]'); if (!b) return;
  lang = b.dataset.lang; localStorage.setItem('lang', lang); render();
});

// back-to-top: fades in once you have scrolled down, fades out at the top
let topShown = false;
const syncTop = () => {
  const show = window.scrollY > 420;
  if (show === topShown) return;
  topShown = show; $('#jump').classList.toggle('show', show); $('#jump').tabIndex = show ? 0 : -1;
};
addEventListener('scroll', syncTop, { passive: true });
addEventListener('resize', syncTop);
$('#jump').addEventListener('click', () => scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
applyStaticText();
new ResizeObserver(() => document.documentElement.style.setProperty('--barh', `${$('.bar').offsetHeight}px`)).observe($('.bar'));
qrSignIn().then(start);

// ---------- keyboard-only use ----------
const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  const dlg = ['#qr', '#ppl', '#help'].map($).find(d => !d.hidden);
  if (dlg && e.key === 'Tab') { // Tab stays inside an open window
    const f = [...dlg.querySelectorAll(FOCUSABLE)].filter(x => x.offsetParent !== null);
    if (!f.length) return;
    const i = f.indexOf(document.activeElement), next = f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length];
    if (i === -1 || (e.shiftKey ? i === 0 : i === f.length - 1)) { next.focus(); e.preventDefault(); }
    return;
  }
  if (dlg) return;
  const a = document.activeElement, arrow = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[e.key];
  if (!arrow) return;
  if (a.matches?.('#board input[data-key]')) { // arrows move between boxes: left/right across players, up/down across rows or tiles
    const box = a.closest('.row, .tile'), boxes = [...$('#board').querySelectorAll('.row, .tile')];
    const horizontal = e.key === 'ArrowLeft' || e.key === 'ArrowRight';
    const own = [...box.querySelectorAll('input[data-key]')], at = own.indexOf(a);
    let to = horizontal ? own[at + arrow] : null;
    if (!horizontal) for (let b = boxes.indexOf(box) + arrow; b >= 0 && b < boxes.length && !to; b += arrow) to = boxes[b].querySelectorAll('input[data-key]')[at]?.disabled ? null : boxes[b].querySelectorAll('input[data-key]')[at];
    if (to) { to.focus(); to.scrollIntoView({ block: 'nearest', inline: 'nearest' }); e.preventDefault(); }
  } else if (a.closest?.('#groups, #views')) { // left/right switch between tabs and between list/grid
    const sib = a.parentElement.querySelectorAll('button'), to = sib[[...sib].indexOf(a) + (e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0)];
    if (to) { to.click(); (a.parentElement.querySelector('.on') || to).focus(); e.preventDefault(); }
  } else if (a.closest?.('.dd-list')) { // up/down move through the filter options
    const o = [...a.parentElement.querySelectorAll('button')], to = o[o.indexOf(a) + arrow];
    if (to) { to.focus(); e.preventDefault(); }
  } else if (a.matches?.('.dd-btn') && e.key === 'ArrowDown') { a.click(); e.preventDefault(); }
});

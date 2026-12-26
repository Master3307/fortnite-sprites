const $ = s => document.querySelector(s);
const colorOf = p => D.catalog.colors[p]; // #rrggbb per player, from people.json (checked by the server)

const I18N = {
  de: {
    appTitle: 'Infinite Sprite Tracker', login: 'Anmelden', pw: 'Passwort', logout: 'Abmelden', skip: 'Zur Liste springen', helpBtn: 'Tasten', helpTitle: 'Tastenkürzel',
    keys: [['/', 'Suchen'], ['Esc', 'Suche verlassen, Fenster schließen'], ['v', 'Liste / Raster'], ['1 2 3', 'Alle / Neu / Zurück'], ['l', 'Sprache'], ['p', 'Personen'], ['a', 'Aktivität'], ['q', 'QR-Login'], ['t', 'Nach oben'], ['← → ↑ ↓', 'Zwischen den Kästchen springen'], ['Leertaste', 'Kästchen abhaken'], ['?', 'Diese Hilfe']],
    pplAdd: 'Person hinzufügen', trashBtn: 'Papierkorb', peAddT: 'Person hinzufügen', peEditT: 'Person bearbeiten', peName: 'Name', peNameNote: 'Beim Umbenennen bleibt der ganze Fortschritt erhalten.', peColor: 'Farbe', peAuto: 'Auto', peCustom: 'Eigene Farbe', peTags: 'Labels', peTagAdd: 'Hinzufügen', peSave: 'Speichern', peCancel: 'Abbrechen', peRemove: 'In den Papierkorb', peSureYes: 'Ja, in den Papierkorb', peBack: 'Zurück', peSure: n => `${n} in den Papierkorb verschieben? Alle Haken bleiben gespeichert, die Person lässt sich jederzeit zurückholen.`, peRm: 'Label entfernen', peTagHint: 'Zum Sortieren ziehen (oder Alt + ← →).', peEdit: 'Bearbeiten',
    err_bad_name: 'Name: 1 bis 30 Buchstaben, Ziffern, Leerzeichen oder _ . - ( ) & \'', err_exists: 'Dieser Name ist schon vergeben (oder hat gespeicherten Fortschritt).', err_in_trash: 'Dieser Name liegt im Papierkorb. Hol ihn von dort zurück.', err_full: 'Mehr als 100 Personen gehen nicht.', err_last_player: 'Die letzte Person kann nicht entfernt werden.', err_bad_color: 'Ungültige Farbe, so: #00e5ff', err_bad_tags: 'Ungültige Labels.', err_generic: 'Das hat nicht geklappt.',
    trTitle: 'Papierkorb', trNote: 'Entfernte Personen bleiben mit all ihren Daten gespeichert. Der Papierkorb lässt sich nicht leeren.', trSearch: 'Suchen …', trAll: 'Alle Labels', trNone: 'Ohne Labels', trEmpty: 'Der Papierkorb ist leer.', trNoHit: 'Nichts gefunden.', trRestore: 'Zurückholen', trOn: 'entfernt am',
    allDone: 'Sammlung komplett', allDoneSub: 'Alle haben alle Geister!', act: 'Aktivität', actNote: 'Einträge werden nach 7 Tagen automatisch gelöscht.', actEmpty: 'Noch nichts passiert.', you: 'du', roleMember: 'Ein Mitglied', roleVisitor: 'Ein Besucher', aLogin: 'hat sich angemeldet', aLogout: 'hat sich abgemeldet', aAdd: 'Person hinzugefügt', aRename: 'Umbenannt', aRemove: 'In den Papierkorb', aRestore: 'Zurückgeholt', aTags: 'Labels', aReorder: 'neu sortiert', aColor: 'Farbe geändert',
    copyLink: 'Link kopieren', source: 'Quellcode auf GitHub', share: 'Teilen', today: 'Heute', yesterday: 'Gestern', slow: s => `Zu schnell geklickt – kurze Pause (${s} s).`, actOlder: 'Ältere laden', pplTitle: 'Personen', pplNote: 'Nur in diesem Browser ausblenden. Ihre Daten bleiben gespeichert.', pplAll: 'Alle zeigen', ppl: 'Personen', viewOnly: 'Nur ansehen', qrMember: 'Mitglieder', qrVisitor: 'Besucher', qrNoteVisitor: 'Nur ansehen: Besucher können nichts ändern und sehen keine Labels.', qr: 'QR-Login', qrTitle: 'Mit QR-Code anmelden', qrNote: 'Mit dem Handy scannen, schon bist du drin. Enthält das Passwort, nur an die Gruppe weitergeben.', close: 'Schließen', copy: 'Bild kopieren', copied: 'Kopiert', copyFail: 'Kopieren hat nicht geklappt. Rechtsklick auf den Code geht auch.',
    live: 'Live', offline: 'Getrennt',
    list: 'Liste', grid: 'Raster', search: 'Suchen … ( / )', all: 'Alle', new: 'Neu', returning: 'Zurückgekehrt',
    fAll: 'Alles', fAny: 'Fehlt irgendwo', fNone: 'Fehlt allen', fDone: 'Komplett', fMiss: 'Fehlt bei',
    saveFail: 'Nicht gespeichert – bitte noch mal versuchen.', wrong: 'Falsches Passwort.', many: 'Zu viele Versuche. Bitte später erneut.', empty: 'Nichts gefunden.',
    from: 'ab', until: 'bis', complete: 'Komplett', toTop: 'Nach oben', how: 'Fundort', cost: 'Kosten', rarity: { rare: 'Selten', epic: 'Episch', legendary: 'Legendär', mythic: 'Mythisch' }, foot: 'Sprites heißen im deutschen Spiel „Geister“. Änderungen erscheinen sofort bei allen.',
    v: { normal: 'Normal', infinite: 'Unendlich (Infinite)', frozen: 'Gefroren (Frozen)', outoftime: 'Out of Time', gold: 'Gold', gummi: 'Gummi', galaxy: 'Galaxy', holo: 'Holo', gem: 'Gem', cube: 'Cube', quack: 'Quack (Ente)' },
  },
  en: {
    appTitle: 'Infinite Sprite Tracker', login: 'Sign in', pw: 'Password', logout: 'Sign out', skip: 'Skip to the list', helpBtn: 'Keys', helpTitle: 'Keyboard shortcuts',
    keys: [['/', 'Search'], ['Esc', 'Leave search, close a window'], ['v', 'List / grid'], ['1 2 3', 'All / New / Returning'], ['l', 'Language'], ['p', 'People'], ['a', 'Activity'], ['q', 'QR login'], ['t', 'To top'], ['← → ↑ ↓', 'Move between boxes'], ['Space', 'Tick a box'], ['?', 'This help']],
    pplAdd: 'Add person', trashBtn: 'Trash', peAddT: 'Add person', peEditT: 'Edit person', peName: 'Name', peNameNote: 'Renaming keeps all progress.', peColor: 'Colour', peAuto: 'Auto', peCustom: 'Custom colour', peTags: 'Labels', peTagAdd: 'Add', peSave: 'Save', peCancel: 'Cancel', peRemove: 'Move to trash', peSureYes: 'Yes, move to trash', peBack: 'Back', peSure: n => `Move ${n} to the trash? All their ticks stay saved, and you can bring them back any time.`, peRm: 'Remove label', peTagHint: 'Drag to reorder (or Alt + ← →).', peEdit: 'Edit',
    err_bad_name: 'Name: 1 to 30 letters, digits, spaces or _ . - ( ) & \'', err_exists: 'That name is taken (or has saved progress).', err_in_trash: 'That name is in the trash. Restore it from there.', err_full: 'No more than 100 people.', err_last_player: 'The last person cannot be removed.', err_bad_color: 'Invalid colour, like #00e5ff', err_bad_tags: 'Invalid labels.', err_generic: 'That did not work.',
    trTitle: 'Trash', trNote: 'Removed people keep all their data. The trash cannot be emptied.', trSearch: 'Search …', trAll: 'All labels', trNone: 'No labels', trEmpty: 'The trash is empty.', trNoHit: 'Nothing found.', trRestore: 'Restore', trOn: 'removed on',
    allDone: 'Collection complete', allDoneSub: 'Everyone has every sprite!', act: 'Activity', actNote: 'Entries are deleted automatically after 7 days.', actEmpty: 'Nothing yet.', you: 'you', roleMember: 'A member', roleVisitor: 'A visitor', aLogin: 'signed in', aLogout: 'signed out', aAdd: 'Person added', aRename: 'Renamed', aRemove: 'Moved to trash', aRestore: 'Restored', aTags: 'Labels', aReorder: 'reordered', aColor: 'colour changed',
    copyLink: 'Copy link', source: 'Source code on GitHub', share: 'Share', today: 'Today', yesterday: 'Yesterday', slow: s => `Too many clicks too fast – short cooldown (${s} s).`, actOlder: 'Load older', pplTitle: 'People', pplNote: 'Hidden in this browser only. Their data stays saved.', pplAll: 'Show all', ppl: 'People', viewOnly: 'View only', qrMember: 'Members', qrVisitor: 'Visitors', qrNoteVisitor: 'View only: visitors cannot change anything and see no labels.', qr: 'QR login', qrTitle: 'Log in with a QR code', qrNote: 'Scan it with your phone and you are in. It contains the password, so only share it with the group.', close: 'Close', copy: 'Copy image', copied: 'Copied', copyFail: 'Copy failed. Right-click the code works too.',
    live: 'Live', offline: 'Disconnected',
    list: 'List', grid: 'Grid', search: 'Search … ( / )', all: 'All', new: 'New', returning: 'Returning',
    fAll: 'All', fAny: 'Missing somewhere', fNone: 'Missing for all', fDone: 'Complete', fMiss: 'Missing for',
    saveFail: 'Not saved – please try again.', wrong: 'Wrong password.', many: 'Too many attempts. Try again later.', empty: 'Nothing found.',
    from: 'from', until: 'until', complete: 'Complete', toTop: 'To top', how: 'Where', cost: 'Cost', rarity: { rare: 'Rare', epic: 'Epic', legendary: 'Legendary', mythic: 'Mythic' }, foot: 'In the German game, Sprites are called “Geister”. Changes show up for everyone instantly.',
    v: { normal: 'Normal', infinite: 'Infinite', frozen: 'Frozen', outoftime: 'Out of Time', gold: 'Gold', gummi: 'Gummi', galaxy: 'Galaxy', holo: 'Holo', gem: 'Gem', cube: 'Cube', quack: 'Quack (Duck)' },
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
window.SPRITES_LOCAL?.tweak?.(I18N); // the serverless build adjusts a few texts
const t = k => I18N[lang][k];

// ---------- api ----------
const CID = (crypto.randomUUID?.() || Math.random().toString(36).slice(2)).slice(0, 36); // tells the server which tab did a thing, so that tab is not toasted about its own actions
const JSONH = { 'content-type': 'application/json', 'x-cid': CID };
async function post(path, body) {
  pending++; $('#saving').hidden = false;
  try {
    const r = await fetch(path, { method: 'POST', headers: JSONH, body: JSON.stringify(body) });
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
    const r = await fetch('/api/login', { method: 'POST', headers: JSONH, body: JSON.stringify({ password: $('#pw').value }) });
    if (r.ok) { $('#pw').value = ''; $('#loginErr').hidden = true; await start(); return; }
    $('#loginErr').textContent = r.status === 429 ? t('many') : t('wrong');
    $('#loginErr').hidden = false;
  } catch { $('#loginErr').textContent = t('saveFail'); $('#loginErr').hidden = false; }
  finally { btn.disabled = false; btn.classList.remove('busy'); }
});
$('#logout').addEventListener('click', async () => { await fetch('/api/logout', { method: 'POST', headers: { 'x-cid': CID } }); showLogin(); });

document.addEventListener('dragstart', e => e.preventDefault()); // nothing on the site can be dragged: pictures, links, selected text

// ---------- QR login ----------
// Yellow panel, navy modules: normal polarity, so every phone scanner reads it. Drawn as a PNG picture,
// so the browser's right-click "Copy image" works as well as the Copy button.
let qrCanvas = null, qrFile = null;
// Phones cannot copy an image to the clipboard reliably, but have a share sheet: where the browser can share a PNG the button becomes Share
const canShareQr = () => !!(qrFile && navigator.share && navigator.canShare?.({ files: [qrFile] }));
const qrCopyLabel = () => { const s = canShareQr(); $('#qrCopyIcon').hidden = !s; $('#qrCopyLabel').textContent = t(s ? 'share' : 'copy'); };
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
  qrFile = null; qrCanvas.toBlob(b => { qrFile = new File([b], 'sprite-tracker-login.png', { type: 'image/png' }); qrCopyLabel(); }, 'image/png'); // built ahead, so sharing can start straight from the tap
  const img = new Image(); img.src = qrCanvas.toDataURL('image/png'); img.alt = t('qr');
  $('#qrCode').replaceChildren(img); $('#qrCopy').disabled = false; $('#qrLink').value = url; $('#qrCopyLink').disabled = false;
  $('#qrNote').textContent = t(kind === 'visitor' ? 'qrNoteVisitor' : 'qrNote');
  $('#qrKinds').querySelectorAll('[data-k]').forEach(b => { const on = b.dataset.k === kind; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
}
async function openQr() {
  $('#qr').hidden = false; $('#qrClose').focus(); qrCanvas = null; qrFile = null; qrCopyLabel(); $('#qrCopy').disabled = true; $('#qrCopyLink').disabled = true; $('#qrLink').value = ''; $('#qrKinds').hidden = true;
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
  if (canShareQr()) { // the share sheet; closing it without choosing is not an error
    try { await navigator.share({ files: [qrFile], title: t('appTitle') }); } catch (e) { if (e?.name !== 'AbortError') toast(t('copyFail')); }
    return;
  }
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': new Promise(res => qrCanvas.toBlob(res, 'image/png')) })]);
    $('#qrCopyLabel').textContent = t('copied'); setTimeout(qrCopyLabel, 1800);
  } catch { toast(t('copyFail')); }
}
async function copyLink() { // the same link the QR code holds, as text
  const input = $('#qrLink'), label = $('#qrCopyLink span');
  try { await navigator.clipboard.writeText(input.value); } catch { input.select(); if (!document.execCommand?.('copy')) return toast(t('copyFail')); }
  label.textContent = t('copied'); setTimeout(() => { label.textContent = t('copyLink'); }, 1800);
}
$('#qrCopyLink').addEventListener('click', copyLink);
$('#qrLink').addEventListener('focus', e => e.target.select());
const closeQr = () => { $('#qr').hidden = true; $('#qrCode').innerHTML = ''; $('#qrBtn').focus(); };
$('#qrBtn').addEventListener('click', openQr);
let pplSeen = new Set(), trSeen = new Set(); // rows already on screen, so only new ones animate
function renderPpl() {
  if (!D) return; // before the first load
  const shown = new Set(shownPlayers()), mem = D.role === 'member';
  $('#pplList').innerHTML = allPlayers().map(p => `<div class="pr${pplSeen.has(p) ? '' : ' new'}"><button type="button" class="pp" style="--c:${colorOf(p)}" data-p="${esc(p)}" aria-pressed="${shown.has(p)}" ${shown.has(p) && shown.size === 1 ? 'disabled' : ''}><i></i>${esc(p)}</button>${mem ? `<button type="button" class="pe-edit" data-edit="${esc(p)}" aria-label="${t('peEdit')}: ${esc(p)}" title="${t('peEdit')}"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 14l.8-3.4L11 2.4a1.4 1.4 0 0 1 2 0l.6.6a1.4 1.4 0 0 1 0 2L5.4 13.2z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg></button>` : ''}</div>`).join('');
  $('#pplBtn').querySelector('.lbl').textContent = shown.size < allPlayers().length ? `${t('ppl')} ${shown.size}/${allPlayers().length}` : t('ppl');
  pplSeen = new Set(allPlayers());
  $('#pplAdd').hidden = !mem; $('#pplTrash').hidden = !mem; $('#pplTrash span').textContent = `${t('trashBtn')} (${(D.trash || []).length})`;
}
function setHidden(next) {
  hidden = next; localStorage.setItem('hidden', JSON.stringify([...hidden]));
  if (filter.startsWith('m:') && !shownPlayers().includes(filter.slice(2))) filter = 'all';
  renderPpl(); render(true);
}
const closePpl = () => { $('#ppl').hidden = true; $('#pplBtn').focus(); };
$('#pplBtn').addEventListener('click', () => { pplSeen = new Set(); renderPpl(); $('#ppl').hidden = false; $('#pplClose').focus(); });
$('#pplClose').addEventListener('click', closePpl);
$('#ppl').addEventListener('click', e => { if (e.target === $('#ppl')) return closePpl(); const b = e.target.closest('.pp'); if (b) setHidden(new Set(hidden.has(b.dataset.p) ? [...hidden].filter(x => x !== b.dataset.p) : [...hidden, b.dataset.p])); });

// ---------- people management (members): add, edit, rename, remove to the trash, restore ----------
const PALETTE = ['#a98be3', '#6cc07f', '#e8953d', '#00e5ff', '#ffe600', '#ff5fd2', '#ff5a5f', '#4da3ff', '#b6f24a', '#2de2b0', '#c24dff', '#ffb800', '#ff8a6b', '#8fd8ff', '#9ff5c8', '#cdb8ff']; // the site's own colours first
const HEXRE = /^#[0-9a-f]{6}$/i;
let pe = null, peOpener = null, peCount = 0; // pe: { mode: 'add' | 'edit', name, color: null (auto) | '#rrggbb', tags: [] }
const postPeople = async body => { try { const r = await fetch('/api/people', { method: 'POST', headers: JSONH, body: JSON.stringify(body) }); return r.ok ? null : ((await r.json().catch(() => ({}))).error || 'generic'); } catch { return 'generic'; } };
async function reloadPeople() {
  const sig = (c, p) => c.colors[p] + JSON.stringify(c.tags?.[p] || []), before = D.catalog;
  try { const r = await fetch('/api/data'); if (!r.ok) return; const j = await r.json(); D.catalog = j.catalog; D.trash = j.trash || []; D.state = j.state; } catch { return; }
  for (const p of D.catalog.players) if (before.players.includes(p) && sig(before, p) !== sig(D.catalog, p)) freshNames.add(p);
  if (filter.startsWith('m:') && !shownPlayers().includes(filter.slice(2))) filter = 'all';
  render(true); renderPpl(); if (!$('#tr').hidden) renderTrash(true);
}
function renderPe(skip) {
  $('#peSwatches').innerHTML = `<button type="button" role="radio" class="sw auto" data-c="" aria-checked="${pe.color === null}"><span>${t('peAuto')}</span></button>` +
    PALETTE.map(c => `<button type="button" role="radio" class="sw" data-c="${c}" style="--c:${c}" aria-checked="${pe.color === c}" aria-label="${c}"></button>`).join('');
  if (pe.color) $('#peColorIn').value = pe.color;
  if (skip !== 'hex') $('#peHex').value = pe.color || '';
  const grew = pe.tags.length > peCount; peCount = pe.tags.length;
  $('#peChips').innerHTML = pe.tags.map((x, i) => `<span class="chip${grew && i === pe.tags.length - 1 ? ' new' : ''}"><em>${esc(x)}</em><button type="button" data-rm="${i}" aria-label="${t('peRm')}: ${esc(x)}">×</button></span>`).join('');
  const name = $('#peName').value.trim();
  $('#pePrev').style.setProperty('--c', pe.color || 'var(--dim)');
  $('#pePrev').innerHTML = `<b>${esc(name || '…')}</b>${pe.tags.length ? `<div class="tags">${pe.tags.map(x => `<em>${esc(x)}</em>`).join('')}</div>` : ''}`;
}
function openPe(mode, name = '') {
  peOpener = document.activeElement;
  const tags = mode === 'edit' ? [...(D.catalog.tags?.[name] || [])] : [];
  pe = { mode, name, color: mode === 'edit' ? colorOf(name) : null, tags }; peCount = tags.length;
  $('#peTitle').textContent = t(mode === 'add' ? 'peAddT' : 'peEditT');
  $('#peName').value = name; $('#peTagIn').value = ''; $('#peErr').hidden = true;
  $('#peNote').hidden = mode !== 'edit'; $('#peRemove').hidden = mode !== 'edit'; $('#peSure').hidden = true; $('#peForm').classList.remove('sure');
  renderPe(); $('#pe').hidden = false; $('#peName').focus();
}
function closePe() { $('#pe').hidden = true; (peOpener?.isConnected ? peOpener : $('#pplClose')).focus(); }
function peAddTag() { const v = $('#peTagIn').value.trim(); if (!v) return; pe.tags.push(v); $('#peTagIn').value = ''; renderPe(); }
const peError = code => { const el = $('#peErr'); el.textContent = t('err_' + code) || t('err_generic'); el.hidden = false; };
$('#peSwatches').addEventListener('click', e => { const b = e.target.closest('.sw'); if (!b) return; pe.color = b.dataset.c || null; renderPe(); $(`#peSwatches [data-c="${b.dataset.c}"]`)?.focus(); });
$('#peColorIn').addEventListener('input', e => { pe.color = e.target.value; renderPe(); });
$('#peHex').addEventListener('input', e => { const v = e.target.value.trim(), w = v.startsWith('#') ? v : '#' + v; e.target.classList.toggle('bad', !!v && !HEXRE.test(w)); if (!v) pe.color = null; else if (HEXRE.test(w)) pe.color = w.toLowerCase(); renderPe('hex'); });
$('#peName').addEventListener('input', () => renderPe());
$('#peTagAdd').addEventListener('click', () => { peAddTag(); $('#peTagIn').focus(); });
$('#peTagIn').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); peAddTag(); } });
$('#peChips').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (!b) return; pe.tags.splice(+b.dataset.rm, 1); renderPe(); $('#peTagIn').focus(); });
// reorder labels: drag a chip onto another one (pointer events, so mouse, pen and touch all work), or Alt+Left/Right on its x button
let drag = null;
const dropTarget = e => { const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('#peChips .chip'); return el && el !== drag.chip ? el : null; };
const dragEnd = () => { if (!drag) return; drag.chip.classList.remove('drag'); drag.chip.style.transform = ''; $('#peChips').querySelectorAll('.over').forEach(c => c.classList.remove('over')); drag = null; };
$('#peChips').addEventListener('pointerdown', e => {
  const chip = e.target.closest('.chip'); if (!chip || e.target.closest('button') || e.button) return;
  drag = { chip, from: [...$('#peChips').children].indexOf(chip), x: e.clientX, y: e.clientY, on: false }; chip.setPointerCapture(e.pointerId);
});
$('#peChips').addEventListener('pointermove', e => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.on && Math.hypot(dx, dy) < 5) return;
  drag.on = true; drag.chip.classList.add('drag'); drag.chip.style.transform = `translate(${dx}px, ${dy}px)`;
  const over = dropTarget(e); $('#peChips').querySelectorAll('.over').forEach(c => c !== over && c.classList.remove('over')); over?.classList.add('over');
});
$('#peChips').addEventListener('pointerup', e => {
  if (!drag) return;
  const to = drag.on ? dropTarget(e) : null, from = drag.from, moved = to ? [...$('#peChips').children].indexOf(to) : -1;
  dragEnd();
  if (moved >= 0 && moved !== from) { pe.tags.splice(moved, 0, pe.tags.splice(from, 1)[0]); renderPe(); }
});
$('#peChips').addEventListener('pointercancel', dragEnd);
$('#peChips').addEventListener('keydown', e => {
  const b = e.target.closest('[data-rm]'); if (!b || !e.altKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
  const i = +b.dataset.rm, j = i + (e.key === 'ArrowLeft' ? -1 : 1); e.preventDefault();
  if (j < 0 || j >= pe.tags.length) return;
  pe.tags.splice(j, 0, pe.tags.splice(i, 1)[0]); renderPe(); $(`#peChips [data-rm="${j}"]`).focus();
});
$('#peCancel').addEventListener('click', closePe);
$('#pe').addEventListener('click', e => { if (e.target === $('#pe')) closePe(); });
$('#peForm').addEventListener('submit', async e => {
  e.preventDefault(); peAddTag();
  const name = $('#peName').value.trim(), hexText = $('#peHex').value.trim();
  if (hexText && !HEXRE.test(hexText.startsWith('#') ? hexText : '#' + hexText)) return peError('bad_color');
  const body = pe.mode === 'add' ? { action: 'add', name, tags: pe.tags, ...(pe.color ? { color: pe.color } : {}) }
    : { action: 'edit', name: pe.name, ...(name !== pe.name ? { newName: name } : {}), color: pe.color, tags: pe.tags };
  const err = await postPeople(body); if (err) return peError(err);
  if (pe.mode === 'edit' && name !== pe.name && hidden.has(pe.name)) { hidden.delete(pe.name); hidden.add(name); localStorage.setItem('hidden', JSON.stringify([...hidden])); }
  closePe(); await reloadPeople();
});
$('#peRemove').addEventListener('click', () => { $('#peSureText').textContent = t('peSure')(pe.name); $('#peSure').hidden = false; $('#peForm').classList.add('sure'); $('#peSureNo').focus(); });
const peBack = () => { $('#peSure').hidden = true; $('#peForm').classList.remove('sure'); $('#peRemove').focus(); };
$('#peSureNo').addEventListener('click', peBack);
$('#peSureYes').addEventListener('click', async () => {
  const err = await postPeople({ action: 'remove', name: pe.name, confirm: true });
  if (err) { peBack(); return peError(err); }
  closePe(); await reloadPeople();
});
$('#pplAdd').addEventListener('click', () => openPe('add'));
$('#pplList').addEventListener('click', e => { const b = e.target.closest('[data-edit]'); if (b) openPe('edit', b.dataset.edit); });

// trash: searchable and filterable, never emptied
function renderTrash(keepTag) {
  $('#trQ').placeholder = t('trSearch');
  const all = D.trash || [], tagSel = $('#trTag'), cur = keepTag ? tagSel.value : '';
  const tags = [...new Set(all.flatMap(x => x.tags || []))].sort((a, b) => a.localeCompare(b));
  tagSel.innerHTML = `<option value="">${t('trAll')}</option><option value="__none__">${t('trNone')}</option>` + tags.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('');
  tagSel.value = [...tagSel.options].some(o => o.value === cur) ? cur : '';
  const q = norm($('#trQ').value.trim()), f = tagSel.value;
  const list = all.filter(x => (!q || norm(x.name).includes(q) || (x.tags || []).some(g => norm(g).includes(q))) && (!f || (f === '__none__' ? !(x.tags || []).length : (x.tags || []).includes(f))))
    .sort((a, b) => String(b.removedAt).localeCompare(String(a.removedAt)));
  $('#trList').innerHTML = list.length ? list.map(x => `<div class="pr tr-row${trSeen.has(x.name) ? '' : ' new'}" style="--c:${HEXRE.test(x.color) ? x.color : 'var(--dim)'}"><div class="tr-who"><b><i></i>${esc(x.name)}</b>${x.tags?.length ? `<div class="tags">${x.tags.map(g => `<em>${esc(g)}</em>`).join('')}</div>` : ''}<small>${t('trOn')} ${new Date(x.removedAt).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB')}</small></div><button type="button" class="solid" data-restore="${esc(x.name)}"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 8a5 5 0 1 1 1.6 3.7M3 3.8V8h4.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>${t('trRestore')}</button></div>`).join('')
    : `<p class="qr-note">${t(all.length ? 'trNoHit' : 'trEmpty')}</p>`;
  trSeen = new Set(list.map(x => x.name));
}
const closeTr = () => { $('#tr').hidden = true; $('#pplTrash').focus(); };
$('#pplTrash').addEventListener('click', () => { trSeen = new Set(); $('#trQ').value = ''; renderTrash(false); $('#tr').hidden = false; $('#trQ').focus(); });
$('#trQ').addEventListener('input', () => renderTrash(true));
$('#trTag').addEventListener('change', () => renderTrash(true));
$('#trClose').addEventListener('click', closeTr);
$('#tr').addEventListener('click', async e => {
  if (e.target === $('#tr')) return closeTr();
  const b = e.target.closest('[data-restore]'); if (!b) return;
  const err = await postPeople({ action: 'restore', name: b.dataset.restore }); if (err) return toast(t('err_' + err) || t('err_generic'));
  await reloadPeople();
});

// ---------- activity: live toasts and a log window (members only; the server deletes entries after 7 days) ----------
let actLog = [], actSeen = new Set();
let actMore = false, actBusy = false;
async function loadActivity(older = false) { // the newest 200 entries; "load older" adds 200 more each time (thousands at once would freeze the window)
  if (actBusy) return; actBusy = true;
  try {
    const r = await fetch(`/api/activity?limit=200${older && actLog.length ? `&before=${actLog[0].id}` : ''}`);
    if (r.ok) { const j = await r.json(); actLog = older ? [...j.activity, ...actLog] : j.activity; actMore = j.more; if (!$('#act').hidden) renderAct(); }
  } catch {} finally { actBusy = false; }
}
function actText(e) {
  const nm = (id) => { const s = D.catalog.sprites.find(x => x.id === id); return s ? (lang === 'de' ? s.nameDe : s.name) : id; };
  switch (e.kind) {
    case 'login': return `${t(e.role === 'visitor' ? 'roleVisitor' : 'roleMember')} ${t('aLogin')}`;
    case 'logout': return `${t(e.role === 'visitor' ? 'roleVisitor' : 'roleMember')} ${t('aLogout')}`;
    case 'tick': { const [s, v] = e.key.split(':'); return `${e.player}: ${nm(s)} ・ ${t('v')[v] || v} ${e.value ? '✓' : '✗'}`; }
    case 'person_add': return `${t('aAdd')}: ${e.name}`;
    case 'person_rename': return `${t('aRename')}: ${e.from} → ${e.to}`;
    case 'person_remove': return `${t('aRemove')}: ${e.name}`;
    case 'person_restore': return `${t('aRestore')}: ${e.name}`;
    case 'person_color': return `${e.name}: ${t('aColor')}`;
    case 'person_tags': { const d = [...(e.added || []).map(x => `+ ${x}`), ...(e.removed || []).map(x => `− ${x}`)].join(', '); return `${e.name}: ${t('aTags')} ${d || t('aReorder')}`; }
    default: return e.kind;
  }
}
const actColor = e => { const n = e.player || e.name || e.to; return D.catalog.colors[n] || (e.kind === 'login' || e.kind === 'logout' ? 'var(--dim)' : 'var(--yellow)'); };
const fmtTime = ts => { const d = new Date(ts), loc = lang === 'de' ? 'de-DE' : 'en-GB'; return (new Date().toDateString() === d.toDateString() ? '' : d.toLocaleDateString(loc, { day: '2-digit', month: '2-digit' }) + ' ') + d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' }); };
const KIND_ICON = { login: 'M6.3 2.5H13v11H6.3M3 8h7M7.5 5.2L10.3 8l-2.8 2.8', logout: 'M6.3 2.5H3v11h3.3M10 5l3 3-3 3M13 8H6.5', on: 'M3 8.6l3.2 3.2L13 5', off: 'M4 4l8 8M12 4l-8 8', person_add: 'M8 3v10M3 8h10', person_rename: 'M2 14l.8-3.4L11 2.4a1.4 1.4 0 0 1 2 0l.6.6a1.4 1.4 0 0 1 0 2L5.4 13.2z', person_remove: 'M2.5 4.5h11M6.3 4.5V2.8h3.4v1.7M4 4.5l.6 8.7h6.8l.6-8.7', person_restore: 'M3 8a5 5 0 1 1 1.6 3.7M3 3.8V8h4.2', person_tags: 'M1.5 2.5h6l7 7-5 5-7-7z', person_color: 'M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z' };
const actIcon = e => `<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="${KIND_ICON[e.kind === 'tick' ? (e.value ? 'on' : 'off') : e.kind] || KIND_ICON.on}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function dayLabel(ts) {
  const d = new Date(ts), n = new Date(), day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), diff = Math.round((day(n) - day(d)) / 86400000);
  return diff === 0 ? t('today') : diff === 1 ? t('yesterday') : d.toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', { weekday: 'long', day: '2-digit', month: '2-digit' });
}
function renderAct() {
  const rows = [...actLog].reverse(), loc = lang === 'de' ? 'de-DE' : 'en-GB'; let day = '';
  $('#actList').innerHTML = rows.length ? rows.map(e => {
    const d = dayLabel(e.ts), head = d !== day ? `<li class="act-day">${esc(d)}</li>` : ''; day = d;
    return `${head}<li class="act-row${actSeen.has(e.id) ? '' : ' new'}" style="--c:${actColor(e)}">${actIcon(e)}<span>${esc(actText(e))}${e.by === CID ? ` <em>(${t('you')})</em>` : ''}</span><time>${new Date(e.ts).toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })}</time></li>`;
  }).join('') + (actMore ? `<li class="act-more"><button type="button" class="solid" id="actMore">${t('actOlder')}</button></li>` : '') : `<li class="act-empty">${t('actEmpty')}</li>`;
  actSeen = new Set(rows.map(e => e.id));
}
const FEED_MS = 4500;
function feedDismiss(el) { clearTimeout(el.timer); if (el.classList.contains('out')) return; el.classList.add('out'); setTimeout(() => el.remove(), 300); }
// Every toast has a wall-clock deadline: browsers slow or pause timers in background tabs, so a sweep (timer + tab focus/visible) removes whatever is overdue
function feedSweep() { const now = Date.now(); for (const el of $('#feed').children) if (!el.classList.contains('out') && now >= el.until) { clearTimeout(el.timer); el.classList.add('out'); setTimeout(() => el.remove(), document.hidden ? 0 : 300); } }
setInterval(feedSweep, 1000); document.addEventListener('visibilitychange', feedSweep); addEventListener('focus', feedSweep);
function feedAdd(text, color) {
  const el = document.createElement('div'); el.className = 'fx'; el.style.setProperty('--c', color); el.innerHTML = '<i></i><span></span>'; el.querySelector('span').textContent = text;
  el.until = Date.now() + FEED_MS; el.timer = setTimeout(() => feedDismiss(el), FEED_MS);
  const box = $('#feed'); box.append(el); for (let live = [...box.children].filter(c => !c.classList.contains('out')); live.length > 6; live.shift()) feedDismiss(live[0]); // the oldest fade out; the six newest stay feedArm(el); return el;
}
function onActivity(e) {
  if (actLog.some(x => x.id === e.id)) return;
  actLog.push(e); if (actLog.length > 3000) actLog.shift(); if (!$('#act').hidden) renderAct();
  if (e.by === CID || (e.kind === 'tick' && hidden.has(e.player))) return; // not about my own doing, not about people I hid
  feedAdd(actText(e), actColor(e));
}
const closeAct = () => { $('#act').hidden = true; $('#actBtn').focus(); };
$('#actBtn').addEventListener('click', () => { actSeen = new Set(); renderAct(); $('#act').hidden = false; $('#actClose').focus(); });
$('#actClose').addEventListener('click', closeAct);
$('#actList').addEventListener('click', e => { if (e.target.closest('#actMore')) loadActivity(true); });
$('#act').addEventListener('click', e => { if (e.target === $('#act')) closeAct(); });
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
    if (e.type === 'people') return reloadPeople();
    if (e.type === 'activity') return onActivity(e.e);
    if (e.type === 'have') { const k = `${e.key}|${e.player}`; if (has(e.key, e.player) === e.value) return; /* echo of our own change */ if (e.value) D.state.have[k] = true; else delete D.state.have[k]; refresh(e.key, e.player); }
  };
}
async function resync() { // pick up anything missed while disconnected
  if (D?.role === 'member') loadActivity();
  try { const r = await fetch('/api/data'); if (r.ok) { D.state = (await r.json()).state; render(); } } catch {}
}
let toastTimer;
let toastUntil = 0;
function toast(msg) { const el = $('#toast'); el.textContent = msg; el.hidden = false; toastUntil = Date.now() + 4000; clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 4000); }
const toastSweep = () => { if (Date.now() >= toastUntil) $('#toast').hidden = true; };
setInterval(toastSweep, 1000); document.addEventListener('visibilitychange', toastSweep); addEventListener('focus', toastSweep);
function renderLive() { const el = $('#live'); el.classList.toggle('on', online); el.textContent = online ? t('live') : t('offline'); }

async function start() {
  $('#boot').hidden = false;
  try {
    const r = await fetch('/api/data');
    if (r.status === 401) return showLogin();
    D = await r.json();
    $('#login').hidden = true; $('#app').hidden = false;
    connect(); render();
    if (D.role === 'member') loadActivity();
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
  const day = d => new Date(d).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', { day: '2-digit', month: '2-digit' });
  return [s.number ? `<b class="no">#${String(s.number).padStart(3, '0')}</b>` : '', s.rarity ? `<b class="rar">${t('rarity')[s.rarity]}</b>` : '', s.cost ? `${t('cost')} ${s.cost}` : '', s.returning ? t('returning') : '', s.release ? `${t('from')} ${day(s.release)}` : '', s.leaves ? `${t('until')} ${day(s.leaves)}` : ''].filter(Boolean).map(x => `<span>${x}</span>`).join('');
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
  for (const [id, k] of [['#qrBtn', 'qr'], ['#actBtn', 'act']]) { $(id).title = t(k); $(id).setAttribute('aria-label', t(k)); } // icon-only buttons keep a name
  renderPpl(); qrCopyLabel();
  document.querySelectorAll('[data-lang]').forEach(b => { b.classList.toggle('on', b.dataset.lang === lang); b.setAttribute('aria-pressed', b.dataset.lang === lang); });
}

const syncTall = () => $('#ledger').classList.toggle('tall', $('#cols').offsetHeight > innerHeight / 3); // stacked header too big to pin
addEventListener('resize', syncTall);

// Everyone shown has every sprite of the active tab: a bar under the tabs, and a one-time celebration when it just happened (not on load, not when hiding people)
let allDone = false, celebrateNext = false, partyTimer;
function syncDone() {
  const players = shownPlayers(), scope = D.catalog.sprites.filter(inTab);
  const done = players.length > 0 && scope.length > 0 && scope.every(s => s.variants.every(v => players.every(p => has(`${s.id}:${v}`, p))));
  const total = scope.reduce((n, s) => n + s.variants.length, 0);
  $('#done').hidden = !done;
  if (done) { $('#done b').textContent = t('allDone'); $('#done span').textContent = `${t(tab)} ・ ${players.length} ${t('ppl')} ・ ${total} / ${total}`; }
  if (done && !allDone && celebrateNext) celebrate(players);
  allDone = done; celebrateNext = false;
}
function celebrate(players) {
  const el = $('#party'), cols = [...players.map(colorOf), '#ffe500', '#ff9d00', '#ffffff'];
  el.innerHTML = `<div class="party-t"><b>${esc(t('allDone'))}</b><span>${esc(t('allDoneSub'))}</span></div>` +
    Array.from({ length: 70 }, (_, i) => `<i style="--x:${(Math.random() * 100).toFixed(1)}vw;--d:${(Math.random() * 1.2).toFixed(2)}s;--s:${6 + Math.floor(Math.random() * 8)}px;--r:${Math.round(Math.random() * 720 - 360)}deg;--c:${cols[i % cols.length]}"></i>`).join('');
  el.hidden = false; clearTimeout(partyTimer); partyTimer = setTimeout(() => { el.hidden = true; el.innerHTML = ''; }, 4800);
}

let lastCols = null; const freshNames = new Set();
// progress follows the active tab only
function renderCols() {
  const { sprites } = D.catalog, players = shownPlayers();
  document.documentElement.style.setProperty('--n', players.length); // number of player columns, drives the layout
  $('#ledger').classList.toggle('many', players.length > 4); // many players: tick marks wrap in grid view
  $('#ledger').classList.toggle('dense', players.length > 8); // very many: names run vertically in the list header
  syncTall();
  const visitor = D.role === 'visitor';
  document.documentElement.classList.toggle('view-only', visitor); $('#roBadge').hidden = !visitor; $('#qrBtn').hidden = visitor; $('#actBtn').hidden = visitor;
  const scope = sprites.filter(inTab);
  const total = scope.reduce((n, s) => n + s.variants.length, 0);
  $('#cols').innerHTML = '<div></div>' + players.map((p, i) => {
    const n = scope.reduce((a, s) => a + s.variants.filter(v => has(`${s.id}:${v}`, p)).length, 0);
    return `<div class="pl" style="--c:${colorOf(p)}"><b>${esc(p)}</b>${D.catalog.tags?.[p] ? `<div class="tags">${D.catalog.tags[p].map(x => `<em>${esc(x)}</em>`).join('')}</div>` : ''}<span>${n} / ${total}</span><i style="--w:${total ? (100 * n / total).toFixed(1) : 0}%"></i></div>`;
  }).join('');
  const prev = lastCols; lastCols = players.slice(); // columns that just appeared (new person, restored, shown again) or whose colour/labels changed slide in
  $('#cols').querySelectorAll('.pl').forEach((el, i) => { if (freshNames.has(players[i]) || (prev && !prev.includes(players[i]))) el.classList.add('fresh'); });
  freshNames.clear();
  syncDone();
}

// One box changed: update just that box, its card, the Complete mark and the counters, so pictures are never rebuilt.
// With an active filter the list itself may change, so that case still re-renders.
function refresh(key, player) {
  celebrateNext = true; // consumed by renderCols below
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

function render(animate = false) { // everything, e.g. after a language change or a resync
  applyStaticText();
  if (!D) return;
  renderLive(); renderBar(); renderDropdown(); renderCols(); renderBoard(animate);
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
      return `<div class="tile ${all ? 'all' : ''}">${pic(s, v)}<div class="tl" title="${esc(vl)}">${esc((v === 'infinite' || v === 'frozen') ? vl.split(' (')[0] : vl)}</div><div class="marks">${players.map((p, i) =>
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
  const undo = (msg = true) => { if (value) delete D.state.have[k]; else D.state.have[k] = true; refresh(key, player); if (msg) toast(t('saveFail')); };
  post('/api/have', { key, player, value }).then(async r => {
    if (r.status === 429) { const s = Number((await r.json().catch(() => ({}))).retryAfter) || 15; undo(false); return toast(t('slow')(s)); } // too many ticks too fast: the box goes back, with a short pause
    if (!r.ok && r.status !== 401) undo();
  }, undo);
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
const DIALOGS = ['#pe', '#tr', '#help', '#act', '#ppl', '#qr']; // topmost first
const dialogOpen = () => DIALOGS.some(s => !$(s).hidden);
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
  else if (e.key === 'a' && $('#actBtn').offsetParent) go('#actBtn');
  else if (e.key === '?') go('#helpBtn');
  else if (e.key === 'q' && $('#qrBtn').offsetParent) go('#qrBtn');
  else if (e.key === 't') scrollTo({ top: 0, behavior: 'smooth' });
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  $('#party').hidden = true;
  if (!$('#pe').hidden) return $('#peSure').hidden ? closePe() : peBack();
  if (!$('#tr').hidden) closeTr(); else if (!$('#help').hidden) closeHelp(); else if (!$('#act').hidden) closeAct(); else if (!$('#ppl').hidden) closePpl(); else if (!$('#qr').hidden) closeQr(); else if (ddOpen) { ddOpen = false; renderDropdown(); $('#filter .dd-btn').focus(); }
});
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
  const dlg = DIALOGS.map($).find(d => !d.hidden);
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
  } else if (a.closest?.('#peSwatches') && e.key !== 'ArrowUp' && e.key !== 'ArrowDown') { // colour swatches: left/right pick the neighbour
    const sw = [...a.parentElement.children], to = sw[sw.indexOf(a) + arrow];
    if (to) { to.click(); e.preventDefault(); }
  } else if (a.closest?.('.dd-list')) { // up/down move through the filter options
    const o = [...a.parentElement.querySelectorAll('button')], to = o[o.indexOf(a) + arrow];
    if (to) { to.focus(); e.preventDefault(); }
  } else if (a.matches?.('.dd-btn') && e.key === 'ArrowDown') { a.click(); e.preventDefault(); }
});

// On a phone the Keys button only shows once a hardware keyboard is seen (Tab, Esc, arrows, or a key outside a text field; on-screen keyboards do not send those)
document.addEventListener('keydown', e => {
  if (document.documentElement.classList.contains('has-kbd') || !e.key || e.key === 'Unidentified') return;
  if (['Tab', 'Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) || !e.target.closest?.('input, textarea, select')) document.documentElement.classList.add('has-kbd');
}, true);

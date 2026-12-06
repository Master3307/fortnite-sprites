// Serverless mode: answers the page's /api calls from localStorage, so the tracker needs no server and no login.
(() => {
  const realFetch = window.fetch.bind(window);
  const K = { state: 'sprites.v1.state', people: 'sprites.v1.people', hello: 'sprites.v1.hello' };
  const NAME_OK = /^[\p{L}\p{N} _.\-()&']{1,30}$/u, HEX = /^#[0-9a-f]{6}$/i, MAX = 100, REPO = 'https://github.com/Master3307/fortnite-sprites', ART = 'https://fortnite.master3307.org';
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const people = () => { const p = read(K.people, null); return p?.players?.length ? { players: p.players, colors: p.colors || {}, tags: p.tags || {}, trash: p.trash || [] } : { players: ['Me'], colors: {}, tags: {}, trash: [] }; };
  const state = () => { const s = read(K.state, {}); return { rev: s.rev || 0, have: s.have || {} }; };
  const playerOf = k => k.slice(k.lastIndexOf('|') + 1);
  let iconsP; const icons = () => iconsP ||= realFetch(ART + '/icons.json').then(r => r.ok ? r.json() : {}).then(m => Object.fromEntries(Object.entries(m).map(([k, u]) => [k, ART + u]))).catch(() => ({})); // art is asked from the author's server; without it the letters stay
  let spritesP; const sprites = () => spritesP ||= realFetch('/sprites.json').then(r => r.json());

  // tabs of the same browser stay in sync, like the live sync of the server version
  const chan = window.BroadcastChannel ? new BroadcastChannel('sprites.v1') : null, listeners = new Set();
  const emit = ev => { listeners.forEach(f => f(ev)); chan?.postMessage(ev); };
  if (chan) chan.onmessage = m => listeners.forEach(f => f(m.data));
  window.EventSource = class { constructor() { this._f = ev => this.onmessage?.({ data: JSON.stringify(ev) }); listeners.add(this._f); setTimeout(() => this.onopen?.(), 0); } close() { listeners.delete(this._f); } };

  // colours generated from the name, as on the server
  const hsl = (hue, s = 0.72, l = 0.62) => { const f = n => { const k = (n + hue / 30) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return '#' + [f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join(''); };
  function catalog(p, S) {
    const colors = {}, used = new Set();
    for (const n of p.players) if (HEX.test(p.colors[n] || '')) { colors[n] = p.colors[n].toLowerCase(); used.add(colors[n]); }
    for (const n of p.players) if (!colors[n]) { let h = 2166136261; for (const ch of n) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0; let hue = h % 360, hex; while (used.has(hex = hsl(hue))) hue = (hue + 11) % 360; colors[n] = hex; used.add(hex); }
    return { ...S, players: [...p.players], tags: Object.fromEntries(p.players.filter(n => p.tags[n]?.length).map(n => [n, p.tags[n]])), colors };
  }
  const cleanTags = t => Array.isArray(t) && t.length <= 50 && t.every(x => typeof x === 'string' && x.trim() && x.trim().length <= 500) ? t.map(x => x.trim()) : null;

  function change(b, p, st, cat) { // same rules as the server; returns an error code or null
    const name = typeof b.name === 'string' ? b.name.trim() : '', low = x => x.toLowerCase();
    if (b.action === 'add') {
      if (!NAME_OK.test(name)) return 'bad_name'; if (p.players.length >= MAX) return 'full';
      if (p.trash.some(x => low(x.name) === low(name))) return 'in_trash'; if (p.players.some(x => low(x) === low(name))) return 'exists';
      if (b.color != null && !HEX.test(b.color)) return 'bad_color';
      const tags = b.tags === undefined ? [] : cleanTags(b.tags); if (!tags) return 'bad_tags';
      p.players.push(name); if (b.color) p.colors[name] = b.color.toLowerCase(); if (tags.length) p.tags[name] = tags;
    } else if (b.action === 'edit') {
      if (!p.players.includes(name)) return 'not_found';
      if ('color' in b && b.color != null && !HEX.test(b.color)) return 'bad_color';
      const tags = 'tags' in b ? cleanTags(b.tags) : undefined; if (tags === null) return 'bad_tags';
      const to = typeof b.newName === 'string' && b.newName.trim() ? b.newName.trim() : name;
      if (to !== name) {
        if (!NAME_OK.test(to)) return 'bad_name';
        const other = x => x !== name && low(x) === low(to);
        if (p.players.some(other) || p.trash.some(x => low(x.name) === low(to)) || Object.keys(st.have).some(k => other(playerOf(k)))) return 'exists';
        p.players = p.players.map(x => x === name ? to : x);
        for (const m of [p.colors, p.tags]) if (name in m) { m[to] = m[name]; delete m[name]; }
        for (const k of Object.keys(st.have)) if (playerOf(k) === name) { st.have[k.slice(0, k.lastIndexOf('|') + 1) + to] = true; delete st.have[k]; } // progress moves with the name
        st.rev++; st.renamed = true;
      }
      if ('color' in b) { if (b.color == null) delete p.colors[to]; else p.colors[to] = b.color.toLowerCase(); }
      if (tags) { if (tags.length) p.tags[to] = tags; else delete p.tags[to]; }
    } else if (b.action === 'remove') {
      if (b.confirm !== true) return 'confirm_required'; if (!p.players.includes(name)) return 'not_found'; if (p.players.length === 1) return 'last_player';
      p.trash.push({ name, color: cat.colors[name], tags: p.tags[name] || [], removedAt: new Date().toISOString() }); // their ticks stay in the state
      p.players = p.players.filter(x => x !== name); delete p.colors[name]; delete p.tags[name];
    } else if (b.action === 'restore') {
      const i = p.trash.findIndex(x => x.name === name); if (i < 0) return 'not_found'; if (p.players.length >= MAX) return 'full';
      const [e] = p.trash.splice(i, 1); p.players.push(e.name); if (HEX.test(e.color)) p.colors[e.name] = e.color; if (e.tags?.length) p.tags[e.name] = e.tags;
    } else return 'bad_request';
    return null;
  }

  const reply = (code, body) => new Response(JSON.stringify(body), { status: code, headers: { 'content-type': 'application/json' } });
  async function route(path, method, raw) {
    const b = raw ? JSON.parse(raw) : {}, S = await sprites(), p = people(), st = state(), cat = catalog(p, S);
    const KEYS = new Set(S.sprites.flatMap(s => s.variants.map(v => `${s.id}:${v}`)));
    if (path === '/api/data') return reply(200, { role: 'member', catalog: cat, icons: await icons(), trash: p.trash, state: { rev: st.rev, have: Object.fromEntries(Object.entries(st.have).filter(([k]) => p.players.includes(playerOf(k)))) } });
    if (path === '/api/activity') return reply(200, { activity: [], more: false, total: 0 });
    if (path === '/api/login' || path === '/api/logout') return reply(200, { ok: true, role: 'member' });
    if (method !== 'POST') return reply(404, { error: 'not_found' });
    try {
      if (path === '/api/have') {
        if (!KEYS.has(b.key) || !p.players.includes(b.player) || typeof b.value !== 'boolean') return reply(400, { error: 'bad_request' });
        const k = `${b.key}|${b.player}`; if (b.value) st.have[k] = true; else delete st.have[k]; st.rev++; write(K.state, st);
        emit({ type: 'have', key: b.key, player: b.player, value: b.value, rev: st.rev }); return reply(200, { ok: true, rev: st.rev });
      }
      if (path === '/api/people') {
        const err = change(b, p, st, cat); if (err) return reply(err === 'not_found' ? 404 : ['exists', 'in_trash'].includes(err) ? 409 : 400, { error: err });
        if (st.renamed) { localStorage.setItem(K.state + '.before-rename', localStorage.getItem(K.state) || '{}'); delete st.renamed; write(K.state, st); }
        write(K.people, { players: p.players, colors: p.colors, tags: p.tags, trash: p.trash }); emit({ type: 'people' }); return reply(200, { ok: true });
      }
    } catch { return reply(500, { error: 'save_failed' }); } // storage full or blocked
    return reply(404, { error: 'not_found' });
  }
  window.fetch = (input, init = {}) => {
    const u = new URL(typeof input === 'string' ? input : input.url, location.href);
    return u.origin === location.origin && u.pathname.startsWith('/api/') ? route(u.pathname, (init.method || 'GET').toUpperCase(), init.body) : realFetch(input, init);
  };

  // texts that differ without a server
  const T = {
    de: { note: 'Alles bleibt in diesem Browser. Mach ab und zu ein Backup.', exp: 'Backup speichern', imp: 'Backup laden', host: 'Selbst hosten', src: 'Quellcode', legal: 'Inoffizielles Fan-Tool, nicht mit Epic Games verbunden. Fortnite und Infinite Sprites sind Marken von Epic Games.', hi: 'Willkommen! Hak ab, welche Sprites du hast. Freunde fügst du unter „Personen“ hinzu. Alles bleibt nur in diesem Browser, keine Anmeldung nötig.', ok: 'Verstanden', ask: 'Die Daten dieses Browsers durch das Backup ersetzen?', bad: 'Diese Datei ist kein gültiges Backup.' },
    en: { note: 'Everything stays in this browser. Export a backup now and then.', exp: 'Export backup', imp: 'Import backup', host: 'Self-host it', src: 'Source code', legal: 'Unofficial fan tool, not affiliated with Epic Games. Fortnite and Infinite Sprites are trademarks of Epic Games.', hi: 'Welcome! Tick the Sprites you own. Add friends under “People”. Everything stays in this browser only, no login needed.', ok: 'Got it', ask: 'Replace this browser’s data with the backup?', bad: 'That file is not a valid backup.' },
  };
  window.SPRITES_LOCAL = { tweak(I) {
    I.de.foot = 'Sprites heißen im deutschen Spiel „Geister“.'; I.en.foot = 'In the German game, Sprites are called “Geister”.';
    for (const l of ['de', 'en']) I[l].keys = I[l].keys.filter(([k]) => k !== 'q' && k !== 'a');
  } };
  const tx = () => T[document.documentElement.lang === 'en' ? 'en' : 'de'];
  function backup() { return { app: 'infinite-sprite-tracker', version: 1, exportedAt: new Date().toISOString(), people: people(), state: state() }; }
  function tools() {
    const app = document.getElementById('app'); if (!app || document.getElementById('local')) return;
    const box = document.createElement('div'); box.id = 'local'; box.className = 'local-tools';
    box.innerHTML = '<p data-k="note"></p><div class="row"><button type="button" class="link" data-k="exp"></button><label class="link" tabindex="0"><span data-k="imp"></span><input type="file" accept="application/json,.json" hidden></label><a class="link" data-k="host" href="' + REPO + '#self-hosting"></a><a class="link" data-k="src" href="' + REPO + '"></a></div><p class="legal" data-k="legal"></p>';
    app.appendChild(box);
    box.querySelector('[data-k=exp]').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(backup(), null, 1)], { type: 'application/json' })); a.download = `sprite-tracker-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(a.href); };
    box.querySelector('input').onchange = async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      try {
        const j = JSON.parse(await f.text()), pl = j.people?.players;
        if (j.app !== 'infinite-sprite-tracker' || !Array.isArray(pl) || !pl.length || pl.length > MAX || !pl.every(n => NAME_OK.test(n)) || typeof j.state?.have !== 'object') throw 0;
        if (!confirm(tx().ask)) return;
        localStorage.setItem('sprites.v1.before-import', JSON.stringify(backup()));
        write(K.people, { players: pl, colors: j.people.colors || {}, tags: j.people.tags || {}, trash: j.people.trash || [] }); write(K.state, { rev: j.state.rev || 0, have: j.state.have }); location.reload();
      } catch { alert(tx().bad); }
    };
    if (!localStorage.getItem(K.hello)) {
      const w = document.createElement('div'); w.className = 'welcome'; w.innerHTML = '<span data-k="hi"></span><button type="button" class="solid" data-k="ok"></button>';
      app.querySelector('.top').after(w); w.querySelector('button').onclick = () => { localStorage.setItem(K.hello, '1'); w.remove(); };
    }
    const paint = () => document.querySelectorAll('#local [data-k], .welcome [data-k]').forEach(el => { el.textContent = tx()[el.dataset.k]; });
    paint(); new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }
  const appEl = document.getElementById('app'); // the page unhides it once it has loaded
  new MutationObserver((_, o) => { if (!appEl.hidden) { tools(); o.disconnect(); } }).observe(appEl, { attributes: true, attributeFilter: ['hidden'] });
})();

// Builds the public, serverless site into docs/ (GitHub Pages: sprites.master3307.org). `node pages/build.mjs --check` fails if docs/ is stale.
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), SITE = 'https://sprites.master3307.org';
const out = process.argv.includes('--check') ? join(ROOT, 'node_modules/.pages-check') : join(ROOT, 'docs');
rmSync(out, { recursive: true, force: true }); mkdirSync(join(out, 'fonts'), { recursive: true });
const put = (to, from) => cpSync(join(ROOT, from), join(out, to));
for (const f of ['app.js', 'style.css', 'favicon.svg', 'favicon.ico', 'apple-touch-icon.png']) put(f, `public/${f}`);
for (const f of readdirSync(join(ROOT, 'public/fonts'))) put(`fonts/${f}`, `public/fonts/${f}`);
put('local-api.js', 'pages/local-api.js'); put('local.css', 'pages/local.css'); put('sprites.json', 'sprites.json');
for (const f of readdirSync(join(ROOT, 'pages/assets'))) put(f, `pages/assets/${f}`);

const sprites = JSON.parse(readFileSync(join(ROOT, 'sprites.json'), 'utf8')).sprites;
const hash = f => createHash('sha1').update(readFileSync(join(out, f))).digest('hex').slice(0, 8); // cache busting
const desc = 'Free Fortnite Infinite Sprites tracker: tick which Sprite variants you and your friends own. No login, no server, your data stays in your browser. Open source, self-hostable. German and English.';
const title = 'Infinite Sprite Tracker – free Fortnite Sprites collection tracker';
const ld = { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Infinite Sprite Tracker', url: `${SITE}/`, description: desc, applicationCategory: 'GameApplication', operatingSystem: 'Any', inLanguage: ['en', 'de'], isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }, image: `${SITE}/og-image.png`, codeRepository: 'https://github.com/Master3307/fortnite-sprites' };
let html = readFileSync(join(ROOT, 'public/index.html'), 'utf8')
  .replace('<html lang="de">', '<html lang="de" class="local">')
  .replace(/<title>.*<\/title>/, `<title>${title}</title>
<meta name="description" content="${desc}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${SITE}/">
<link rel="alternate" hreflang="en" href="${SITE}/"><link rel="alternate" hreflang="de" href="${SITE}/"><link rel="alternate" hreflang="x-default" href="${SITE}/">
<meta name="theme-color" content="#0a1238">
<meta property="og:type" content="website"><meta property="og:locale" content="en_US"><meta property="og:locale:alternate" content="de_DE"><meta property="og:image:type" content="image/png"><meta property="og:image:secure_url" content="${SITE}/og-image.png"><meta property="og:site_name" content="Infinite Sprite Tracker"><meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:url" content="${SITE}/"><meta property="og:image" content="${SITE}/og-image.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Infinite Sprite Tracker: tick every Sprite you own">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${title}"><meta name="twitter:description" content="${desc}"><meta name="twitter:image" content="${SITE}/og-image.png"><meta name="twitter:image:alt" content="Infinite Sprite Tracker: tick every Sprite you own"><meta name="application-name" content="Infinite Sprite Tracker"><meta name="apple-mobile-web-app-title" content="Sprite Tracker"><link rel="manifest" href="/site.webmanifest">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data: https://fortnite.master3307.org; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self' https://fortnite.master3307.org; base-uri 'none'; form-action 'none'">
<script type="application/ld+json">${JSON.stringify(ld)}</script>`)
  .replace('<link rel="stylesheet" href="/style.css">', `<link rel="stylesheet" href="/style.css?v=${hash('style.css')}"><link rel="stylesheet" href="/local.css?v=${hash('local.css')}">`)
  .replace('<script src="/qrcode.js"></script>\n', `<script src="/local-api.js?v=${hash('local-api.js')}"></script>\n`)
  .replace('<script type="module" src="/app.js"></script>', `<script type="module" src="/app.js?v=${hash('app.js')}"></script>`)
  // text for search engines and no-JS visitors (the app itself is drawn by script)
  .replace('<div id="boot"', `<div class="sr-only"><h1>Infinite Sprite Tracker</h1><p>${desc}</p><h2>Sprites</h2><ul>${sprites.map(s => `<li>${s.name} (${s.nameDe})${s.rarity ? ', ' + s.rarity : ''}: ${s.variants.length} variants</li>`).join('')}</ul><p><a href="https://github.com/Master3307/fortnite-sprites">Source code and self-hosting guide on GitHub</a></p></div>
<noscript><p style="padding:24px;color:#fff">Infinite Sprite Tracker needs JavaScript. ${desc}</p></noscript>
<div id="boot"`);
writeFileSync(join(out, 'index.html'), html);
writeFileSync(join(out, 'site.webmanifest'), JSON.stringify({ name: 'Infinite Sprite Tracker', short_name: 'Sprites', start_url: '/', display: 'standalone', background_color: '#0a1238', theme_color: '#0a1238', icons: [{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' }, { src: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }] }));
writeFileSync(join(out, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
writeFileSync(join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${SITE}/</loc><changefreq>monthly</changefreq><priority>1.0</priority></url></urlset>\n`);
writeFileSync(join(out, 'CNAME'), 'sprites.master3307.org\n'); writeFileSync(join(out, '.nojekyll'), '');

if (process.argv.includes('--check')) {
  try { execSync(`diff -r "${out}" "${join(ROOT, 'docs')}"`, { stdio: 'pipe' }); console.log('docs/ is up to date'); }
  catch (e) { console.error('docs/ is stale: run node pages/build.mjs\n' + String(e.stdout).slice(0, 400)); process.exit(1); }
  finally { rmSync(out, { recursive: true, force: true }); }
}

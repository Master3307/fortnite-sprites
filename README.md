<p align="center"><img src="pages/assets/og-image.png" alt="Infinite Sprite Tracker" width="640"></p>

<h1 align="center">Infinite Sprite Tracker</h1>

<p align="center"><b>Tick every Fortnite Infinite Sprite you and your friends own.</b><br>
Free, open source, no dependencies. German and English.</p>

<p align="center"><a href="https://sprites.master3307.org"><b>Open the app</b></a> ・ <a href="#self-hosting">Self-host it</a> ・ <a href="#features">Features</a></p>

Sprites are called "Geister" in the German game; the app shows both names (e.g. Banane / Peeky Peely). Unofficial fan tool, not affiliated with Epic Games. Fortnite and Infinite Sprites are trademarks of Epic Games.

## Two ways to use it

| | **Public version** | **Your own server** |
|---|---|---|
| Where | [sprites.master3307.org](https://sprites.master3307.org) | you host it (below) |
| Login | none | one shared password (plus an optional read-only one) |
| Data | in your browser only (localStorage), with backup export/import | on the server, shared by everyone, live sync |
| Good for | trying it, tracking for yourself | a group of friends on one shared list |

## Self-hosting

Pick the easiest one for you.

**1. Docker (recommended)**

```sh
git clone https://github.com/Master3307/fortnite-sprites && cd fortnite-sprites
# set your password in docker-compose.yml (SPRITES_PASSWORD), then:
docker compose up -d
```

Open http://localhost:3000. Your players, ticks and backups live in the `sprites-data` volume. On first start the player list is created from `data/people.example.json`; add and rename people in the app (People menu).

**2. Node (>= 22, nothing to install)**

```sh
git clone https://github.com/Master3307/fortnite-sprites && cd fortnite-sprites
cp .env.example .env                              # set SPRITES_PASSWORD
cp data/people.example.json data/people.json      # your players (edit later in the app)
node --env-file=.env server.js                    # or: pnpm start
```

**3. Static, no server at all.** Copy the `docs/` folder to any static host (GitHub Pages, Netlify, nginx). It is the public version: login-free, data stays per browser.

**Going online:** put the server behind HTTPS (Caddy, nginx or a Cloudflare Tunnel) and set `TRUST_PROXY=1`. Back up the data folder (or the Docker volume).

**Sprite pictures** are Epic's art and are not in this repo. Without them the app shows coloured letters. Drop your own files into `public/icons/` as `<sprite>__<variant>.webp` (e.g. `nox__outoftime.webp`). To show them on a separately hosted public build, list that site in `SPRITES_ART_ORIGINS`.

### Settings

| Variable | Default | Meaning |
|---|---|---|
| `SPRITES_PASSWORD` | required | the shared password; changing it logs everyone out |
| `SPRITES_VISITOR_PASSWORD` | unset | optional second password for read-only visitors: they see the Sprites but cannot tick anything and never receive the labels. Must differ from `SPRITES_PASSWORD` |
| `PORT` / `HOST` | `3000` / `127.0.0.1` | use `HOST=0.0.0.0` to expose it directly |
| `DATA_DIR` | `./data` | where `state.json`, the backups and the session secret live |
| `TRUST_PROXY` | `0` | set `1` behind an HTTPS reverse proxy (Secure cookie, client IP for login rate limit) |
| `SPRITES_ART_ORIGINS` | unset | comma list of sites (e.g. `https://sprites.master3307.org`) that may load the icons from this server |

## Features

- Grid and list views, search, filters, tabs for new and returning Sprites, progress per player, a celebration when everyone has everything.
- Live sync for everyone (server version), with toasts and a 7-day activity log.
- Add, edit, rename and remove people with colours and labels; removed people go to a trash and their ticks are never deleted.
- Works on phones (tap sizes, share sheet), and fully with the keyboard.
- QR login for the group (server version), rate limiting, atomic saves with daily backups.

## Data

- `data/people.json` (**required**, server only, gitignored): who plays (any number), their colours as `#rrggbb` (missing ones are generated from the player's name, so they stay the same) and their label chips (any number, any length; they are never cut off, long ones wrap), `{"players": ["A", "B"], "colors": {"A": "#a98be3"}, "tags": {"A": ["Label"]}}`. Copy `data/people.example.json` to start. Player names are the keys of the saved state, so do not rename them after people have ticked boxes. The server refuses to start without this file. If `data/people-temp.json` exists (same format), it is used instead, handy for trying another line-up; delete it and restart to go back.
- `sprites.json`: the Sprites. Each Sprite has `id`, `name`, `nameDe`, `release`, `hue`, `accent`, `variants`, `ability` and `how` (where to find it, en/de), plus optional `number` (the in-game `#`), `rarity` (`rare`, `epic`, `legendary`, `mythic`), `cost`, `returning` and `leaves` (the day it leaves the game, shown as "until"). Edit it to add Sprites or variants, then restart.
- `data/state.json`: who has what (gitignored). Every save also keeps `state.json.bak` (the previous write) and one dated copy per day, `state.json.YYYY-MM-DD`, for the last 14 days. `data/secret` signs sessions. Back the folder up.
- `public/icons/<sprite>__<variant>.webp`: variant icons, e.g. `nox__outoftime.webp`. Missing icons fall back to a colored letter. The shipped icons were fetched from mcdev.tv for personal use; they are Epic's art and are **not committed** (gitignored). Drop your own files in with the same names.

## QR login

The **QR login** button (top right) shows one permanent QR code for the group. With a visitor password set, a Members / Visitors switch in the dialog shows the visitor code too (visitors themselves never see the button). It holds `/#pw=<password>`. The part after `#` never reaches the server or its logs; the page logs in with it through the normal login and removes it from the address bar. The code never expires and contains the real password, so share it only with the group. Changing `SPRITES_PASSWORD` makes old codes stop working. `public/qrcode.js` is the MIT-licensed [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 1.4.4, unchanged.

## Notes

- Sprites are sorted by `number`; Sprites without a number come last. Variants of one Sprite share its number (Nox and Nox Infinite are both #070).
- Variants and German names follow mcdev.tv (Infinite Season 1, v44.10). Rarity is only set where sources agree.
- The page URLs of `app.js` and `style.css` get a `?v=` build tag that changes on every restart, so a deploy is never hidden by a proxy cache.

## Keyboard shortcuts

`/` search, `Esc` leave search, `v` list/grid, `1` `2` `3` tabs, `l` language, `p` people menu (hide players in this browser), `q` QR login, `t` back to top, `?` help. Arrow keys move between the boxes, tabs and filter options, Space ticks a box, and Tab stays inside an open window. A skip link jumps past the header. They are off while typing or while a menu is open.

## People menu

Members open **People** in the header: hide people in this browser, or (with the pencil, **Add person** and **Trash**) add, edit and rename people, pick colours and labels, and move people to the trash. Changes are saved to the active people file (`data/people.json`, or `data/people-temp.json` while that exists) with a `.bak` and a dated copy. Renaming moves all ticks to the new name (a `state.json.before-rename-*` copy is kept first). Removed people go to the trash with their colour and labels; their ticks are never deleted, the trash cannot be emptied, and **Restore** brings everything back. Visitors cannot change people.

## Activity

Members see small toasts for what others do (sign-ins and sign-outs, ticks, label/name/colour changes, removed or restored people) and an **Activity** log window (icon in the header, key `a`). Every change is its own toast and they stack (the six newest stay on screen); your own actions never toast you. Visitors get neither. The log lives in `data/activity.json` and entries older than 7 days are deleted automatically. The server only knows roles, so entries say "a member" or "a visitor", not who.

## Rate limits

Ticks: 40 per 10 seconds per client address, then a 15 second cooldown (HTTP 429 with `Retry-After`; the page puts the box back and says so). People changes: 20 per minute, then 30 seconds. Tune with `SPRITES_TICK_LIMIT`, `SPRITES_TICK_WINDOW_MS`, `SPRITES_TICK_COOLDOWN_MS`, `SPRITES_PEOPLE_LIMIT`, `SPRITES_PEOPLE_COOLDOWN_MS`. Reading and logging in have their own limits.

On phones the QR window's image button is **Share** (the system share sheet gets the PNG); where the browser cannot share files it stays **Copy image**. **Copy link** works everywhere.

## Public version (GitHub Pages)

`docs/` is the serverless build, published at https://sprites.master3307.org. Build it with `node pages/build.mjs` and commit `docs/`; `node pages/build.mjs --check` fails if `docs/` is stale. Pages serves the `docs/` folder of `master`.

## Tests

`pnpm test` runs an end-to-end check in headless Chromium (needs `chromium`, and ImageMagick's `magick` and `zbarimg` for a few checks). It starts its own servers with temporary data folders, so it never touches your real data.

## License and credits

`public/qrcode.js` is the MIT-licensed [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 1.4.4, unchanged. Variants and German names follow mcdev.tv (Infinite Season 1).

# Infinite Sprite Tracker

Shared tracker for the Fortnite Infinite Sprites ("Geister" in German). Three players (Master, evilhan, Justus) tick which Sprite variants they own. Changes sync live to everyone, behind one shared password. UI in German and English; Sprites show both names (e.g. Banane / Peeky Peely).

No runtime dependencies, just Node >= 22 and pnpm.

## Run

```sh
cp .env.example .env     # then set SPRITES_PASSWORD
pnpm start               # or: pnpm dev (restarts on file changes)
```

Open http://127.0.0.1:3000. Settings in `.env`:

| Variable | Default | Meaning |
|---|---|---|
| `SPRITES_PASSWORD` | required | the shared password; changing it logs everyone out |
| `SPRITES_VISITOR_PASSWORD` | unset | optional second password for read-only visitors: they see the Sprites but cannot tick anything and never receive the labels. Must differ from `SPRITES_PASSWORD` |
| `PORT` / `HOST` | `3000` / `127.0.0.1` | use `HOST=0.0.0.0` to expose it directly |
| `DATA_DIR` | `./data` | where `state.json`, the backups and the session secret live |
| `TRUST_PROXY` | `0` | set `1` behind an HTTPS reverse proxy (Secure cookie, client IP for login rate limit) |
| `SPRITES_ART_ORIGINS` | unset | comma list of sites (e.g. `https://sprites.master3307.org`) that may load the icons from this server |

Put it behind Caddy/nginx/Cloudflare Tunnel for HTTPS before exposing it to the internet.

## QR login

The **QR login** button (top right) shows one permanent QR code for the group. With a visitor password set, a Members / Visitors switch in the dialog shows the visitor code too (visitors themselves never see the button). It holds `/#pw=<password>`. The part after `#` never reaches the server or its logs; the page logs in with it through the normal login and removes it from the address bar. The code never expires and contains the real password, so share it only with the group. Changing `SPRITES_PASSWORD` makes old codes stop working. `public/qrcode.js` is the MIT-licensed [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 1.4.4, unchanged.

## Data

- `data/people.json` (**required**, server only, gitignored): who plays (any number), their colours as `#rrggbb` (missing ones are generated from the player's name, so they stay the same) and their label chips (any number, any length; they are never cut off, long ones wrap), `{"players": ["A", "B"], "colors": {"A": "#a98be3"}, "tags": {"A": ["Label"]}}`. Copy `data/people.example.json` to start. Player names are the keys of the saved state, so do not rename them after people have ticked boxes. The server refuses to start without this file. If `data/people-temp.json` exists (same format), it is used instead, handy for trying another line-up; delete it and restart to go back.
- `sprites.json`: the Sprites. Each Sprite has `id`, `name`, `nameDe`, `release`, `hue`, `accent`, `variants`, `ability` and `how` (where to find it, en/de), plus optional `number` (the in-game `#`), `rarity` (`rare`, `epic`, `legendary`, `mythic`), `cost` and `returning`. Edit it to add Sprites or variants, then restart.
- `data/state.json`: who has what (gitignored). Every save also keeps `state.json.bak` (the previous write) and one dated copy per day, `state.json.YYYY-MM-DD`, for the last 14 days. `data/secret` signs sessions. Back the folder up.
- `public/icons/<sprite>__<variant>.webp`: variant icons, e.g. `nox__outoftime.webp`. Missing icons fall back to a colored letter. The shipped icons were fetched from mcdev.tv for personal use; they are Epic's art and are **not committed** (gitignored). Drop your own files in with the same names.

## Tests

`pnpm test` runs an end-to-end check in headless Chromium (needs `chromium`, and ImageMagick's `magick` for one pixel check). It starts its own server on port 3998 with a temporary `DATA_DIR`, so it never touches your real data.

## Notes

- Sprites are sorted by `number`; Sprites without a number come last. Variants of one Sprite share its number (Nox and Nox Infinite are both #070).
- Variants and German names follow mcdev.tv (Infinite Season 1, v44.00). Rarity is only set where sources agree.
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

`docs/` is a serverless build of the same app, published at https://sprites.master3307.org. No login: it keeps your players and ticks in the browser's localStorage (with backup export/import). Build it with `node pages/build.mjs` and commit `docs/`; `node pages/build.mjs --check` fails if `docs/` is stale. Pages serves the `docs/` folder of `master`.

## Self-hosting

Two ways:

- **Static, no server:** copy the `docs/` folder to any static host (Pages, Netlify, nginx). Data stays per browser.
- **Shared with friends (live sync, password):** run the Node server as described under [Run](#run), ideally behind HTTPS.

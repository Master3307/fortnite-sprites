# fortnite-sprites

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
| `PORT` / `HOST` | `3000` / `127.0.0.1` | use `HOST=0.0.0.0` to expose it directly |
| `TRUST_PROXY` | `0` | set `1` behind an HTTPS reverse proxy (Secure cookie, real client IP for login rate limit) |

Put it behind Caddy/nginx/Cloudflare Tunnel for HTTPS before exposing it to the internet.

## Data

- `sprites.json`: players, Sprites, variants, German/English names and abilities. Edit this to add Sprites or variants, then restart.
- `data/state.json`: who has what (gitignored, back this up). `data/secret` signs sessions.
- `public/icons/<sprite>__<variant>.webp`: variant icons, e.g. `nox__outoftime.webp`. Missing icons fall back to a colored letter. The shipped icons were fetched from mcdev.tv for personal use; they are Epic's art and are **not committed** (gitignored). Drop your own files in with the same names.

## Notes

- The `#` field per Sprite is free text: in-game numbers repeat per Sprite family, so they are not used as IDs.
- Variants and German names follow mcdev.tv (Infinite Season 1, v44.00). Nox's "Out of Time" variant is included there. Rarity is left out because sources disagree.

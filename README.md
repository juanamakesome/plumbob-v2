# Plumbob Lineage (v2)

Free, open-source, local-first Sims 4 `.save` family tree and second-monitor companion.

Live app: **[plumboblineage.com](https://plumboblineage.com)**

- **100% client-side binary parsing**: DBPF v2.1 -> RefPack / raw-deflate -> zero-`eval` protobuf decoding in a Web Worker. Your `.save` file never leaves your browser.
- **No login wall, no subscriptions, installable offline PWA**: Works offline with a built-in Service Worker + IndexedDB, JSON backup, GEDCOM 5.5.1 export, and 1200x630 Dynasty Recap PNG export.
- **Blank Canvas / Manual Builder + Real `.save` Import**: Start a fresh tree from scratch (great for console players or storytellers) or drop in any PC/Mac `.save` file.
- **Built for real Sims 4 gameplay**: Pairing-group multi-partner layouts, *Life & Death* rebirth arcs, EA culling archival, MCCC autonomous filtering, "Since You Last Played" chronicles, Legacy Challenge checklists, custom `Ctrl+V` portrait cropping, and RNG rollers.
- **Optional Cloud Sync & Spoiler-Free Share Links**: Cloudflare Pages Functions + D1 backend with Discord/Google OAuth (PKCE + SHA-256 hashed `HttpOnly` session cookies) and server-side stripping of `hidden_spoiler` and `secret_in_lore` relationships on public links.

## Development

```bash
pnpm install
pnpm dev
pnpm typecheck
pnpm test
pnpm build
```

To run the optional local `.save` stress test against your own Sims 4 saves folder:

```bash
SIMS4_SAVES_DIR="/path/to/The Sims 4/saves" pnpm test
```

## Optional Cloud Deployment (Cloudflare Pages + D1)

Local mode works out of the box on any static host. To enable optional Cloud Sync and hosted public share links on Cloudflare Pages:

1. Create a D1 database and apply the schema:
   ```bash
   wrangler d1 create plumbob-lineage-db
   # Add the database_id to wrangler.toml under [[d1_databases]]
   wrangler d1 migrations apply plumbob-lineage-db --remote
   ```
2. Configure secrets in Cloudflare Pages (`Settings -> Environment variables`):
   - `APP_ORIGIN` (e.g. `https://plumboblineage.com`)
   - `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET` (callback: `https://plumboblineage.com/api/auth/discord/callback`)
   - `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (callback: `https://plumboblineage.com/api/auth/google/callback`)
   - `RESEND_API_KEY` (optional, enables the `/contact` form via Resend; defaults to `hello@plumboblineage.com`, overrideable with `CONTACT_TO_EMAIL` / `CONTACT_FROM_EMAIL`)
3. Deploy `dist/` + `functions/` via Cloudflare Pages Git integration or `wrangler pages deploy dist`.

## License & Disclaimer

Released under the [MIT License](LICENSE).

Fan-made community tool. Not affiliated with, endorsed by, or sponsored by Electronic Arts Inc. or Maxis. *The Sims* and *Plumbob* are trademarks of Electronic Arts Inc.

# Plumbob Lineage (v2)

Free, local-first Sims 4 `.save` family tree and second-monitor companion.

- **100% client-side binary parsing**: DBPF v2.1 -> RefPack / raw-deflate -> zero-`eval` protobuf decoding in a Web Worker. Your `.save` file never leaves your browser.
- **No login wall, no subscriptions, no trackers**: Works offline with IndexedDB, JSON backup, GEDCOM 5.5.1 export, and 1200x630 Dynasty Recap PNG export.
- **Built for real Sims 4 gameplay**: Pairing-group multi-partner layouts, *Life & Death* rebirth arcs, EA culling archival, MCCC autonomous filtering, "Since You Last Played" chronicles, Legacy Challenge checklists, and RNG rollers.
- **Optional Cloud Sync & Spoiler-Free Share Links**: Cloudflare Pages Functions + D1 backend with Discord/Google OAuth (PKCE + SHA-256 hashed `HttpOnly` session cookies) and server-side stripping of `hidden_spoiler` and `secret_in_lore` relationships on public links.

## Development

```bash
pnpm install
pnpm dev
pnpm typecheck
pnpm test
pnpm build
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

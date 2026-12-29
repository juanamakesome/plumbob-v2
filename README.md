# Plumbob Lineage (v2)

Free, local-first Sims 4 `.save` family tree & second-monitor companion.

- **100% client-side binary parsing**: DBPF v2.1 → RefPack / raw-deflate → zero-`eval` protobuf decoding in a Web Worker. Your `.save` file never leaves your browser.
- **No login wall, no subscriptions, no trackers**.
- **Built for real Sims 4 gameplay**: explicit multi-partner branch separation, *Life & Death* rebirth linking, save-purge-proof archival, MCCC autonomous branch filtering, and "Since You Last Played" chronicles.

## Development

```bash
pnpm install
pnpm dev
pnpm typecheck
pnpm test
pnpm build
```

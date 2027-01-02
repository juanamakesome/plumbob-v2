<div align="center">
  <a href="https://plumboblineage.com">
    <img src="public/favicon.svg" alt="Plumbob Lineage" width="76" height="76" />
  </a>

  <h1>Plumbob Lineage</h1>

  <p>
    <strong>Free, open-source, offline-capable Sims 4 <code>.save</code> family tree scrapbook &amp; second-monitor dynasty companion.</strong>
  </p>

  <p>
    <a href="https://plumboblineage.com">
      <img src="https://img.shields.io/badge/Launch%20App-plumboblineage.com-1aa566?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Launch App" />
    </a>
    <a href="https://plumboblineage.com/guide">
      <img src="https://img.shields.io/badge/User%20Guide-Read%20Docs-cca868?style=for-the-badge&logo=readthedocs&logoColor=090e0c" alt="User Guide" />
    </a>
    <a href="https://plumboblineage.com/changelog">
      <img src="https://img.shields.io/badge/Changelog-v2.2-15201c?style=for-the-badge&logoColor=f7f4ec" alt="Changelog" />
    </a>
    <a href="LICENSE">
      <img src="https://img.shields.io/badge/License-MIT-2d3a35?style=for-the-badge" alt="MIT License" />
    </a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Zero%20Uploads-100%25%20Client--Side-166534?style=flat-square" alt="Zero Uploads" />
    <img src="https://img.shields.io/badge/Works%20Offline-Installable%20PWA-166534?style=flat-square" alt="Works Offline PWA" />
    <img src="https://img.shields.io/badge/No%20Login-Free%20Forever-166534?style=flat-square" alt="No Login" />
    <img src="https://img.shields.io/badge/PC%20%E2%80%A2%20Mac%20%E2%80%A2%20Console-Blank%20Canvas%20%2B%20.save-cca868?style=flat-square" alt="PC, Mac & Console" />
  </p>

  <br />

  <a href="https://plumboblineage.com">
    <img src="docs/screenshots/workspace-tree.png" alt="Plumbob Lineage interactive family tree workspace" width="100%" />
  </a>
</div>

<br />

## For Sims 4 Players — Quick Start

You don't need to install anything, create an account, or touch code to use Plumbob Lineage:

1. **Open [plumboblineage.com](https://plumboblineage.com)** in your browser (desktop or mobile).
2. **Choose how to start:**
   - **PC / Mac players:** Drag and drop any `.save` file from `Documents/Electronic Arts/The Sims 4/saves/` straight onto the page. Your save is parsed 100% inside your browser — **it never leaves your computer**.
   - **Console players (PS4 / PS5 / Xbox) or storytellers:** Click **Start blank tree** to build your dynasty manually from a Founder Sim, adding partners, kids, parents, traits, portraits, and lore notes.
   - **Just browsing?** Click **Explore Ravencroft demo** to test everything in 1 click.

### Install Offline (Works Without Wi-Fi)
Plumbob Lineage is an **offline-first Progressive Web App (PWA)**. Once you open [plumboblineage.com](https://plumboblineage.com), every script, font, and the `.save` binary parser Web Worker is cached locally on your device:

- **Desktop (Chrome / Edge / Brave):** Click the **Install** icon in your browser's address bar to add Plumbob Lineage to your Desktop / Start Menu as a standalone offline app.
- **iPhone / iPad (Safari):** Tap **Share → Add to Home Screen**.
- **Android (Chrome):** Tap **Menu → Install app / Add to Home screen**.

---

## Highlights & Screenshots

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/blank-canvas.png" alt="Blank Canvas / Fresh Tree Builder" width="100%" />
      <p align="center"><strong>Blank Canvas / Fresh Tree Mode</strong><br /><sub>Build any legacy from scratch on PC, Mac, or mobile — no <code>.save</code> file required.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/companion-legacy.png" alt="Second-Monitor Companion and Legacy Tracker" width="100%" />
      <p align="center"><strong>Second-Monitor Legacy Companion</strong><br /><sub>Track 10-Gen Legacy, Not So Berry, Rags to Riches, Trait RNG rolls, and save diffs.</sub></p>
    </td>
  </tr>
</table>

### Built for Real Sims 4 Gameplay
- **Zero-upload binary `.save` parser** — Decodes Sims 4 DBPF v2.1 → RefPack / raw-deflate → zero-`eval` Protobuf inside a local Web Worker.
- **Read-first Simology Dossiers & Skills/Funds extraction** — Automatically extracts Sim skills (Lv 1–10), careers, aspirations, and household Simoleon funds (`§`) into an editorial character sheet with 1-click Edit mode and `Ctrl+Z` / `Ctrl+Shift+Z` undo/redo.
- **Multi-partner pairing hubs & *Life & Death* rebirth arcs** — Cleanly separates spouses, exes, and secret affairs into distinct hubs, plus renders soul reincarnation arcs across generations.
- **EA culling archival** — Re-import newer saves from the same slot and keep culled ghosts, portraits, and lore notes preserved instead of deleted.
- **`Ctrl+V` Screenshot Face Cropper** — Copy any Sims 4 screenshot, press `Ctrl+V` on a Sim's card, zoom/crop, and save locally as WebP in IndexedDB.
- **6 Heirloom & Accessible Themes** — *Heirloom Velvet*, *Ravenwood Midnight*, *Sulani Twilight*, *Cottage Parchment*, *Cobalt & Amber* (Okabe-Ito color-blind-safe), and *Blueprint Ivory*.
- **Exports & Spoiler-Free Sharing** — Export **Full Family Tree Poster PNGs**, **1200×630 Dynasty Recap PNG** cards, full `.plumbob.json` backups, standard **GEDCOM 5.5.1** `.ged` files, or optional cloud share links that strip `hidden_spoiler` and `secret_in_lore` relationships server-side.

---

## For Developers & Self-Hosting

Plumbob Lineage is built with **React 19**, **TypeScript**, **Tailwind CSS v4**, **Zustand**, **IndexedDB**, and **Vite** (zero external runtime tracking or ads).

### Local Development

```bash
git clone https://github.com/juanamakesome/plumbob-v2.git
cd plumbob-v2
pnpm install
pnpm dev
```

### Scripts

```bash
pnpm typecheck   # TypeScript strict check
pnpm test        # Run Vitest suite
pnpm build       # Production build + auto-generated offline sw.js precache manifest
```

To run the optional real `.save` stress test against your own Sims 4 saves folder:

```bash
SIMS4_SAVES_DIR="/path/to/The Sims 4/saves" pnpm test
```

### Optional Cloud Deployment (Cloudflare Pages + D1)

Local & offline mode works out of the box on any static host (`dist/`). To enable optional Cloud Sync, hosted public share links, and the `/contact` form on Cloudflare Pages:

1. Create a D1 database and apply the schema:
   ```bash
   wrangler d1 create plumbob-lineage-db
   # Add the database_id to wrangler.toml under [[d1_databases]]
   wrangler d1 migrations apply plumbob-lineage-db --remote
   ```
2. Configure environment secrets in Cloudflare Pages (**Settings → Environment variables**):
   - `APP_ORIGIN` (e.g. `https://plumboblineage.com`)
   - `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET` (callback: `https://plumboblineage.com/api/auth/discord/callback`)
   - `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (callback: `https://plumboblineage.com/api/auth/google/callback`)
   - `RESEND_API_KEY` *(optional, enables `/contact` via Resend; defaults to `hello@plumboblineage.com`, overrideable with `CONTACT_TO_EMAIL` / `CONTACT_FROM_EMAIL`)*
3. Deploy `dist/` + `functions/` via Cloudflare Pages Git integration or `wrangler pages deploy dist`.

---

## Contributing & Feedback

Contributions are welcome! Especially helpful PRs:
- New pack lookup tables (`src/data/traits.json`, `careers.json`, `aspirations.json`, `occults.json`, `worlds.json`) when EA releases new Sims 4 packs.
- Layout improvements, accessibility tweaks, or new Legacy Challenge presets in `src/companion/challenges.ts`.

Found a bug or have a feature idea? [Open an Issue](https://github.com/juanamakesome/plumbob-v2/issues) or reach out via [plumboblineage.com/contact](https://plumboblineage.com/contact).

---

## License & Disclaimer

Released under the [MIT License](LICENSE).

*Fan-made community tool. Not affiliated with, endorsed by, or sponsored by Electronic Arts Inc. or Maxis. **The Sims** and **Plumbob** are trademarks of Electronic Arts Inc.*

// Shared route metadata used by both runtime SPA navigation (App.tsx)
// and build-time static SEO HTML generation (vite.config.ts).

export type PublicRoute =
  | "/"
  | "/guide"
  | "/changelog"
  | "/about"
  | "/contact"
  | "/privacy"
  | "/terms"
  | "/plum-tree-app-alternative"
  | "/sims-4-legacy-challenge-tracker";

export interface RouteMetaEntry {
  title: string;
  description: string;
}

export const SITE_ORIGIN = "https://plumboblineage.com";

export function normalizePathname(raw: string): string {
  const cleaned = raw.replace(/\/+$/, "");
  return cleaned === "" ? "/" : cleaned;
}

export const ROUTE_META: Record<PublicRoute, RouteMetaEntry> = {
  "/": {
    title: "Plumbob Lineage | Sims 4 Family Tree Scrapbook",
    description:
      "Free, local-first Sims 4 .save family tree scrapbook and second-monitor dynasty companion. Parse saves in your browser, archive culled ancestors, track legacy challenges, and export heirloom recap cards.",
  },
  "/guide": {
    title: "User Guide & FAQ | Plumbob Lineage",
    description:
      "How to find your Sims 4 .save files on Windows and macOS, set up live Watch Saves/ folder sync, crop heirloom portraits, and export JSON or GEDCOM backups.",
  },
  "/changelog": {
    title: "Changelog & Release Ledger | Plumbob Lineage",
    description:
      "Dated release history for Plumbob Lineage: editorial folio UI, read-first Sim dossiers, blank canvas builder, offline PWA, and full family tree PNG exports.",
  },
  "/about": {
    title: "About | Plumbob Lineage",
    description:
      "Why Plumbob Lineage was built: a free, open-source, local-first Sims 4 family tree folio with zero uploads, no subscriptions, and full data portability.",
  },
  "/contact": {
    title: "Contact | Plumbob Lineage",
    description:
      "Get in touch with Plumbob Lineage for feedback, save-parsing bug reports, or privacy requests.",
  },
  "/plum-tree-app-alternative": {
    title: "Free Plum Tree App Alternative (Auto .save Import) | Plumbob Lineage",
    description:
      "Looking for a free Plum Tree App alternative? Drop any Sims 4 .save file into Plumbob Lineage to build an interactive family tree automatically in your browser—no login or manual typing.",
  },
  "/sims-4-legacy-challenge-tracker": {
    title: "Free Sims 4 Legacy Challenge Tracker & Second-Monitor Companion | Plumbob Lineage",
    description:
      "Track Sims 4 Legacy, Not So Berry, 100 Baby, and Decades challenges right beside your auto-updating family tree. Live Watch Saves/ sync, RNG rollers, culled ancestor archiving, and Recap PNGs.",
  },
  "/privacy": {
    title: "Privacy Policy | Plumbob Lineage",
    description:
      "Local-first privacy guarantees for Plumbob Lineage. Your Sims 4 .save files are parsed locally in your browser and never uploaded.",
  },
  "/terms": {
    title: "Terms of Service | Plumbob Lineage",
    description:
      "Terms of service and Electronic Arts / Maxis fan-project trademark notice for Plumbob Lineage.",
  },
};

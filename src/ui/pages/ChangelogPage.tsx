// Standalone Changelog & Dated Release Ledger page for Plumbob Lineage.

import { ArrowLeft, ArrowRight, Sparkles } from "lucide-react";
import { useState } from "react";
import type { PublicRoute } from "@/ui/SiteShell";

interface ChangelogPageProps {
  onNavigate: (path: PublicRoute) => void;
  onLoadDemo: () => void;
}

type ChangeCategory = "feature" | "design" | "export" | "parser";
type ChangelogFilter = "all" | ChangeCategory | "v1-to-v2";

interface ReleaseEntry {
  category: ChangeCategory;
  title: string;
  detail: string;
}

interface ReleaseBlock {
  version: string;
  date: string;
  title: string;
  summary: string;
  latest?: boolean;
  entries: ReleaseEntry[];
}

const CATEGORY_META: Record<ChangeCategory, { label: string; color: string }> = {
  feature: { label: "Feature", color: "text-plumbob-300" },
  design: { label: "Design", color: "text-brass-300" },
  export: { label: "Export", color: "text-sky-300" },
  parser: { label: "Parser", color: "text-violet-300" },
};

const FILTER_TABS: { id: ChangelogFilter; label: string }[] = [
  { id: "all", label: "All Releases" },
  { id: "feature", label: "Features" },
  { id: "design", label: "Design & UX" },
  { id: "export", label: "Exports" },
  { id: "parser", label: "Parser & Offline" },
  { id: "v1-to-v2", label: "v1 → v2 Evolution" },
];

const V1_TO_V2_ROWS = [
  {
    area: "Save Privacy & Speed",
    v1: "Server upload & queued processing before viewing",
    v2: "100% local in-browser decoding in seconds — .save files never leave your device",
  },
  {
    area: "Access, Limits & Cost",
    v1: "Required account sign-in with tree/Sim caps and gated exports",
    v2: "No login required, no Sim caps, and all themes & exports 100% free (MIT open-source)",
  },
  {
    area: "Offline & Console Support",
    v1: "Online-only viewer requiring a PC or Mac .save file",
    v2: "Installable offline PWA + Blank Folio manual builder for PS4/PS5/Xbox & storytellers",
  },
  {
    area: "Family Graph & Drama",
    v1: "Flat node graph without multi-partner separation",
    v2: "Multi-partner Pairing Hubs (spouses, exes, affairs), 2D household clusters & Life & Death rebirth arcs",
  },
  {
    area: "EA Culling & Re-Imports",
    v1: "Save overwrites without culled-ghost preservation",
    v2: "Automatic culled-ancestor archiving, locked custom lore & Since You Last Played save diffs",
  },
  {
    area: "Portraits & Sim Sheets",
    v1: "Manual portrait file uploads & form-heavy inspector",
    v2: "Instant Ctrl+V screenshot face cropper (local WebP) & read-first Simology dossiers",
  },
  {
    area: "Second-Monitor Play",
    v1: "Post-session tree editor only",
    v2: "Live Watch Saves/ folder auto-sync, Legacy Challenge checklists & Heir/Trait/Drama RNG",
  },
  {
    area: "Exports & Story Sharing",
    v1: "Basic backups & all-or-nothing tree visibility",
    v2: "Full Tree Poster PNG, 1200×630 Recap Card, GEDCOM 5.5.1, portable JSON & spoiler-stripped shares",
  },
] as const;

const RELEASES: ReleaseBlock[] = [
  {
    version: "v2.2",
    date: "January 2, 2027",
    title: "Editorial Folio & Character Dossier",
    summary:
      "A ground-up editorial overhaul replacing rounded glass cards and raw form fields with mounted album portraits, a read-first Sim dossier, and full tree poster exports.",
    latest: true,
    entries: [
      {
        category: "design",
        title: "Editorial Folio & Mounted Album Cards",
        detail:
          "Replaced nested rounded glass containers with crisp bookplate geometry, enlarged 48×48 mounted portraits on tree cards, quiet borderless workspace toolbars, and a theme-reactive Plumbob emblem across all 6 palettes.",
      },
      {
        category: "design",
        title: "Read-First Sim Dossier & Explicit Edit Mode",
        detail:
          "Clicking any Sim now opens a calm Simology character sheet—biography notes, ruled vital record, bloodline seals, traits, and clickable family links—with a 1-click Edit toggle for form controls.",
      },
      {
        category: "design",
        title: "Chronological Timeline Spine",
        detail:
          "Companion Chronicle milestones now thread along a continuous vertical timeline with margin category stamps, paired with open ruled Legacy Challenge checklists.",
      },
      {
        category: "export",
        title: "Full Family Tree Poster PNG, Minimap & Undo/Redo",
        detail:
          "Export high-resolution PNG posters of your entire visible dynasty, pan large multi-household saves with a collapsible corner minimap, and undo/redo edits via Ctrl+Z / Ctrl+Shift+Z.",
      },
      {
        category: "feature",
        title: "Sim Skills (Lv 1–10) & Household Funds",
        detail:
          "Automatically extracts Sim skills and household Simoleon funds (§) from .save files, with quick manual skill logging in the Skills tab.",
      },
      {
        category: "parser",
        title: "Hardened Culling & Spoiler Sanitization",
        detail:
          "Improved detection of EA-culled placeholder stubs and stricter stripping of secret affair events and raw relationship flags on public share links.",
      },
    ],
  },
  {
    version: "v2.1",
    date: "December 30, 2026",
    title: "Blank Folio & Offline PWA",
    summary:
      "Opened Plumbob Lineage to console Simmers, manual storytellers, and completely offline play sessions.",
    entries: [
      {
        category: "feature",
        title: "Blank Folio / Manual Tree Builder (Console-Ready)",
        detail:
          "Build any family tree from scratch without a .save file—ideal for PS4, PS5, and Xbox players or custom storytelling—starting with a Founder Sim and adding partners, children, and parents right on the canvas.",
      },
      {
        category: "parser",
        title: "100% Offline Installable App (PWA)",
        detail:
          "Install Plumbob Lineage to your desktop or home screen; fonts, UI, and the .save binary parser Web Worker are cached locally so everything works without Wi-Fi.",
      },
      {
        category: "parser",
        title: "Open-Source MIT Release",
        detail:
          "Published the full local-first codebase, layout engine, and automated security & parser test suite under the MIT License on GitHub.",
      },
    ],
  },
  {
    version: "v2.0",
    date: "December 28, 2026",
    title: "Heirloom Scrapbook & Local Save Engine",
    summary:
      "The complete local-first rewrite: instant browser .save decoding, multi-partner pairing hubs, and a second-monitor legacy companion.",
    entries: [
      {
        category: "parser",
        title: "Instant Browser .save Import (Zero Uploads)",
        detail:
          "Drop any Slot_*.save file to decode Sims, households, occults, traits, careers, and aspirations inside your browser with configurable import scope (Active Household to Entire Save World).",
      },
      {
        category: "feature",
        title: "Pairing Hubs, Rebirth Arcs & Anti-Culling Memory",
        detail:
          "Cleanly separates spouses, exes, and secret affairs into distinct pairing hubs, renders Life & Death soul reincarnation arcs, and preserves EA-culled ancestors across save re-imports.",
      },
      {
        category: "feature",
        title: "Ctrl+V Face Cropper & 6 Accessible Themes",
        detail:
          "Paste in-game screenshots straight onto any Sim to crop offline WebP portraits, and switch between 6 palettes including two Okabe-Ito color-blind-safe themes.",
      },
      {
        category: "feature",
        title: "Second-Monitor Companion (Watch Saves/, Challenges & RNG)",
        detail:
          "Auto-diff your saves/ folder while playing in Chrome or Edge, track 10-Gen Legacy & Not So Berry checklists, and roll heirs, traits, or story chaos prompts.",
      },
      {
        category: "export",
        title: "Dynasty Recap PNGs, GEDCOM 5.5.1 & Spoiler-Free Shares",
        detail:
          "Download 1200×630 heirloom recap cards, portable .plumbob.json backups, standard .ged genealogy files, or optional cloud share links with secret lore stripped.",
      },
    ],
  },
];

export function ChangelogPage({ onNavigate, onLoadDemo }: ChangelogPageProps) {
  const [filter, setFilter] = useState<ChangelogFilter>("all");

  const showReleases = filter !== "v1-to-v2";
  const showEvolution = filter === "all" || filter === "v1-to-v2";

  const visibleReleases = showReleases
    ? RELEASES.map((release) => ({
        ...release,
        entries:
          filter === "all"
            ? release.entries
            : release.entries.filter((entry) => entry.category === filter),
      })).filter((release) => release.entries.length > 0)
    : [];

  return (
    <div className="mx-auto max-w-5xl px-5 py-12 sm:px-8">
      <button
        type="button"
        onClick={() => onNavigate("/")}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-parchment-400 transition hover:text-plumbob-300"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Home
      </button>

      <header className="mt-6 border-b border-brass-400/22 pb-6">
        <p className="font-mono text-[11px] tracking-[0.18em] text-brass-300 uppercase">
          Release Ledger · Edition II
        </p>
        <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight text-parchment-50 sm:text-4xl">
          What’s new in Plumbob Lineage
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-parchment-300">
          Every notable feature, design polish, export format, and parser improvement—recorded in
          chronological order.
        </p>

        {/* Editorial Underline Category Filter */}
        <div
          role="tablist"
          aria-label="Filter changelog entries"
          className="mt-6 -mb-[25px] flex flex-wrap gap-1 sm:gap-2"
        >
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`border-b-2 px-3 py-2.5 text-xs font-medium transition ${
                  active
                    ? "border-plumbob-400 text-parchment-50"
                    : "border-transparent text-parchment-400 hover:border-brass-400/40 hover:text-parchment-100"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Dated Two-Column Release Spine */}
      {showReleases && (
        <div className="divide-y divide-brass-400/20">
          {visibleReleases.map((release) => (
            <section
              key={release.version}
              className="grid gap-8 py-10 lg:grid-cols-12 lg:gap-10"
            >
              {/* Left Sticky Release Metadata */}
              <div className="self-start lg:sticky lg:top-24 lg:col-span-4">
                <div className="flex items-center gap-2">
                  <span className="inline-block rounded-[2px] border border-plumbob-400/45 bg-plumbob-500/12 px-2 py-0.5 font-mono text-xs font-semibold text-plumbob-200">
                    {release.version}
                  </span>
                  {release.latest && (
                    <span className="font-mono text-[10px] font-semibold tracking-[0.16em] text-brass-300 uppercase">
                      Latest
                    </span>
                  )}
                </div>
                <p className="mt-2.5 font-mono text-[10.5px] tracking-[0.14em] text-parchment-400 uppercase">
                  {release.date}
                </p>
                <h2 className="font-display mt-1.5 text-xl font-semibold text-parchment-50">
                  {release.title}
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-parchment-400">{release.summary}</p>
              </div>

              {/* Right Chronological Entries Spine */}
              <div className="relative border-l border-brass-400/26 pl-6 lg:col-span-8">
                <div className="divide-y divide-brass-400/14">
                  {release.entries.map((entry) => {
                    const meta = CATEGORY_META[entry.category];
                    return (
                      <article
                        key={entry.title}
                        className="relative py-4 first:pt-0 last:pb-0"
                      >
                        <span
                          aria-hidden="true"
                          className="absolute top-5 -left-[28.5px] h-2 w-2 rotate-45 border border-brass-400 bg-velvet-950 first:top-1.5"
                        />
                        <span
                          className={`font-mono text-[10px] font-semibold tracking-[0.16em] uppercase ${meta.color}`}
                        >
                          {meta.label}
                        </span>
                        <h3 className="font-display mt-1 text-base font-semibold text-parchment-50">
                          {entry.title}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-parchment-300">
                          {entry.detail}
                        </p>
                      </article>
                    );
                  })}
                </div>
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Edition I -> Edition II Capability Comparison Ledger */}
      {showEvolution && (
        <section
          id="v1-to-v2"
          className={`scroll-mt-24 py-10 ${showReleases ? "border-t border-brass-400/22" : ""}`}
        >
          <p className="font-mono text-[10px] tracking-[0.18em] text-brass-300 uppercase">
            Architectural Rewrite · Edition I → Edition II
          </p>
          <h2 className="font-display mt-1.5 text-2xl font-semibold text-parchment-50">
            Why Edition II was rebuilt from scratch
          </h2>
          <p className="mt-2 max-w-2xl text-xs leading-relaxed text-parchment-300 sm:text-sm">
            Plumbob Lineage v1 started as a hosted upload-and-edit web app. For v2, the entire
            experience was rebuilt to run locally in your browser—removing wait queues, account
            walls, and Sim limits while adding deep Sims 4 generational tools.
          </p>

          <div className="mt-6 overflow-x-auto border-y border-brass-400/28">
            <table className="w-full min-w-[580px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-brass-400/22 font-mono text-[10px] tracking-[0.14em] text-brass-300 uppercase">
                  <th className="w-[24%] py-3 pr-4 font-semibold">Area</th>
                  <th className="w-[34%] px-4 py-3 font-semibold text-parchment-400">
                    Edition I (v1)
                  </th>
                  <th className="w-[42%] py-3 pl-4 font-semibold text-plumbob-300">
                    Edition II (v2)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brass-400/14">
                {V1_TO_V2_ROWS.map((row) => (
                  <tr key={row.area}>
                    <td className="py-3.5 pr-4 align-top font-display font-semibold text-parchment-100">
                      {row.area}
                    </td>
                    <td className="px-4 py-3.5 align-top leading-relaxed text-parchment-400">
                      {row.v1}
                    </td>
                    <td className="py-3.5 pl-4 align-top leading-relaxed text-parchment-100">
                      {row.v2}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Footer Actions */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-brass-400/22 pt-8">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onLoadDemo}
            className="inline-flex items-center gap-2 rounded-[3px] bg-plumbob-400 px-4 py-2.5 text-xs font-semibold text-velvet-950 transition hover:bg-plumbob-300"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Explore Demo Dynasty
          </button>
          <button
            type="button"
            onClick={() => onNavigate("/about")}
            className="inline-flex items-center gap-1.5 rounded-[3px] border border-brass-400/35 bg-velvet-900 px-4 py-2.5 text-xs font-semibold text-parchment-200 transition hover:border-brass-300/65"
          >
            About &amp; Technical Colophon
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <a
          href="https://github.com/juanamakesome/plumbob-v2/commits/main"
          target="_blank"
          rel="noreferrer"
          className="font-mono text-[11px] text-parchment-400 underline decoration-brass-400/35 underline-offset-4 transition hover:text-plumbob-300"
        >
          Full commit history on GitHub →
        </a>
      </div>
    </div>
  );
}

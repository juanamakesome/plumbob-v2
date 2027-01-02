// Editorial Genealogy Folio & Archival Scrapbook landing page.
// Keeps the instant .save dropzone front-and-center alongside a live lineage specimen,
// open ruled capability indexes, and a three-column ledger walkthrough.

import {
  ArrowRight,
  Database,
  FolderOpen,
  PlusCircle,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { useState } from "react";
import type { SaveProfile } from "@/model/types";
import { SaveCompileStage } from "@/ui/SaveCompileStage";
import { BrassPhotoCorners, type PublicRoute } from "@/ui/SiteShell";

interface LandingViewProps {
  savedProfiles: SaveProfile[];
  parsingState: { active: boolean; step: string; percent: number };
  error: string | null;
  importDepth: 1 | 2 | 3 | 4;
  onChangeImportDepth: (depth: 1 | 2 | 3 | 4) => void;
  onSelectSaveFile: (file: File) => void;
  onImportJsonFile: (file: File) => void;
  onLoadDemo: () => void;
  onCreateBlankTree: () => void;
  onOpenSaved: (id: string) => void;
  onDeleteSaved: (id: string) => void;
  onNavigate: (path: PublicRoute) => void;
}

const CAPABILITY_INDEX = [
  {
    stamp: "01 · LOCAL PARSER",
    spec: "Zero uploads",
    title: "Reads .save files in your browser",
    description:
      "Decodes Sims 4 DBPF binary saves inside a local Web Worker. Your save never touches a server and no login is required.",
  },
  {
    stamp: "02 · LINEAGE CANVAS",
    spec: "Life & Death ready",
    title: "Multi-partner hubs & rebirth arcs",
    description:
      "Cleanly separates spouses, exes, and secret affairs into distinct pairing hubs—plus native Life & Death soul rebirth links.",
  },
  {
    stamp: "03 · ARCHIVAL MEMORY",
    spec: "Anti-culling",
    title: "Preserve culled ancestors",
    description:
      "When EA purges older ghosts from your save, Plumbob Lineage keeps their cards, portraits, traits, and lore intact across re-imports.",
  },
  {
    stamp: "04 · SECOND MONITOR",
    spec: "Auto-syncs locally",
    title: "Chronicle, Challenges & RNG",
    description:
      "Watch your saves/ folder for automatic 'Since You Last Played' diffs, track 10-gen Legacy checklists, and roll heirs or traits.",
  },
  {
    stamp: "05 · PORTRAIT ALBUM",
    spec: "WebP IndexedDB",
    title: "Ctrl+V screenshot face cropper",
    description:
      "Copy any in-game screenshot, press Ctrl+V on a Sim card, frame their face, and store crisp WebP heirloom portraits offline.",
  },
  {
    stamp: "06 · SHARE & EXPORT",
    spec: "GEDCOM + PNG",
    title: "Tree posters, Recap PNGs & shares",
    description:
      "Export Full Tree Poster PNGs, 1200×630 Dynasty Recap cards, full JSON backups, GEDCOM 5.5.1 files, or spoiler-stripped share links.",
  },
] as const;

const STEPS = [
  {
    num: "I.",
    title: "Locate your Sims 4 save",
    detail:
      "Open Documents / Electronic Arts / The Sims 4 / saves and pick any Slot_*.save file (skip .ver backups).",
  },
  {
    num: "II.",
    title: "Drop it or watch the folder",
    detail:
      "Drag the file into the slipcase above, or click Watch Saves/ in Chrome/Edge to auto-update every time you save in-game.",
  },
  {
    num: "III.",
    title: "Curate your heirloom folio",
    detail:
      "Paste portraits, lock custom drama, track challenge goals, and export a Dynasty Recap card whenever a generation wraps.",
  },
] as const;

const SPECIMEN_CAPTIONS = [
  {
    label: "Pairing Hubs",
    detail: "Spouses & affairs split cleanly",
    dot: "bg-amber-400",
  },
  {
    label: "Soul Rebirth",
    detail: "Life & Death arcs linked",
    dot: "bg-brass-300",
  },
  {
    label: "Ctrl+V Portraits",
    detail: "Paste your own screenshots",
    dot: "bg-plumbob-400",
  },
] as const;

export function LandingView({
  savedProfiles,
  parsingState,
  error,
  importDepth,
  onChangeImportDepth,
  onSelectSaveFile,
  onImportJsonFile,
  onLoadDemo,
  onCreateBlankTree,
  onOpenSaved,
  onDeleteSaved,
  onNavigate,
}: LandingViewProps) {
  const [dragOver, setDragOver] = useState(false);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (file.name.endsWith(".json")) onImportJsonFile(file);
    else onSelectSaveFile(file);
  };

  return (
    <div className="mx-auto max-w-6xl px-5 pt-10 pb-8 sm:px-8 sm:pt-14">
      {/* HERO: Editorial Dropzone Slipcase + Live Specimen Plate */}
      <section className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
        {/* Left column: Editorial Masthead + Archival Slipcase Dropzone */}
        <div className="lg:col-span-6">
          <div className="flex items-center gap-2.5 font-mono text-[11px] tracking-[0.18em] text-brass-300 uppercase">
            <span className="h-px w-6 bg-brass-400/70" />
            Local-First Sims 4 Genealogy Folio
          </div>

          <h1 className="font-display mt-5 text-4xl leading-[1.08] font-semibold tracking-tight text-parchment-50 sm:text-5xl">
            Every generation, kept like an{" "}
            <em className="font-normal text-brass-200 italic">heirloom chronicle.</em>
          </h1>

          <p className="mt-4 max-w-xl text-sm leading-relaxed text-parchment-300 sm:text-[15px]">
            Drop any{" "}
            <code className="rounded-[2px] border border-brass-400/20 bg-velvet-900 px-1.5 py-0.5 font-mono text-xs text-plumbob-200">
              .save
            </code>{" "}
            file to map multi-partner branches, preserve culled ancestors, mount portraits, and run
            a second-monitor legacy companion—100% inside your browser.
          </p>

          {/* Archival Slipcase File Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setDragOver(false);
              }
            }}
            onDrop={handleDrop}
            className={`scrapbook-plate relative mt-7 overflow-hidden rounded-[4px] border p-4 transition-all duration-200 ${
              dragOver
                ? "border-plumbob-400 bg-velvet-850 shadow-xl shadow-plumbob-500/20"
                : "border-brass-400/32 hover:border-brass-400/55"
            }`}
          >
            <BrassPhotoCorners />

            <div className="relative z-10 rounded-[2px] border border-dashed border-brass-400/24 p-4 sm:p-5">
              {parsingState.active ? (
                <SaveCompileStage step={parsingState.step} percent={parsingState.percent} />
              ) : dragOver ? (
                <div className="flex flex-col items-center justify-center py-3 text-center">
                  <div className="relative flex h-14 w-14 items-center justify-center">
                    <span className="animate-drop-ripple pointer-events-none absolute inset-0 rounded-full border border-plumbob-400/60" />
                    <span className="animate-compass-spin pointer-events-none absolute inset-0.5 rounded-full border border-dashed border-brass-300/60" />
                    <svg
                      viewBox="0 0 28 36"
                      className="animate-plumbob-float h-8 w-6"
                      aria-hidden="true"
                    >
                      <polygon points="14,1 2,18 14,35" fill="var(--color-plumbob-300)" />
                      <polygon points="14,1 26,18 14,35" fill="var(--color-plumbob-500)" />
                      <polygon
                        points="14,1 9,18 14,35 19,18"
                        fill="var(--color-plumbob-200)"
                        fillOpacity="0.35"
                      />
                    </svg>
                  </div>
                  <p className="font-display mt-3 text-base font-semibold text-parchment-50">
                    Release to unseal your chronicle
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-plumbob-300">
                    Parsed locally in your browser · Zero uploads
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3.5">
                    <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[3px] border border-brass-400/32 bg-velvet-950 text-plumbob-300">
                      <Upload className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-parchment-50">
                        Drop a <span className="text-plumbob-300">.save</span> or{" "}
                        <span className="text-brass-200">.json</span> file
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-parchment-400">
                        Documents/Electronic Arts/The Sims 4/saves
                      </p>
                    </div>
                  </div>

                  <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-[3px] bg-plumbob-400 px-4 py-2.5 text-xs font-semibold tracking-wide text-velvet-950 transition hover:bg-plumbob-300 active:scale-[0.98]">
                    <FolderOpen className="h-4 w-4" />
                    Choose Save
                    <input
                      type="file"
                      accept=".save"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) onSelectSaveFile(file);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
              )}

              {!parsingState.active && !dragOver && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-brass-400/16 pt-3 text-[11px]">
                  <label
                    htmlFor="landing-import-depth"
                    className="font-mono text-[10px] tracking-wider text-parchment-400 uppercase"
                  >
                    Import Scope
                  </label>
                  <select
                    id="landing-import-depth"
                    value={importDepth}
                    onChange={(e) =>
                      onChangeImportDepth(Number(e.target.value) as 1 | 2 | 3 | 4)
                    }
                    className="folio-field px-2.5 py-1 text-[11px] font-medium text-parchment-200 transition"
                  >
                    <option value={1}>Active Household Only (fastest)</option>
                    <option value={2}>Played Households + Ancestors (recommended)</option>
                    <option value={3}>Played + Townie Romances &amp; Exes</option>
                    <option value={4}>Entire Save World (all townies)</option>
                  </select>
                </div>
              )}

              {error && (
                <p className="mt-4 rounded-[3px] border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
                  {error}
                </p>
              )}
            </div>
          </div>

          {/* Mobile-first Demo & Blank Tree CTAs */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:hidden">
            <button
              type="button"
              onClick={onCreateBlankTree}
              className="flex items-center justify-between rounded-[3px] border border-brass-400/40 bg-velvet-900 px-3 py-2.5 text-left transition hover:border-plumbob-400/60"
            >
              <span className="flex items-center gap-1.5 text-xs font-semibold text-parchment-100">
                <PlusCircle className="h-4 w-4 shrink-0 text-brass-300" />
                Blank Tree
              </span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-brass-300" />
            </button>
            <button
              type="button"
              onClick={onLoadDemo}
              className="flex items-center justify-between rounded-[3px] border border-plumbob-400/40 bg-plumbob-500/12 px-3 py-2.5 text-left transition hover:bg-plumbob-500/20"
            >
              <span className="flex items-center gap-1.5 text-xs font-semibold text-plumbob-200">
                <Sparkles className="h-4 w-4 shrink-0 text-plumbob-400" />
                Try Demo
              </span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-plumbob-300" />
            </button>
          </div>

          {/* Secondary actions */}
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-parchment-400">
            <button
              type="button"
              onClick={onCreateBlankTree}
              className="inline-flex items-center gap-1.5 font-semibold text-brass-200 transition hover:text-brass-100"
            >
              <PlusCircle className="h-3.5 w-3.5 text-brass-300" />
              Start blank tree
            </button>

            <span aria-hidden="true" className="hidden h-3 w-px bg-brass-400/22 sm:inline-block" />

            <button
              type="button"
              onClick={onLoadDemo}
              className="inline-flex items-center gap-1.5 font-semibold text-plumbob-300 transition hover:text-plumbob-200"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Explore Ravencroft demo
            </button>

            <span aria-hidden="true" className="hidden h-3 w-px bg-brass-400/22 sm:inline-block" />

            <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-parchment-300 transition hover:text-parchment-50">
              <Database className="h-3.5 w-3.5 text-brass-400/80" />
              Restore JSON
              <input
                type="file"
                accept=".json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportJsonFile(file);
                  e.target.value = "";
                }}
              />
            </label>

            <span aria-hidden="true" className="hidden h-3 w-px bg-brass-400/22 sm:inline-block" />

            <button
              type="button"
              onClick={() => onNavigate("/guide")}
              className="font-medium text-parchment-400 underline decoration-brass-400/35 underline-offset-4 transition hover:text-parchment-200"
            >
              Where are my saves?
            </button>
          </div>
        </div>

        {/* Right column: Mounted Specimen Plate */}
        <div className="lg:col-span-6">
          <div className="scrapbook-plate archival-dot-grid relative overflow-hidden rounded-[4px] border border-brass-400/30 p-5 sm:p-6">
            <BrassPhotoCorners />

            {/* Specimen header rule */}
            <div className="mb-4 flex items-center justify-between border-b border-brass-400/18 pb-3">
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rotate-45 bg-plumbob-400" />
                <span className="font-mono text-[10px] tracking-[0.16em] text-brass-300 uppercase">
                  Fig. 01 · Ravencroft-Vatore Specimen
                </span>
              </div>
              <button
                type="button"
                onClick={onLoadDemo}
                className="inline-flex shrink-0 items-center gap-1 rounded-[3px] border border-plumbob-400/45 bg-velvet-950/90 px-2.5 py-1 text-[11px] font-semibold text-plumbob-200 transition hover:bg-plumbob-500/20"
              >
                Open Demo
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            {/* Miniature authentic tree canvas */}
            <div
              role="button"
              tabIndex={0}
              onClick={onLoadDemo}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onLoadDemo();
                }
              }}
              aria-label="Open interactive Ravencroft-Vatore demo family tree"
              className="group relative cursor-pointer overflow-hidden rounded-[3px] border border-brass-400/24 bg-velvet-950/95 p-4 transition hover:border-plumbob-400/50"
              style={{
                backgroundImage: "radial-gradient(var(--dot-grid-color) 1px, transparent 1px)",
                backgroundSize: "20px 20px",
              }}
            >
              {/* SVG connector layer matching the real TreeCanvas */}
              <svg
                viewBox="0 0 480 288"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                {/* Gen I Spouse: Elara <-> Caleb */}
                <line
                  x1="176"
                  y1="42"
                  x2="296"
                  y2="42"
                  stroke="#f472b6"
                  strokeWidth="2.2"
                  strokeOpacity="0.85"
                />
                {/* Hub 1 (Elara + Caleb -> Rowan) */}
                <path
                  d="M 116 70 C 116 92, 236 92, 236 102"
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="1.8"
                  strokeOpacity="0.7"
                />
                <path
                  d="M 356 70 C 356 92, 236 92, 236 102"
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="1.8"
                  strokeOpacity="0.7"
                />
                <path
                  d="M 236 102 C 236 114, 168 114, 168 124"
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="1.8"
                  strokeOpacity="0.75"
                />
                <circle
                  cx="236"
                  cy="102"
                  r="5"
                  fill="var(--color-velvet-950)"
                  stroke="#f472b6"
                  strokeWidth="1.8"
                />
                <circle cx="236" cy="102" r="2" fill="#f472b6" />

                {/* Gen II Spouse: Nalani <-> Rowan */}
                <line
                  x1="110"
                  y1="152"
                  x2="146"
                  y2="152"
                  stroke="#f472b6"
                  strokeWidth="2.2"
                  strokeOpacity="0.85"
                />
                {/* Gen II Affair: Rowan - - Morgyn */}
                <line
                  x1="264"
                  y1="152"
                  x2="334"
                  y2="152"
                  stroke="#fbbf24"
                  strokeWidth="2.2"
                  strokeDasharray="5 4"
                  strokeOpacity="0.9"
                />

                {/* Hub 2 (Nalani + Rowan -> Lyra) */}
                <path
                  d="M 74 178 C 74 198, 128 198, 128 206"
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="1.8"
                  strokeOpacity="0.7"
                />
                <path
                  d="M 192 178 C 192 198, 128 198, 128 206"
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="1.8"
                  strokeOpacity="0.7"
                />
                <path
                  d="M 128 206 C 128 216, 128 218, 128 228"
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="1.8"
                  strokeOpacity="0.75"
                />
                <circle
                  cx="128"
                  cy="206"
                  r="5"
                  fill="var(--color-velvet-950)"
                  stroke="#f472b6"
                  strokeWidth="1.8"
                />
                <circle cx="128" cy="206" r="2" fill="#f472b6" />

                {/* Hub 3 (Rowan + Morgyn affair -> Vesper) */}
                <path
                  d="M 226 178 C 226 198, 300 198, 300 206"
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="1.8"
                  strokeOpacity="0.7"
                />
                <path
                  d="M 388 178 C 388 198, 300 198, 300 206"
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="1.8"
                  strokeOpacity="0.7"
                />
                <path
                  d="M 300 206 C 300 216, 356 218, 356 228"
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="1.8"
                  strokeOpacity="0.75"
                />
                <circle
                  cx="300"
                  cy="206"
                  r="5"
                  fill="var(--color-velvet-950)"
                  stroke="#fbbf24"
                  strokeWidth="1.8"
                />
                <circle cx="300" cy="206" r="2" fill="#fbbf24" />

                {/* Life & Death Soul Rebirth Arc: Elara -> Lyra */}
                <path
                  d="M 52 46 C 10 110, 10 204, 64 252"
                  fill="none"
                  stroke="#e2c58e"
                  strokeWidth="1.9"
                  strokeDasharray="5 4"
                  strokeOpacity="0.85"
                />
              </svg>

              {/* Gen I Row */}
              <div className="relative z-10 grid grid-cols-2 gap-6 px-3 sm:gap-10 sm:px-6">
                <div className="heirloom-surface flex items-center gap-2 rounded-[3px] border border-brass-400/40 border-l-2 border-l-brass-300 px-2.5 py-2">
                  <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] border border-brass-400/60 bg-velvet-800 font-display text-[11px] font-bold text-brass-200">
                    ER
                    <span className="absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full border border-velvet-950 bg-parchment-400" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display truncate text-xs font-semibold text-parchment-50">
                      Elara Ravencroft
                    </p>
                    <p className="truncate font-mono text-[9.5px] text-purple-300 uppercase">
                      Spellcaster · Founder
                    </p>
                  </div>
                </div>

                <div className="heirloom-surface flex items-center gap-2 rounded-[3px] border border-brass-400/25 border-l-2 border-l-rose-400 px-2.5 py-2">
                  <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] border border-rose-400/45 bg-rose-500/15 font-display text-[11px] font-bold text-rose-200">
                    CV
                    <span className="absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full border border-velvet-950 bg-plumbob-400" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display truncate text-xs font-semibold text-parchment-50">
                      Caleb Vatore
                    </p>
                    <p className="truncate font-mono text-[9.5px] text-rose-300 uppercase">
                      Vampire · Spouse
                    </p>
                  </div>
                </div>
              </div>

              {/* Gen II Row */}
              <div className="relative z-10 mt-10 grid grid-cols-3 gap-2.5 sm:gap-3">
                <div className="heirloom-surface flex items-center gap-2 rounded-[3px] border border-brass-400/25 border-l-2 border-l-cyan-400 px-2 py-2">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] border border-cyan-400/45 bg-cyan-500/15 font-display text-[10px] font-bold text-cyan-200">
                    NM
                  </div>
                  <div className="min-w-0">
                    <p className="font-display truncate text-[11px] font-semibold text-parchment-50">
                      Nalani
                    </p>
                    <p className="truncate font-mono text-[9px] text-cyan-300 uppercase">Mermaid</p>
                  </div>
                </div>

                <div className="heirloom-surface flex items-center gap-2 rounded-[3px] border border-plumbob-400/65 border-l-2 border-l-plumbob-400 px-2 py-2">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] border border-brass-400/65 bg-velvet-800 font-display text-[10px] font-bold text-brass-200">
                    RR
                  </div>
                  <div className="min-w-0">
                    <p className="font-display truncate text-[11px] font-semibold text-parchment-50">
                      Rowan
                    </p>
                    <p className="truncate font-mono text-[9px] text-plumbob-300 uppercase">
                      Legacy Heir
                    </p>
                  </div>
                </div>

                <div className="heirloom-surface flex items-center gap-2 rounded-[3px] border border-brass-400/25 border-l-2 border-l-amber-400 px-2 py-2">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] border border-purple-400/45 bg-purple-500/15 font-display text-[10px] font-bold text-purple-200">
                    ME
                  </div>
                  <div className="min-w-0">
                    <p className="font-display truncate text-[11px] font-semibold text-parchment-50">
                      Morgyn
                    </p>
                    <p className="truncate font-mono text-[9px] text-amber-300 uppercase">
                      Affair
                    </p>
                  </div>
                </div>
              </div>

              {/* Gen III Row */}
              <div className="relative z-10 mt-10 grid grid-cols-2 gap-6 px-4 sm:gap-10 sm:px-8">
                <div className="heirloom-surface flex items-center gap-2 rounded-[3px] border border-brass-400/35 border-l-2 border-l-brass-300 px-2.5 py-2">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] border border-purple-400/45 bg-purple-500/15 font-display text-[10px] font-bold text-purple-200">
                    LR
                  </div>
                  <div className="min-w-0">
                    <p className="font-display truncate text-[11px] font-semibold text-parchment-50">
                      Lyra Ravencroft
                    </p>
                    <p className="inline-flex items-center gap-1 truncate font-mono text-[9px] text-brass-300 uppercase">
                      <RefreshCw className="h-2.5 w-2.5 shrink-0" />
                      Reborn · Elara
                    </p>
                  </div>
                </div>

                <div className="heirloom-surface flex items-center gap-2 rounded-[3px] border border-brass-400/25 border-l-2 border-l-purple-400 px-2.5 py-2">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] border border-purple-400/45 bg-purple-500/15 font-display text-[10px] font-bold text-purple-200">
                    VE
                  </div>
                  <div className="min-w-0">
                    <p className="font-display truncate text-[11px] font-semibold text-parchment-50">
                      Vesper Ember
                    </p>
                    <p className="truncate font-mono text-[9px] text-parchment-400 uppercase">
                      Separate Hub
                    </p>
                  </div>
                </div>
              </div>

              {/* Mini canvas legend */}
              <div className="relative z-10 mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-brass-400/15 pt-2.5 text-[10px] text-parchment-400">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-0.5 w-3 bg-pink-400" /> Spouse
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-0.5 w-3 border-t-2 border-dashed border-amber-400" /> Affair
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-0.5 w-3 border-t-2 border-dashed border-brass-300" /> Rebirth
                  </span>
                </div>
                <span className="font-mono text-[10px] text-plumbob-300 transition group-hover:translate-x-0.5">
                  Click to explore →
                </span>
              </div>
            </div>

            {/* Open 3-column ruled specimen caption (zero nested boxes) */}
            <div className="mt-4 grid grid-cols-3 divide-x divide-brass-400/18 border-t border-brass-400/18 pt-3">
              {SPECIMEN_CAPTIONS.map((item) => (
                <div key={item.label} className="px-3 first:pl-0 last:pr-0">
                  <div className="flex items-center gap-1.5">
                    <span className={`h-1.5 w-1.5 shrink-0 rotate-45 ${item.dot}`} />
                    <p className="font-display truncate text-[11px] font-semibold text-parchment-100">
                      {item.label}
                    </p>
                  </div>
                  <p className="mt-0.5 truncate text-[10px] text-parchment-400">{item.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* RECENT LOCAL TREES (Bound Ledger Volumes) */}
      {savedProfiles.length > 0 && (
        <section className="mt-14 border-t border-brass-400/20 pt-8">
          <div className="flex items-baseline justify-between">
            <h2 className="font-mono text-xs font-semibold tracking-[0.16em] text-brass-300 uppercase">
              Your Saved Volumes ({savedProfiles.length})
            </h2>
            <span className="font-mono text-[10px] text-parchment-400 uppercase">
              Stored locally in IndexedDB
            </span>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {savedProfiles.map((p) => (
              <div
                key={p.id}
                onClick={() => onOpenSaved(p.id)}
                className="group relative flex cursor-pointer items-center justify-between rounded-[3px] border border-brass-400/22 border-l-[3px] border-l-brass-400 bg-velvet-900/75 px-4 py-3 transition hover:border-plumbob-400/50 hover:border-l-plumbob-400 hover:bg-velvet-850/80"
              >
                <div className="min-w-0 pr-3">
                  <p className="font-display truncate text-sm font-semibold text-parchment-50 group-hover:text-plumbob-200">
                    {p.name}
                  </p>
                  <p className="mt-0.5 font-mono text-[10.5px] text-parchment-400">
                    Slot {p.saveSlotId} · Updated {new Date(p.updatedAt).toLocaleDateString()}
                  </p>
                </div>
                <button
                  type="button"
                  title="Delete local tree"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteSaved(p.id);
                  }}
                  className="rounded-[3px] p-1.5 text-parchment-500 opacity-70 transition hover:bg-rose-950/60 hover:text-rose-300 group-hover:opacity-100"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ASYMMETRIC EDITORIAL SPREAD: Capabilities Index (Replaces 3x2 Bento Grid) */}
      <section className="mt-20 grid gap-10 border-t border-brass-400/22 pt-14 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <p className="font-mono text-[11px] tracking-[0.18em] text-brass-300 uppercase">
            Built for Long-Running Saves
          </p>
          <h2 className="font-display mt-2.5 text-2xl font-semibold tracking-tight text-parchment-50 sm:text-3xl">
            Scrapbook charm, without the clutter.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-parchment-300">
            Designed around how Sims 4 legacies actually unfold—rotational households, occult
            bloodlines, MCCC chaos, and ten generations of portraits.
          </p>
          <button
            type="button"
            onClick={() => onNavigate("/guide")}
            className="mt-6 inline-flex items-center gap-1.5 border-b border-brass-400/40 pb-1 text-xs font-semibold text-brass-200 transition hover:border-plumbob-400 hover:text-plumbob-200"
          >
            Read the Field Manual
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="lg:col-span-8">
          <div className="grid border-t border-brass-400/22 sm:grid-cols-2">
            {CAPABILITY_INDEX.map((item) => (
              <article
                key={item.title}
                className="border-b border-brass-400/16 py-5 sm:odd:pr-6 sm:even:border-l sm:even:border-brass-400/16 sm:even:pl-6"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-[10px] tracking-[0.14em] text-brass-300 uppercase">
                    {item.stamp}
                  </span>
                  <span className="font-mono text-[10px] text-parchment-400">{item.spec}</span>
                </div>
                <h3 className="font-display mt-2.5 text-lg font-semibold text-parchment-50">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-parchment-300">
                  {item.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* OPEN 3-COLUMN RULED LEDGER: How It Works */}
      <section className="mt-20 border-y border-brass-400/24 py-12">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-[11px] tracking-[0.18em] text-plumbob-300 uppercase">
              Three Minutes to Your First Tree
            </p>
            <h2 className="font-display mt-1.5 text-2xl font-semibold text-parchment-50">
              How Plumbob Lineage works
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("/guide")}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brass-200 transition hover:text-plumbob-300"
          >
            Read the full Guide &amp; FAQ
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-8 grid gap-8 md:grid-cols-3 md:divide-x md:divide-brass-400/18">
          {STEPS.map((step, idx) => (
            <div key={step.num} className={idx > 0 ? "md:pl-8" : ""}>
              <span className="font-display text-3xl font-normal text-brass-300/85 italic">
                {step.num}
              </span>
              <h3 className="font-display mt-2.5 text-base font-semibold text-parchment-50">
                {step.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-parchment-400">{step.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FINAL DEMO INVITATION */}
      <section className="mt-16">
        <div className="scrapbook-plate relative flex flex-col items-start justify-between gap-6 rounded-[4px] border border-brass-400/28 border-l-[3px] border-l-plumbob-400 p-6 sm:flex-row sm:items-center sm:p-8">
          <BrassPhotoCorners />
          <div>
            <p className="font-mono text-[10px] tracking-[0.16em] text-brass-300 uppercase">
              Interactive Specimen
            </p>
            <h2 className="font-display mt-1 text-xl font-semibold text-parchment-50 sm:text-2xl">
              Not at your gaming PC right now?
            </h2>
            <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-parchment-300 sm:text-sm">
              Open the built-in Ravencroft-Vatore demo dynasty to test pairing hubs, rebirth arcs,
              portrait cropping, Legacy checklists, and Recap PNG export immediately.
            </p>
          </div>
          <button
            type="button"
            onClick={onLoadDemo}
            className="inline-flex shrink-0 items-center gap-2 rounded-[3px] bg-plumbob-400 px-5 py-3 text-xs font-semibold tracking-wide text-velvet-950 transition hover:bg-plumbob-300 active:scale-[0.98]"
          >
            <Sparkles className="h-4 w-4" />
            Open Demo Dynasty
          </button>
        </div>
      </section>
    </div>
  );
}

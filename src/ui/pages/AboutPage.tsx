// About & Changelog page for Plumbob Lineage.

import { ArrowLeft, BookOpen, Cpu, Heart, Sparkles } from "lucide-react";
import { BrassPhotoCorners, type PublicRoute } from "@/ui/SiteShell";

interface AboutPageProps {
  onNavigate: (path: PublicRoute) => void;
  onLoadDemo: () => void;
}

const CHANGELOG = [
  {
    version: "v2.0",
    label: "Heirloom Scrapbook & Cloud Companion",
    items: [
      "Zero-eval client-side DBPF v2.1 + RefPack + Protobuf .save parser running in a Web Worker.",
      "Pairing-group layout engine separating multi-partner branches, affairs, and rotational households.",
      "Native Life & Death soul rebirth linking and EA save-culling archival across re-imports.",
      "Second-monitor Companion: 'Since You Last Played' diff chronicle, Legacy Challenge checklists, and RNG rollers.",
      "Ctrl+V screenshot Face Cropper with WebP IndexedDB portraits and 1200×630 Dynasty Recap PNG export.",
      "Optional Cloudflare D1 cloud sync and spoiler-free read-only share links.",
    ],
  },
];

export function AboutPage({ onNavigate, onLoadDemo }: AboutPageProps) {
  return (
    <div className="mx-auto max-w-4xl px-5 py-12 sm:px-8">
      <button
        type="button"
        onClick={() => onNavigate("/")}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-parchment-400 transition hover:text-plumbob-300"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Home
      </button>

      <header className="mt-6">
        <p className="font-mono text-[11px] tracking-widest text-brass-300 uppercase">
          About the Project
        </p>
        <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight text-parchment-50 sm:text-4xl">
          Built for ten-generation storytellers.
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-parchment-300">
          In-game family trees break after a few generations, wipe culled ancestors, and hide half
          the drama. Plumbob Lineage was rebuilt from the ground up as a calm, heirloom-grade
          scrapbook that reads your actual save file—without paywalls or forced accounts.
        </p>
      </header>

      {/* Core pillars */}
      <section className="mt-10 grid gap-4 sm:grid-cols-3">
        <div className="scrapbook-plate relative rounded-2xl border border-brass-400/22 p-5">
          <BrassPhotoCorners />
          <Cpu className="h-4 w-4 text-plumbob-400" />
          <h2 className="font-display mt-3 text-base font-semibold text-parchment-50">
            Local-First by Design
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-parchment-400">
            Your save file is parsed directly in browser memory. Offline-ready, instant, and
            private by default.
          </p>
        </div>

        <div className="scrapbook-plate relative rounded-2xl border border-brass-400/22 p-5">
          <BrassPhotoCorners />
          <BookOpen className="h-4 w-4 text-brass-300" />
          <h2 className="font-display mt-3 text-base font-semibold text-parchment-50">
            Open Portable Exports
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-parchment-400">
            Never locked in. Export full JSON workspaces, GEDCOM 5.5.1 genealogy files, or
            high-res Recap PNG cards anytime.
          </p>
        </div>

        <div className="scrapbook-plate relative rounded-2xl border border-brass-400/22 p-5">
          <BrassPhotoCorners />
          <Heart className="h-4 w-4 text-plumbob-400" />
          <h2 className="font-display mt-3 text-base font-semibold text-parchment-50">
            Made for Real Gameplay
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-parchment-400">
            Handles occults, pets, rotational saves, MCCC autonomous branches, and custom story lore
            without falling apart.
          </p>
        </div>
      </section>

      {/* Changelog */}
      <section className="mt-12">
        <h2 className="font-display text-2xl font-semibold text-parchment-50">Changelog</h2>
        <div className="mt-4 space-y-4">
          {CHANGELOG.map((release) => (
            <div
              key={release.version}
              className="heirloom-surface rounded-2xl border border-brass-400/22 p-6"
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-full border border-plumbob-400/40 bg-plumbob-500/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-plumbob-200">
                  {release.version}
                </span>
                <h3 className="font-display text-lg font-semibold text-parchment-50">
                  {release.label}
                </h3>
              </div>
              <ul className="mt-4 list-disc space-y-2 pl-5 text-xs leading-relaxed text-parchment-300">
                {release.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-10 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onLoadDemo}
          className="inline-flex items-center gap-2 rounded-xl bg-plumbob-400 px-4 py-2.5 text-xs font-semibold text-velvet-950 transition hover:bg-plumbob-300"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Explore Demo Dynasty
        </button>
        <button
          type="button"
          onClick={() => onNavigate("/guide")}
          className="rounded-xl border border-brass-400/30 bg-velvet-900 px-4 py-2.5 text-xs font-semibold text-parchment-200 transition hover:border-brass-300/60"
        >
          Read the User Guide
        </button>
      </div>
    </div>
  );
}

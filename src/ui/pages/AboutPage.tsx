// About & Technical Colophon page for Plumbob Lineage.

import { ArrowLeft, ArrowRight, ArrowUpRight, Sparkles } from "lucide-react";
import type { PublicRoute } from "@/ui/SiteShell";

interface AboutPageProps {
  onNavigate: (path: PublicRoute) => void;
  onLoadDemo: () => void;
}

const PILLARS = [
  {
    num: "I.",
    title: "Local-First by Design",
    description:
      "Your save file is parsed directly in browser memory. Offline-ready, instant, and private by default.",
  },
  {
    num: "II.",
    title: "Open Portable Exports",
    description:
      "Never locked in. Export full JSON workspaces, GEDCOM 5.5.1 genealogy files, or high-res PNG posters and recap cards anytime.",
  },
  {
    num: "III.",
    title: "Made for Real Gameplay",
    description:
      "Handles occults, pets, rotational saves, MCCC autonomous branches, and custom story lore without falling apart.",
  },
] as const;

const COLOPHON_SPECS = [
  {
    label: "Save Parser",
    value:
      "Zero-eval client-side DBPF v2.1 + RefPack / zlib + Protobuf decoder running in a dedicated browser Web Worker.",
  },
  {
    label: "Local Storage & Offline",
    value:
      "IndexedDB workspace persistence with 256×256 WebP portrait crops and an installable offline PWA Service Worker.",
  },
  {
    label: "Open Exports",
    value:
      "Portable .plumbob.json backups, standard GEDCOM 5.5.1 (.ged), HiDPI Full Tree Poster PNGs, and 1200×630 Dynasty Recap cards.",
  },
  {
    label: "Accessibility & Themes",
    value:
      "Keyboard-navigable tree canvas, reduced-motion support, and 6 themes including Okabe-Ito color-blind-safe dark and light palettes.",
  },
  {
    label: "Source & License",
    value: "Open-source under the MIT License. Built with React, TypeScript, Tailwind CSS, and Zustand.",
  },
] as const;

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

      <header className="mt-6 border-b border-brass-400/22 pb-8">
        <p className="font-mono text-[11px] tracking-[0.18em] text-brass-300 uppercase">
          About the Project
        </p>
        <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight text-parchment-50 sm:text-4xl">
          Built for ten-generation storytellers.
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-parchment-300">
          In-game family trees break after a few generations, wipe culled ancestors, and hide half
          the drama. Plumbob Lineage was rebuilt from the ground up as a calm, heirloom-grade folio
          that reads your actual save file—without paywalls or forced accounts.
        </p>
      </header>

      {/* Open 3-column ruled pillars */}
      <section className="grid gap-8 border-b border-brass-400/22 py-10 sm:grid-cols-3 sm:divide-x sm:divide-brass-400/18">
        {PILLARS.map((pillar, idx) => (
          <div key={pillar.title} className={idx > 0 ? "sm:pl-8" : ""}>
            <span className="font-display text-2xl text-brass-300/85 italic">{pillar.num}</span>
            <h2 className="font-display mt-2 text-base font-semibold text-parchment-50">
              {pillar.title}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-parchment-400">
              {pillar.description}
            </p>
          </div>
        ))}
      </section>

      {/* Technical & Archival Colophon */}
      <section className="mt-12 grid gap-8 sm:grid-cols-12">
        <div className="sm:col-span-4">
          <p className="font-mono text-[10px] tracking-[0.16em] text-brass-300 uppercase">
            Technical Colophon
          </p>
          <h2 className="font-display mt-1 text-2xl font-semibold text-parchment-50">
            How it’s built
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-parchment-400">
            Engineered to run completely on your own hardware, with optional Cloudflare D1 sync only
            when you choose to share a link.
          </p>
          <a
            href="https://github.com/juanamakesome/plumbob-v2"
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex items-center gap-1 border-b border-brass-400/40 pb-0.5 text-xs font-semibold text-brass-200 transition hover:border-plumbob-400 hover:text-plumbob-200"
          >
            Inspect source on GitHub
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>

        <dl className="divide-y divide-brass-400/16 border-y border-brass-400/22 text-xs sm:col-span-8">
          {COLOPHON_SPECS.map((spec) => (
            <div key={spec.label} className="py-3.5 sm:grid sm:grid-cols-12 sm:gap-4">
              <dt className="font-mono text-[10px] font-semibold tracking-[0.14em] text-brass-300 uppercase sm:col-span-4 sm:pt-0.5">
                {spec.label}
              </dt>
              <dd className="mt-1 leading-relaxed text-parchment-300 sm:col-span-8 sm:mt-0">
                {spec.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="mt-12 flex flex-wrap items-center gap-3 border-t border-brass-400/20 pt-8">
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
          onClick={() => onNavigate("/changelog")}
          className="inline-flex items-center gap-1.5 rounded-[3px] border border-brass-400/35 bg-velvet-900 px-4 py-2.5 text-xs font-semibold text-parchment-200 transition hover:border-brass-300/65"
        >
          View Changelog
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onNavigate("/guide")}
          className="rounded-[3px] px-3 py-2.5 text-xs font-medium text-parchment-300 transition hover:text-plumbob-200"
        >
          Read the User Guide
        </button>
      </div>
    </div>
  );
}

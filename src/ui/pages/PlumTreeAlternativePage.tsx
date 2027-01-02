// High-intent SEO landing page: Free Plum Tree App Alternative (Comparison Dossier).

import { ArrowLeft, ArrowRight, Check, FolderOpen, Sparkles, X } from "lucide-react";
import type { PublicRoute } from "@/ui/SiteShell";

interface PlumTreeAlternativePageProps {
  onNavigate: (path: PublicRoute) => void;
  onLoadDemo: () => void;
}

const SUMMARY_POINTS = [
  {
    num: "I.",
    title: "Zero uploads, zero lock-in",
    body: "Your save file is parsed inside your browser using a Web Worker. Export full JSON backups (with portraits) or GEDCOM 5.5.1 files anytime so your tree never disappears if a site shuts down.",
  },
  {
    num: "II.",
    title: "Built for 10+ generations",
    body: "When EA culls older ancestors from your save, Plumbob Lineage archives their cards, portraits, and bio notes automatically instead of wiping them out.",
  },
  {
    num: "III.",
    title: "Handles real Sims 4 drama",
    body: "Multi-partner pairing hubs, half-siblings, occult bloodlines, Life & Death reincarnation arcs, and MCCC autonomous filters work out of the box.",
  },
] as const;

const COMPARISON_ROWS = [
  {
    feature: "Automatic .save file import (zero manual typing)",
    plumbob: "Yes — parses DBPF locally in browser",
    manual: "Manual entry only",
  },
  {
    feature: "Cost & paywalls",
    plumbob: "100% free, no subscriptions",
    manual: "Often gated behind monthly tiers",
  },
  {
    feature: "Account / login required",
    plumbob: "No — works offline in IndexedDB",
    manual: "Account required to save trees",
  },
  {
    feature: "Preserves EA-culled ancestors & ghosts",
    plumbob: "Yes — snapshots across re-imports",
    manual: "Manual tracking only",
  },
  {
    feature: "Multi-partner hubs & Life & Death rebirth arcs",
    plumbob: "Native layout support",
    manual: "Limited or tangled connectors",
  },
  {
    feature: "Spoiler-free public share links",
    plumbob: "Yes — strips secret lore server-side",
    manual: "All-or-nothing visibility",
  },
  {
    feature: "Data portability (JSON + GEDCOM 5.5.1 + PNG)",
    plumbob: "Full export anytime",
    manual: "Often locked to platform",
  },
] as const;

export function PlumTreeAlternativePage({
  onNavigate,
  onLoadDemo,
}: PlumTreeAlternativePageProps) {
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
          Plum Tree App Alternative
        </p>
        <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight text-parchment-50 sm:text-4xl">
          A free Plum Tree App alternative that reads your Sims 4{" "}
          <em className="font-normal text-brass-200 italic">.save file directly.</em>
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-parchment-300">
          Loved the Plum Tree App for tracking your dynasties, but tired of typing dozens of Sims,
          traits, and spouses by hand? Drop any{" "}
          <code className="rounded-[2px] border border-brass-400/20 bg-velvet-900 px-1.5 py-0.5 font-mono text-xs text-plumbob-200">
            Slot_XXXXXXXX.save
          </code>{" "}
          file into Plumbob Lineage to generate your entire family tree locally in seconds—free,
          private, and with no account wall.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate("/")}
            className="inline-flex items-center gap-2 rounded-[3px] bg-plumbob-400 px-4 py-2.5 text-xs font-semibold text-velvet-950 transition hover:bg-plumbob-300"
          >
            <FolderOpen className="h-4 w-4" />
            Drop Your .save File
          </button>
          <button
            type="button"
            onClick={onLoadDemo}
            className="inline-flex items-center gap-2 rounded-[3px] border border-brass-400/38 bg-velvet-900 px-4 py-2.5 text-xs font-semibold text-brass-200 transition hover:border-brass-300/65 hover:bg-velvet-850"
          >
            <Sparkles className="h-3.5 w-3.5 text-plumbob-400" />
            Try Demo Dynasty
          </button>
        </div>
      </header>

      {/* Open 3-column ruled summary strip */}
      <section className="grid gap-8 border-b border-brass-400/22 py-10 sm:grid-cols-3 sm:divide-x sm:divide-brass-400/18">
        {SUMMARY_POINTS.map((item, idx) => (
          <div key={item.title} className={idx > 0 ? "sm:pl-8" : ""}>
            <span className="font-display text-2xl text-brass-300/85 italic">{item.num}</span>
            <h2 className="font-display mt-2 text-base font-semibold text-parchment-50">
              {item.title}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-parchment-300">{item.body}</p>
          </div>
        ))}
      </section>

      {/* Open Archival Specification Table */}
      <section className="mt-12">
        <p className="font-mono text-[10px] tracking-[0.16em] text-brass-300 uppercase">
          Specification Comparison
        </p>
        <h2 className="font-display mt-1 text-2xl font-semibold text-parchment-50">
          How Plumbob Lineage compares to manual tree builders
        </h2>

        <div className="mt-6 overflow-x-auto border-y border-brass-400/28">
          <table className="w-full min-w-[540px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-brass-400/22 font-mono text-[10px] tracking-[0.14em] text-brass-300 uppercase">
                <th className="py-3 pr-4 font-semibold">Feature</th>
                <th className="px-4 py-3 font-semibold text-plumbob-300">Plumbob Lineage</th>
                <th className="py-3 pl-4 font-semibold text-parchment-400">Manual Tree Apps</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brass-400/14">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.feature}>
                  <td className="py-3.5 pr-4 font-medium text-parchment-100">{row.feature}</td>
                  <td className="px-4 py-3.5 text-plumbob-200">
                    <span className="inline-flex items-center gap-1.5">
                      <Check className="h-3.5 w-3.5 shrink-0 text-plumbob-400" />
                      {row.plumbob}
                    </span>
                  </td>
                  <td className="py-3.5 pl-4 text-parchment-400">
                    <span className="inline-flex items-center gap-1.5">
                      <X className="h-3.5 w-3.5 shrink-0 text-parchment-500" />
                      {row.manual}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom Callout */}
      <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-[3px] border border-brass-400/24 border-l-[3px] border-l-plumbob-400 bg-velvet-900/60 p-6">
        <div>
          <p className="font-display text-base font-semibold text-parchment-50">
            Ready to import your Sims 4 save in 10 seconds?
          </p>
          <p className="mt-1 text-xs text-parchment-400">
            Need help finding your{" "}
            <code className="font-mono text-plumbob-200">Slot_*.save</code> file? Check our quick
            guide.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => onNavigate("/guide")}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brass-200 transition hover:text-plumbob-300"
          >
            Find My Save File
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate("/")}
            className="inline-flex items-center gap-2 rounded-[3px] bg-plumbob-400 px-4 py-2.5 text-xs font-semibold text-velvet-950 transition hover:bg-plumbob-300"
          >
            Open Plumbob Lineage
          </button>
        </div>
      </div>
    </div>
  );
}

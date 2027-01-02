// High-intent SEO landing page: Sims 4 Legacy Challenge Tracker (Second-Monitor Playbook).

import { ArrowLeft, FolderOpen, Sparkles } from "lucide-react";
import type { PublicRoute } from "@/ui/SiteShell";

interface LegacyTrackerPageProps {
  onNavigate: (path: PublicRoute) => void;
  onLoadDemo: () => void;
}

const PLAYBOOK_ENTRIES = [
  {
    num: "01",
    spec: "File System Access",
    title: "Live Watch Saves/ Auto-Sync",
    description:
      "Keep Plumbob Lineage open on your second monitor. Every time you hit Save in The Sims 4, it automatically diffs your save and logs births, marriages, age-ups, and deaths in your Chronicle.",
  },
  {
    num: "02",
    spec: "Built-In Rulesets",
    title: "Legacy Challenge Checklists",
    description:
      "Track classic 10-Generation Legacy, Not So Berry, 100 Baby, Decades, or custom challenge goals right beside your family tree—no messy spreadsheets required.",
  },
  {
    num: "03",
    spec: "Play-Loop Tools",
    title: "Heir & Trait RNG Rollers",
    description:
      "Need to pick the next Legacy Heir, randomize traits, or roll a plot twist? Use the built-in companion roller and crown your chosen Sim with a brass Legacy Heir badge.",
  },
  {
    num: "04",
    spec: "Auto-Diff Feed",
    title: "Since You Last Played Chronicle",
    description:
      "Returning to a rotational save after a month away? Instantly see every milestone and household change that happened between saves.",
  },
  {
    num: "05",
    spec: "1200×630 Export",
    title: "Dynasty Recap PNGs",
    description:
      "Export a formatted heirloom recap card with generation counts, occult stats, featured portraits, and recent highlights—ready to post on Reddit, Tumblr, or Discord.",
  },
  {
    num: "06",
    spec: "Sanitized Sharing",
    title: "Spoiler-Free Share Links",
    description:
      "Running a Simblr story or YouTube Let's Play? Mark upcoming twists as 'Hidden Spoiler' or 'Secret in Lore' and share a live tree link that keeps your secrets safe.",
  },
] as const;

export function LegacyTrackerPage({ onNavigate, onLoadDemo }: LegacyTrackerPageProps) {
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
          Second-Monitor Playbook
        </p>
        <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight text-parchment-50 sm:text-4xl">
          The free Sims 4{" "}
          <em className="font-normal text-brass-200 italic">Legacy Challenge Tracker</em> &amp;
          Family Tree
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-parchment-300">
          Ditch the sprawling spreadsheets. Plumbob Lineage connects directly to your local Sims 4{" "}
          <code className="rounded-[2px] border border-brass-400/20 bg-velvet-900 px-1.5 py-0.5 font-mono text-xs text-plumbob-200">
            saves/
          </code>{" "}
          folder to track generations, challenge goals, culled ancestors, and portraits while you
          play—100% free and offline-ready.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate("/")}
            className="inline-flex items-center gap-2 rounded-[3px] bg-plumbob-400 px-4 py-2.5 text-xs font-semibold text-velvet-950 transition hover:bg-plumbob-300"
          >
            <FolderOpen className="h-4 w-4" />
            Import Your Legacy Save
          </button>
          <button
            type="button"
            onClick={onLoadDemo}
            className="inline-flex items-center gap-2 rounded-[3px] border border-brass-400/38 bg-velvet-900 px-4 py-2.5 text-xs font-semibold text-brass-200 transition hover:border-brass-300/65 hover:bg-velvet-850"
          >
            <Sparkles className="h-3.5 w-3.5 text-plumbob-400" />
            Explore Demo Dynasty
          </button>
        </div>
      </header>

      {/* Open 2-column numbered playbook ledger */}
      <section className="grid border-b border-brass-400/22 sm:grid-cols-2">
        {PLAYBOOK_ENTRIES.map((feat) => (
          <article
            key={feat.title}
            className="border-b border-brass-400/16 py-6 sm:odd:pr-7 sm:even:border-l sm:even:border-brass-400/16 sm:even:pl-7"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono text-[10px] tracking-[0.16em] text-brass-300 uppercase">
                {feat.num}
              </span>
              <span className="font-mono text-[10px] text-parchment-400">{feat.spec}</span>
            </div>
            <h2 className="font-display mt-2 text-lg font-semibold text-parchment-50">
              {feat.title}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-parchment-300">{feat.description}</p>
          </article>
        ))}
      </section>

      {/* Supported Challenges Margin Note */}
      <section className="mt-10 border-l-[3px] border-brass-400 pl-5">
        <h2 className="font-display text-xl font-semibold text-parchment-50">
          Works with every popular Sims 4 challenge
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-parchment-300">
          Whether you are on Generation 1 of <strong>Not So Berry</strong>, surviving the{" "}
          <strong>Decades Challenge</strong>, juggling toddlers in the{" "}
          <strong>100 Baby Challenge</strong>, or playing an occult{" "}
          <strong>Life &amp; Death</strong> rebirth dynasty, Plumbob Lineage adapts to your ruleset
          with custom goals, household filters, and MCCC townie cleanup.
        </p>
      </section>

      {/* Bottom CTA */}
      <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-[3px] border border-brass-400/24 border-l-[3px] border-l-plumbob-400 bg-velvet-900/60 p-6">
        <div>
          <p className="font-display text-base font-semibold text-parchment-50">
            Start tracking your legacy on your second monitor
          </p>
          <p className="mt-1 text-xs text-parchment-400">
            No login, no subscription, and your save files stay on your machine.
          </p>
        </div>
        <button
          type="button"
          onClick={onLoadDemo}
          className="inline-flex items-center gap-2 rounded-[3px] bg-plumbob-400 px-4 py-2.5 text-xs font-semibold text-velvet-950 transition hover:bg-plumbob-300"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Open Demo Dynasty
        </button>
      </div>
    </div>
  );
}

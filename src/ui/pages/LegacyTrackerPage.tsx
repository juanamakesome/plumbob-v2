// High-intent SEO landing page: Sims 4 Legacy Challenge Tracker & Second-Monitor Companion.

import {
  ArrowLeft,
  BookOpen,
  CheckSquare,
  Dices,
  FolderOpen,
  FolderSync,
  ImageDown,
  Share2,
  Sparkles,
} from "lucide-react";
import { BrassPhotoCorners, type PublicRoute } from "@/ui/SiteShell";

interface LegacyTrackerPageProps {
  onNavigate: (path: PublicRoute) => void;
  onLoadDemo: () => void;
}

const COMPANION_FEATURES = [
  {
    icon: FolderSync,
    title: "Live Watch Saves/ Auto-Sync",
    description:
      "Keep Plumbob Lineage open on your second monitor. Every time you hit Save in The Sims 4, it automatically diffs your save and logs births, marriages, age-ups, and deaths in your Chronicle.",
  },
  {
    icon: CheckSquare,
    title: "Built-In Legacy Challenge Checklists",
    description:
      "Track classic 10-Generation Legacy, Not So Berry, 100 Baby, Decades, or custom challenge goals right beside your family tree—no messy spreadsheets required.",
  },
  {
    icon: Dices,
    title: "Heir & Trait RNG Rollers",
    description:
      "Need to pick the next Legacy Heir, randomize traits, or roll a plot twist? Use the built-in companion roller and crown your chosen Sim with a brass Legacy Heir badge.",
  },
  {
    icon: BookOpen,
    title: "Since You Last Played Chronicle",
    description:
      "Returning to a rotational save after a month away? Instantly see every milestone and household change that happened between saves.",
  },
  {
    icon: ImageDown,
    title: "1200×630 Dynasty Recap PNGs",
    description:
      "Export a formatted heirloom recap card with generation counts, occult stats, featured portraits, and recent highlights—ready to post on Reddit, Tumblr, or Discord.",
  },
  {
    icon: Share2,
    title: "Spoiler-Free Share Links for Storytellers",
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

      <header className="mt-6">
        <p className="font-mono text-[11px] tracking-widest text-brass-300 uppercase">
          Second-Monitor Companion
        </p>
        <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight text-parchment-50 sm:text-4xl">
          The free Sims 4{" "}
          <span className="text-plumbob-300">Legacy Challenge Tracker</span> &amp; Family Tree
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-parchment-300">
          Ditch the sprawling spreadsheets. Plumbob Lineage connects directly to your local Sims 4{" "}
          <code className="rounded bg-velvet-800 px-1.5 py-0.5 font-mono text-xs text-plumbob-200">
            saves/
          </code>{" "}
          folder to track generations, challenge goals, culled ancestors, and portraits while you
          play—100% free and offline-ready.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate("/")}
            className="inline-flex items-center gap-2 rounded-xl bg-plumbob-400 px-4 py-2.5 text-xs font-semibold text-velvet-950 shadow-lg shadow-plumbob-500/20 transition hover:bg-plumbob-300"
          >
            <FolderOpen className="h-4 w-4" />
            Import Your Legacy Save
          </button>
          <button
            type="button"
            onClick={onLoadDemo}
            className="inline-flex items-center gap-2 rounded-xl border border-brass-400/35 bg-velvet-900/90 px-4 py-2.5 text-xs font-semibold text-brass-200 transition hover:border-brass-300/60 hover:bg-velvet-800"
          >
            <Sparkles className="h-3.5 w-3.5 text-plumbob-400" />
            Explore Demo Dynasty
          </button>
        </div>
      </header>

      {/* Feature Grid */}
      <section className="mt-10 grid gap-4 sm:grid-cols-2">
        {COMPANION_FEATURES.map((feat) => {
          const Icon = feat.icon;
          return (
            <article
              key={feat.title}
              className="scrapbook-plate relative rounded-2xl border border-brass-400/20 p-5"
            >
              <BrassPhotoCorners className="opacity-65" />
              <Icon className="h-4 w-4 text-plumbob-400" />
              <h2 className="font-display mt-3 text-base font-semibold text-parchment-50">
                {feat.title}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-parchment-300">{feat.description}</p>
            </article>
          );
        })}
      </section>

      {/* Supported Challenges Callout */}
      <section className="mt-10 rounded-2xl border border-brass-400/22 bg-velvet-900/75 p-6">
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
      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-plumbob-400/25 bg-velvet-900/80 p-6">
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
          className="inline-flex items-center gap-2 rounded-xl bg-plumbob-400 px-4 py-2.5 text-xs font-semibold text-velvet-950 transition hover:bg-plumbob-300"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Open Demo Dynasty
        </button>
      </div>
    </div>
  );
}

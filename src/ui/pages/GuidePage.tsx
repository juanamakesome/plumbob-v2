// Two-column Field Manual & FAQ page for Plumbob Lineage.

import { ArrowLeft, Sparkles } from "lucide-react";
import type { PublicRoute } from "@/ui/SiteShell";

interface GuidePageProps {
  onNavigate: (path: PublicRoute) => void;
  onLoadDemo: () => void;
}

const MANUAL_ENTRIES = [
  {
    num: "01",
    title: "Live Watch Saves/ (Second Monitor)",
    spec: "Chrome · Edge · Brave",
    body: (
      <>
        Click <strong>Watch Saves/</strong> in the workspace header and grant read-only access to
        your <code className="font-mono text-plumbob-200">saves/</code> folder. Whenever you save
        in-game, Plumbob Lineage automatically re-parses the slot and logs new births, marriages,
        age-ups, and deaths in the <strong>Chronicle</strong> tab.
      </>
    ),
  },
  {
    num: "02",
    title: "Instant Ctrl+V Portrait Cropping",
    spec: "WebP · Local IndexedDB",
    body: (
      <>
        Click any Sim card to open their dossier, click their portrait mount, and press{" "}
        <kbd className="rounded-[2px] border border-brass-400/35 bg-velvet-950 px-1.5 py-0.5 font-mono text-[10px] text-parchment-200">
          Ctrl+V
        </kbd>{" "}
        (or drop a file from your Screenshots folder). Pan and zoom to frame their face; it
        compresses cleanly to WebP offline.
      </>
    ),
  },
  {
    num: "03",
    title: "Locking Custom Lore & Rebirth Links",
    spec: "Survives Re-Imports",
    body: (
      <>
        Added an affair, step-parent, or <em>Life &amp; Death</em> rebirth link manually? Locked
        edges and custom notes are preserved across every future save re-import so the game never
        overwrites your story.
      </>
    ),
  },
  {
    num: "04",
    title: "Backups, Recap PNGs & GEDCOM",
    spec: "Portable Open Formats",
    body: (
      <>
        Use the <strong>Export</strong> menu anytime to download a Full Family Tree Poster PNG, a
        1200×630 Dynasty Recap PNG, a complete portable{" "}
        <code className="font-mono text-brass-200">.plumbob.json</code> backup (including
        portraits), or a standard GEDCOM 5.5.1{" "}
        <code className="font-mono text-parchment-200">.ged</code> file.
      </>
    ),
  },
];

const FAQS = [
  {
    q: "Does Plumbob Lineage upload my .save file to a server?",
    a: "No. Your .save file is read and decompressed (DBPF v2.1 + RefPack + Protobuf) entirely inside a local Web Worker in your browser. It never leaves your computer unless you explicitly sign in and click 'Sync to Cloud' or 'Create Share Link' for the extracted tree data.",
  },
  {
    q: "Which file should I pick inside my saves/ folder?",
    a: "Pick a file ending in .save (for example, Slot_00000002.save). Skip files ending in .save.ver0 through .save.ver4—those are Sims 4 automatic rollback backups. Sort by 'Date modified' descending to find your most recent save at the top.",
  },
  {
    q: "Why does Watch Saves/ only work in Chrome, Edge, or Brave?",
    a: "Auto-watching uses the browser File System Access API (read-only permission to your saves/ folder), which is currently supported in Chromium-based desktop browsers. On Firefox or Safari, you can click 'Re-import' in the workspace header anytime—your portraits, notes, locked edges, and archived ancestors are preserved automatically.",
  },
  {
    q: "What happens when EA culls an older ghost or ancestor?",
    a: "When you re-import a newer save from the same slot, Plumbob Lineage detects Sims who existed previously and marks them as archived rather than deleting them. Their portraits, lore notes, and parent/child connections stay intact in your scrapbook.",
  },
  {
    q: "How do I filter out MCCC or Neighborhood Stories townie chaos?",
    a: "Open the left Sidebar inside any tree and toggle 'Hide MCCC autonomous' or 'Hide NPCs', or switch the Household / Family Group dropdown to focus solely on your played dynasty.",
  },
  {
    q: "How do spoiler-free public share links work?",
    a: "Any relationship edge marked 'Hidden Spoiler' or 'Secret in Lore' (plus raw save relationship bit flags) is stripped before export or publishing. Viewers of a shared link can explore the tree and optionally save a local copy, without seeing secret twists.",
  },
];

export function GuidePage({ onNavigate, onLoadDemo }: GuidePageProps) {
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

      <header className="mt-6 border-b border-brass-400/22 pb-8">
        <p className="font-mono text-[11px] tracking-[0.18em] text-brass-300 uppercase">
          Field Manual &amp; FAQ
        </p>
        <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight text-parchment-50 sm:text-4xl">
          How to get the most out of Plumbob Lineage
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-parchment-300">
          Everything you need to locate your Sims 4 saves, set up live second-monitor watching,
          crop heirloom portraits, and keep backups safe.
        </p>
      </header>

      <div className="mt-10 grid gap-10 lg:grid-cols-12">
        {/* Sticky Chapter Index */}
        <aside className="lg:col-span-3">
          <div className="lg:sticky lg:top-24">
            <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-brass-300 uppercase">
              Contents
            </p>
            <nav
              aria-label="Guide sections"
              className="mt-3 flex flex-col space-y-2 border-l border-brass-400/22 pl-3.5 text-xs"
            >
              <a
                href="#save-paths"
                className="text-parchment-300 transition hover:text-plumbob-200"
              >
                §1 Save File Locations
              </a>
              <a
                href="#companion-features"
                className="text-parchment-300 transition hover:text-plumbob-200"
              >
                §2 Companion &amp; Portraits
              </a>
              <a
                href="#troubleshooting"
                className="text-parchment-300 transition hover:text-plumbob-200"
              >
                §3 Frequently Asked
              </a>
            </nav>

            <div className="mt-8 border-t border-brass-400/18 pt-5">
              <p className="font-display text-sm font-semibold text-parchment-100">
                Try without a save
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-parchment-400">
                Explore the Ravencroft-Vatore demo dynasty first.
              </p>
              <button
                type="button"
                onClick={onLoadDemo}
                className="mt-3 inline-flex items-center gap-1.5 rounded-[3px] bg-plumbob-400 px-3.5 py-2 text-xs font-semibold text-velvet-950 transition hover:bg-plumbob-300"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Open Demo
              </button>
            </div>
          </div>
        </aside>

        {/* Main Manual Body */}
        <div className="space-y-14 lg:col-span-9">
          {/* §1 Save File Locations */}
          <section id="save-paths" className="scroll-mt-24">
            <p className="font-mono text-[10px] tracking-[0.16em] text-brass-300 uppercase">
              Section I
            </p>
            <h2 className="font-display mt-1 text-2xl font-semibold text-parchment-50">
              Where to find your Sims 4 .save files
            </h2>

            <div className="mt-5 grid divide-y divide-brass-400/18 rounded-[3px] border border-brass-400/24 bg-velvet-900/50 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              <div className="p-4">
                <p className="font-mono text-[10px] tracking-[0.16em] text-brass-300 uppercase">
                  Windows
                </p>
                <code className="mt-2 block break-all rounded-[2px] border border-brass-400/16 bg-velvet-950 px-3 py-2 font-mono text-xs text-plumbob-200">
                  C:\Users\&lt;You&gt;\Documents\Electronic Arts\The Sims 4\saves\
                </code>
              </div>
              <div className="p-4">
                <p className="font-mono text-[10px] tracking-[0.16em] text-brass-300 uppercase">
                  macOS
                </p>
                <code className="mt-2 block break-all rounded-[2px] border border-brass-400/16 bg-velvet-950 px-3 py-2 font-mono text-xs text-plumbob-200">
                  ~/Documents/Electronic Arts/The Sims 4/saves/
                </code>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-parchment-400">
              Tip: If you use OneDrive on Windows, check inside{" "}
              <span className="font-mono text-parchment-300">
                OneDrive\Documents\Electronic Arts\...
              </span>
              . In-game, hovering over the Load Game save card shows its exact Slot number.
            </p>
          </section>

          {/* §2 Companion & Portraits (Ruled Numbered Index) */}
          <section id="companion-features" className="scroll-mt-24">
            <p className="font-mono text-[10px] tracking-[0.16em] text-brass-300 uppercase">
              Section II
            </p>
            <h2 className="font-display mt-1 text-2xl font-semibold text-parchment-50">
              Companion workflow &amp; archival features
            </h2>

            <div className="mt-5 divide-y divide-brass-400/16 border-y border-brass-400/22">
              {MANUAL_ENTRIES.map((entry) => (
                <article key={entry.num} className="py-5 sm:grid sm:grid-cols-12 sm:gap-6">
                  <div className="sm:col-span-4">
                    <span className="font-mono text-[10px] tracking-[0.16em] text-brass-300 uppercase">
                      {entry.num} · {entry.spec}
                    </span>
                    <h3 className="font-display mt-1 text-base font-semibold text-parchment-50">
                      {entry.title}
                    </h3>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-parchment-300 sm:col-span-8 sm:mt-0">
                    {entry.body}
                  </p>
                </article>
              ))}
            </div>
          </section>

          {/* §3 FAQ (Open Ruled Accordion) */}
          <section id="troubleshooting" className="scroll-mt-24">
            <p className="font-mono text-[10px] tracking-[0.16em] text-brass-300 uppercase">
              Section III
            </p>
            <h2 className="font-display mt-1 text-2xl font-semibold text-parchment-50">
              Frequently Asked Questions
            </h2>

            <div className="mt-5 divide-y divide-brass-400/18 border-y border-brass-400/24">
              {FAQS.map((item) => (
                <details key={item.q} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-baseline justify-between gap-4 font-display text-sm font-semibold text-parchment-50 transition group-hover:text-plumbob-200">
                    <span>{item.q}</span>
                    <span className="shrink-0 font-mono text-xs text-brass-300 group-open:hidden">
                      +
                    </span>
                    <span className="hidden shrink-0 font-mono text-xs text-plumbob-300 group-open:inline">
                      −
                    </span>
                  </summary>
                  <p className="mt-2.5 pr-6 text-xs leading-relaxed text-parchment-300">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

// User Guide & FAQ page for Plumbob Lineage.

import {
  ArrowLeft,
  Camera,
  Download,
  FolderOpen,
  FolderSync,
  HelpCircle,
  Shield,
  Sparkles,
} from "lucide-react";
import { BrassPhotoCorners, type PublicRoute } from "@/ui/SiteShell";

interface GuidePageProps {
  onNavigate: (path: PublicRoute) => void;
  onLoadDemo: () => void;
}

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

      {/* Where to find .save files */}
      <section className="scrapbook-plate relative mt-10 rounded-2xl border border-brass-400/24 p-6">
        <BrassPhotoCorners />
        <div className="flex items-center gap-2.5">
          <FolderOpen className="h-4 w-4 text-plumbob-400" />
          <h2 className="font-display text-xl font-semibold text-parchment-50">
            1. Where to find your Sims 4 .save files
          </h2>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-brass-400/18 bg-velvet-950/80 p-4">
            <p className="font-mono text-[10px] tracking-wider text-brass-300 uppercase">Windows</p>
            <code className="mt-2 block break-all rounded-lg bg-velvet-900 px-3 py-2 font-mono text-xs text-plumbob-200">
              C:\Users\&lt;You&gt;\Documents\Electronic Arts\The Sims 4\saves\
            </code>
          </div>
          <div className="rounded-xl border border-brass-400/18 bg-velvet-950/80 p-4">
            <p className="font-mono text-[10px] tracking-wider text-brass-300 uppercase">macOS</p>
            <code className="mt-2 block break-all rounded-lg bg-velvet-900 px-3 py-2 font-mono text-xs text-plumbob-200">
              ~/Documents/Electronic Arts/The Sims 4/saves/
            </code>
          </div>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-parchment-400">
          Tip: If you use OneDrive on Windows, check inside{" "}
          <span className="font-mono text-parchment-300">OneDrive\Documents\Electronic Arts\...</span>
          . In-game, hovering over the Load Game save card shows its exact Slot number.
        </p>
      </section>

      {/* Feature walkthrough cards */}
      <section className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="heirloom-surface rounded-2xl border border-brass-400/20 p-5">
          <FolderSync className="h-4 w-4 text-plumbob-400" />
          <h3 className="font-display mt-3 text-base font-semibold text-parchment-50">
            Live Watch Saves/ (Second Monitor)
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-parchment-300">
            Click <strong>Watch Saves/</strong> in the workspace header and grant read-only access
            to your <code className="font-mono text-plumbob-200">saves/</code> folder. Whenever you
            save in-game, Plumbob Lineage automatically re-parses the slot and logs new births,
            marriages, age-ups, and deaths in the <strong>Chronicle</strong> tab.
          </p>
        </div>

        <div className="heirloom-surface rounded-2xl border border-brass-400/20 p-5">
          <Camera className="h-4 w-4 text-brass-300" />
          <h3 className="font-display mt-3 text-base font-semibold text-parchment-50">
            Instant Ctrl+V Portrait Cropping
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-parchment-300">
            Click any Sim card to open their drawer, hit <strong>Set Portrait</strong>, and press{" "}
            <kbd className="rounded border border-brass-400/30 bg-velvet-950 px-1.5 py-0.5 font-mono text-[10px] text-parchment-200">
              Ctrl+V
            </kbd>{" "}
            (or drop a screenshot from your Screenshots folder). Pan and zoom to frame their face;
            it compresses cleanly to WebP in IndexedDB.
          </p>
        </div>

        <div className="heirloom-surface rounded-2xl border border-brass-400/20 p-5">
          <Shield className="h-4 w-4 text-plumbob-400" />
          <h3 className="font-display mt-3 text-base font-semibold text-parchment-50">
            Locking Custom Lore &amp; Rebirth Links
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-parchment-300">
            Added an affair, step-parent, or <em>Life &amp; Death</em> rebirth link manually? Locked
            edges and custom notes are preserved across every future save re-import so the game
            never overwrites your story.
          </p>
        </div>

        <div className="heirloom-surface rounded-2xl border border-brass-400/20 p-5">
          <Download className="h-4 w-4 text-brass-300" />
          <h3 className="font-display mt-3 text-base font-semibold text-parchment-50">
            Backups, Recap PNGs &amp; GEDCOM
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-parchment-300">
            Use the <strong>Export</strong> menu anytime to download a 1200×630 Dynasty Recap PNG, a
            complete portable <code className="font-mono text-brass-200">.plumbob.json</code>{" "}
            backup (including portraits), or a standard GEDCOM 5.5.1{" "}
            <code className="font-mono text-parchment-200">.ged</code> file.
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section id="troubleshooting" className="mt-12">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-4 w-4 text-brass-300" />
          <h2 className="font-display text-2xl font-semibold text-parchment-50">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="mt-5 space-y-3">
          {FAQS.map((item) => (
            <details
              key={item.q}
              className="group rounded-xl border border-brass-400/18 bg-velvet-900/75 px-5 py-4 open:border-brass-400/35"
            >
              <summary className="cursor-pointer list-none font-display text-sm font-semibold text-parchment-50 transition group-hover:text-plumbob-200">
                {item.q}
              </summary>
              <p className="mt-2.5 text-xs leading-relaxed text-parchment-300">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Bottom CTA */}
      <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-brass-400/22 bg-velvet-900/80 p-6">
        <div>
          <p className="font-display text-base font-semibold text-parchment-50">
            Want to see everything in action first?
          </p>
          <p className="mt-1 text-xs text-parchment-400">
            Launch the built-in Ravencroft-Vatore demo tree—no save file needed.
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

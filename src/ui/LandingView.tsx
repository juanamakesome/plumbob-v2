// Zero-login landing page: Heirloom Velvet & Brass editorial layout.
// Drop a .save file, import a JSON backup, reopen a local tree, or explore the demo dynasty.

import {
  ArrowRight,
  BookMarked,
  Database,
  FolderOpen,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { useState } from "react";
import type { SaveProfile } from "@/model/types";
import { PlumbobMark } from "@/ui/PlumbobMark";

interface LandingViewProps {
  savedProfiles: SaveProfile[];
  parsingState: { active: boolean; step: string; percent: number };
  error: string | null;
  onSelectSaveFile: (file: File) => void;
  onImportJsonFile: (file: File) => void;
  onLoadDemo: () => void;
  onOpenSaved: (id: string) => void;
  onDeleteSaved: (id: string) => void;
}

export function LandingView({
  savedProfiles,
  parsingState,
  error,
  onSelectSaveFile,
  onImportJsonFile,
  onLoadDemo,
  onOpenSaved,
  onDeleteSaved,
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
    <div className="relative min-h-screen overflow-x-hidden bg-velvet-950 text-parchment-100">
      {/* Atmospheric emerald & antique brass vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "radial-gradient(60% 45% at 78% 12%, rgba(51, 216, 142, 0.09) 0%, transparent 70%), radial-gradient(50% 40% at 18% 85%, rgba(204, 168, 104, 0.07) 0%, transparent 70%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-45"
        style={{
          backgroundImage: "radial-gradient(rgba(204, 168, 104, 0.16) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />

      <div className="relative mx-auto max-w-5xl px-6 py-10 sm:py-16">
        {/* Top Brand Bar */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <PlumbobMark size="md" />
            <div>
              <span className="font-display text-lg font-semibold tracking-tight text-parchment-50">
                Plumbob Lineage
              </span>
              <span className="ml-2 rounded-full border border-brass-400/30 bg-brass-500/10 px-2 py-0.5 text-[10px] font-semibold tracking-widest text-brass-300 uppercase">
                Local Edition
              </span>
            </div>
          </div>

          <div className="hidden items-center gap-2 text-xs text-parchment-400 sm:flex">
            <ShieldCheck className="h-3.5 w-3.5 text-plumbob-400" />
            <span>100% in-browser · Zero uploads</span>
          </div>
        </header>

        {/* Asymmetric Editorial Hero */}
        <section className="mt-12 grid items-center gap-10 lg:grid-cols-12">
          {/* Left: Story & Actions */}
          <div className="lg:col-span-6">
            <p className="text-[11px] font-semibold tracking-[0.2em] text-brass-300/90 uppercase">
              Sims 4 Family Tree &amp; Second-Monitor Companion
            </p>
            <h1 className="font-display mt-3 text-4xl leading-[1.1] font-semibold tracking-tight text-parchment-50 sm:text-5xl">
              Every affair, rebirth, and dynasty —{" "}
              <span className="italic text-plumbob-300">bound like an heirloom.</span>
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-parchment-300">
              Drop any Sims 4 <code className="rounded bg-velvet-800 px-1.5 py-0.5 text-xs text-plumbob-200">.save</code>{" "}
              file to map multi-household bloodlines, track &ldquo;Since You Last Played&rdquo;
              chronicles, crop in-game portraits, and preserve Sims even after EA culls them.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <label className="group inline-flex cursor-pointer items-center gap-2 rounded-xl bg-plumbob-400 px-5 py-3 text-sm font-semibold text-velvet-950 shadow-lg shadow-plumbob-500/20 transition hover:bg-plumbob-300 active:scale-[0.98]">
                <FolderOpen className="h-4 w-4" />
                Choose .save File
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

              <button
                type="button"
                onClick={onLoadDemo}
                className="group inline-flex items-center gap-2 rounded-xl border border-brass-400/35 bg-velvet-900/90 px-4 py-3 text-sm font-medium text-parchment-100 transition hover:border-brass-300/70 hover:bg-velvet-800 active:scale-[0.98]"
              >
                Explore Demo Dynasty
                <ArrowRight className="h-4 w-4 text-brass-300 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>

            <div className="mt-4">
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-parchment-400 transition hover:text-parchment-100">
                <Database className="h-3.5 w-3.5 text-brass-400/80" />
                Or restore a <span className="underline decoration-brass-400/40 underline-offset-4">.plumbob.json backup</span>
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
            </div>
          </div>

          {/* Right: Heirloom Drop Altar */}
          <div className="lg:col-span-6">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              className={`heirloom-surface relative overflow-hidden rounded-2xl border p-8 text-center transition-all duration-200 ${
                dragOver
                  ? "scale-[1.01] border-plumbob-400 shadow-2xl shadow-plumbob-500/20"
                  : "border-brass-400/25 hover:border-brass-300/45"
              }`}
            >
              {/* Decorative antique brass corner brackets */}
              <span className="pointer-events-none absolute top-3 left-3 h-4 w-4 rounded-tl border-t border-l border-brass-400/45" />
              <span className="pointer-events-none absolute top-3 right-3 h-4 w-4 rounded-tr border-t border-r border-brass-400/45" />
              <span className="pointer-events-none absolute bottom-3 left-3 h-4 w-4 rounded-bl border-b border-l border-brass-400/45" />
              <span className="pointer-events-none absolute right-3 bottom-3 h-4 w-4 rounded-br border-r border-b border-brass-400/45" />

              {/* Subtle lineage motif background SVG */}
              <svg
                aria-hidden="true"
                viewBox="0 0 280 88"
                className="mx-auto mb-3 h-14 w-56 opacity-60"
              >
                <path
                  d="M68 24 H212 M140 24 V56 M140 56 C140 68, 92 60, 92 74 M140 56 C140 68, 188 60, 188 74"
                  fill="none"
                  stroke="#cca868"
                  strokeOpacity="0.45"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                <circle cx="140" cy="24" r="5" fill="#101815" stroke="#33d88e" strokeWidth="1.8" />
                <circle cx="140" cy="24" r="2" fill="#33d88e" />
                <rect x="44" y="14" width="48" height="20" rx="6" fill="#15201c" stroke="#cca868" strokeOpacity="0.45" />
                <rect x="188" y="14" width="48" height="20" rx="6" fill="#15201c" stroke="#cca868" strokeOpacity="0.45" />
                <rect x="68" y="68" width="48" height="16" rx="5" fill="#15201c" stroke="#33d88e" strokeOpacity="0.45" />
                <rect x="164" y="68" width="48" height="16" rx="5" fill="#15201c" stroke="#33d88e" strokeOpacity="0.45" />
              </svg>

              <div className="flex justify-center">
                <PlumbobMark size="lg" animated />
              </div>

              <h2 className="font-display mt-4 text-xl font-semibold text-parchment-50">
                Drop your <span className="text-plumbob-300">.save</span> file here
              </h2>
              <p className="mx-auto mt-1.5 max-w-xs text-xs leading-relaxed text-parchment-400">
                Parsed privately in a Web Worker. Find saves in{" "}
                <span className="text-parchment-200">Documents / Electronic Arts / The Sims 4 / saves</span>.
              </p>

              {parsingState.active ? (
                <div className="mx-auto mt-5 max-w-xs">
                  <div className="flex items-center justify-between text-xs text-plumbob-300">
                    <span className="truncate">{parsingState.step}</span>
                    <span className="ml-2 font-mono">{parsingState.percent}%</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-velvet-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-plumbob-500 to-plumbob-300 transition-all duration-200"
                      style={{ width: `${Math.max(8, parsingState.percent)}%` }}
                    />
                  </div>
                </div>
              ) : (
                <div className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-velvet-700 bg-velvet-950/70 px-3 py-1 text-[11px] text-parchment-400">
                  <Upload className="h-3 w-3 text-brass-400" />
                  Supports Slot_*.save &amp; .plumbob.json
                </div>
              )}

              {error && (
                <p className="mt-4 rounded-xl border border-rose-500/35 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
                  {error}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Local Saved Dynasty Volumes */}
        {savedProfiles.length > 0 && (
          <section className="mt-14">
            <div className="flex items-center gap-2">
              <BookMarked className="h-4 w-4 text-brass-400" />
              <h3 className="font-display text-base font-semibold text-parchment-100">
                Your Local Chronicles
              </h3>
              <span className="text-xs text-parchment-500">({savedProfiles.length})</span>
            </div>

            <div className="mt-3.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {savedProfiles.map((p) => (
                <div
                  key={p.id}
                  onClick={() => onOpenSaved(p.id)}
                  className="heirloom-surface group flex cursor-pointer items-center justify-between rounded-xl border border-brass-400/20 p-4 transition-all hover:-translate-y-0.5 hover:border-plumbob-400/50"
                >
                  <div className="min-w-0 pr-2">
                    <p className="font-display truncate text-base font-semibold text-parchment-50 group-hover:text-plumbob-200">
                      {p.name}
                    </p>
                    <p className="mt-1 text-[11px] text-parchment-400">
                      Slot {p.saveSlotId} · {new Date(p.updatedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    title="Delete local tree"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSaved(p.id);
                    }}
                    className="rounded-lg p-1.5 text-parchment-500 opacity-0 transition hover:bg-rose-950/60 hover:text-rose-300 group-hover:opacity-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Understated Editorial Capabilities Strip */}
        <footer className="mt-16 grid gap-6 border-t border-brass-400/15 pt-8 text-xs text-parchment-400 sm:grid-cols-3">
          <div>
            <p className="font-display text-sm font-semibold text-parchment-100">
              Pairing-Group Branching
            </p>
            <p className="mt-1.5 leading-relaxed">
              Children with different partners branch cleanly from separate hubs — affairs, divorces,
              and blended households stay legible.
            </p>
          </div>
          <div>
            <p className="font-display text-sm font-semibold text-parchment-100">
              EA-Culling Protection
            </p>
            <p className="mt-1.5 leading-relaxed">
              Re-importing a save preserves locked edges, <em className="text-parchment-200">Life &amp; Death</em>{" "}
              rebirth links, and auto-archives Sims purged by the game.
            </p>
          </div>
          <div>
            <p className="font-display text-sm font-semibold text-parchment-100">
              Second-Monitor Companion
            </p>
            <p className="mt-1.5 leading-relaxed">
              Watch your <code className="text-parchment-200">saves/</code> folder read-only for
              live Chronicles, Legacy Challenge checklists, RNG rolls, and 1200×630 Recap Cards.
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}

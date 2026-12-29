// Clean, no-fluff local workspace launcher.
// Drop a .save file, open a recent local tree, restore JSON, or load the demo.

import { Database, FolderOpen, Trash2, Upload } from "lucide-react";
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
    <div className="relative min-h-screen bg-velvet-950 text-parchment-100">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "radial-gradient(55% 40% at 50% 0%, rgba(51, 216, 142, 0.06) 0%, transparent 70%)",
        }}
      />

      <div className="relative mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-12">
        {/* Minimal brand header */}
        <div className="flex items-center gap-2.5">
          <PlumbobMark size="md" animated />
          <span className="font-display text-xl font-semibold tracking-tight text-parchment-50">
            Plumbob Lineage
          </span>
        </div>

        {/* Direct heading */}
        <h1 className="font-display mt-6 text-3xl font-semibold tracking-tight text-parchment-50 sm:text-4xl">
          Open a Sims 4 save.
        </h1>
        <p className="mt-2 max-w-xl text-sm text-parchment-300">
          Reads <code className="rounded bg-velvet-800 px-1.5 py-0.5 text-xs text-plumbob-200">.save</code>{" "}
          files directly in your browser. Nothing gets uploaded and no account is required.
        </p>

        {/* Tactile file drop surface */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          className={`heirloom-surface mt-7 rounded-2xl border p-8 transition-all duration-150 ${
            dragOver
              ? "border-plumbob-400 bg-velvet-850/90 shadow-2xl shadow-plumbob-500/15"
              : "border-brass-400/22 hover:border-brass-400/40"
          }`}
        >
          {parsingState.active ? (
            <div className="py-4">
              <div className="flex items-center justify-between text-xs text-plumbob-300">
                <span className="truncate">{parsingState.step}</span>
                <span className="ml-2 font-mono">{parsingState.percent}%</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-velvet-800">
                <div
                  className="h-full rounded-full bg-plumbob-400 transition-all duration-200"
                  style={{ width: `${Math.max(8, parsingState.percent)}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-brass-400/25 bg-velvet-950/80 text-plumbob-300">
                  <Upload className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-parchment-50">
                    Drop a <span className="text-plumbob-300">.save</span> or{" "}
                    <span className="text-brass-200">.json</span> file here
                  </p>
                  <p className="mt-1 text-xs text-parchment-400">
                    Usually in{" "}
                    <span className="font-mono text-[11px] text-parchment-300">
                      Documents/Electronic Arts/The Sims 4/saves
                    </span>
                  </p>
                </div>
              </div>

              <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-plumbob-400 px-4 py-2.5 text-sm font-semibold text-velvet-950 transition hover:bg-plumbob-300 active:scale-[0.98]">
                <FolderOpen className="h-4 w-4" />
                Choose File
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

          {error && (
            <p className="mt-4 rounded-xl border border-rose-500/35 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
              {error}
            </p>
          )}
        </div>

        {/* Secondary actions row */}
        <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-parchment-400">
          <button
            type="button"
            onClick={onLoadDemo}
            className="font-medium text-parchment-200 underline decoration-brass-400/40 underline-offset-4 transition hover:text-plumbob-300 hover:decoration-plumbob-400"
          >
            Load demo tree
          </button>

          <span className="text-velvet-700">/</span>

          <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-parchment-300 transition hover:text-parchment-50">
            <Database className="h-3.5 w-3.5 text-brass-400/80" />
            Import JSON backup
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

        {/* Recent local trees */}
        {savedProfiles.length > 0 && (
          <section className="mt-10">
            <h2 className="text-xs font-semibold tracking-wider text-parchment-400 uppercase">
              Recent trees ({savedProfiles.length})
            </h2>

            <div className="mt-2.5 divide-y divide-brass-400/12 overflow-hidden rounded-xl border border-brass-400/18 bg-velvet-900/75">
              {savedProfiles.map((p) => (
                <div
                  key={p.id}
                  onClick={() => onOpenSaved(p.id)}
                  className="group flex cursor-pointer items-center justify-between px-4 py-3 transition hover:bg-velvet-800/80"
                >
                  <div className="min-w-0 pr-3">
                    <p className="font-display truncate text-sm font-semibold text-parchment-50 group-hover:text-plumbob-200">
                      {p.name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-parchment-400">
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
                    className="rounded-lg p-1.5 text-parchment-500 opacity-0 transition hover:bg-rose-950/60 hover:text-rose-300 group-hover:opacity-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

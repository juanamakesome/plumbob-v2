// Zero-login landing page: drop a .save file, import JSON backup,
// reopen a locally saved tree, or launch the built-in demo dynasty.

import { Database, FolderOpen, ShieldCheck, Sparkles, Trash2, Upload } from "lucide-react";
import { useState } from "react";
import type { SaveProfile } from "@/model/types";

interface LandingViewProps {
  savedProfiles: SaveProfile[];
  importDepth: 1 | 2 | 3 | 4;
  parsingState: { active: boolean; step: string; percent: number };
  error: string | null;
  onImportDepthChange: (depth: 1 | 2 | 3 | 4) => void;
  onSelectSaveFile: (file: File) => void;
  onImportJsonFile: (file: File) => void;
  onLoadDemo: () => void;
  onOpenSaved: (id: string) => void;
  onDeleteSaved: (id: string) => void;
}

export function LandingView({
  savedProfiles,
  importDepth,
  parsingState,
  error,
  onImportDepthChange,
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
    <div className="min-h-screen bg-stone-950 text-stone-100">
      <div className="mx-auto max-w-4xl px-6 py-12">
        {/* Hero */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-400">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-stone-50">
              Plumbob Lineage <span className="text-emerald-400">v2</span>
            </h1>
            <p className="text-xs text-stone-400">
              Free, local-first Sims 4 `.save` family tree &amp; second-monitor companion
            </p>
          </div>
        </div>

        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          className={`mt-8 rounded-2xl border-2 border-dashed p-10 text-center transition ${
            dragOver
              ? "border-emerald-400 bg-emerald-950/20"
              : "border-stone-700/80 bg-stone-900/50 hover:border-emerald-500/60"
          }`}
        >
          <Upload className="mx-auto h-9 w-9 text-emerald-400" />
          <h2 className="mt-3 text-lg font-semibold text-stone-100">
            Drop a Sims 4 <code className="text-emerald-300">.save</code> file here
          </h2>
          <p className="mx-auto mt-1.5 max-w-lg text-sm text-stone-400">
            Parsed 100% locally in your browser via a Web Worker. Your save file never leaves your
            machine — no account, no subscription, no uploads.
          </p>

          {/* Import Scope Selector */}
          <div className="mt-4 inline-flex items-center gap-2 rounded-xl border border-stone-800 bg-stone-950/80 px-3 py-1.5 text-xs">
            <span className="text-stone-400">Import scope:</span>
            <select
              value={importDepth}
              onChange={(e) => onImportDepthChange(Number(e.target.value) as 1 | 2 | 3 | 4)}
              className="rounded-md bg-stone-900 px-2 py-0.5 font-medium text-emerald-300 focus:outline-none"
            >
              <option value={1}>Active Household Only</option>
              <option value={2}>Played Families + Kin (Default)</option>
              <option value={4}>Entire Save World (All Dynasties)</option>
            </select>
          </div>

          {parsingState.active ? (
            <div className="mx-auto mt-6 max-w-md">
              <div className="flex items-center justify-between text-xs text-emerald-300">
                <span>{parsingState.step}</span>
                <span>{parsingState.percent}%</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-stone-800">
                <div
                  className="h-full bg-emerald-400 transition-all duration-200"
                  style={{ width: `${Math.max(6, parsingState.percent)}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-stone-950 transition hover:bg-emerald-400">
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
                className="inline-flex items-center gap-2 rounded-xl border border-stone-700 bg-stone-800/90 px-4 py-2.5 text-sm font-medium text-stone-100 transition hover:border-emerald-500/60 hover:bg-stone-800"
              >
                <Sparkles className="h-4 w-4 text-amber-400" />
                Explore Demo Dynasty
              </button>

              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-stone-800 bg-stone-900 px-4 py-2.5 text-sm font-medium text-stone-300 transition hover:border-stone-600 hover:text-white">
                <Database className="h-4 w-4 text-stone-400" />
                Import JSON Backup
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
          )}

          {error && (
            <p className="mt-4 rounded-lg border border-rose-500/30 bg-rose-950/40 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}
        </div>

        {/* Local Saved Trees */}
        {savedProfiles.length > 0 && (
          <section className="mt-8">
            <h3 className="text-xs font-semibold tracking-wider text-stone-400 uppercase">
              Saved Locally in Browser ({savedProfiles.length})
            </h3>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {savedProfiles.map((p) => (
                <div
                  key={p.id}
                  onClick={() => onOpenSaved(p.id)}
                  className="group flex cursor-pointer items-center justify-between rounded-xl border border-stone-800 bg-stone-900/60 p-3.5 transition hover:border-emerald-500/50 hover:bg-stone-900"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-stone-100">{p.name}</p>
                    <p className="mt-0.5 text-xs text-stone-400">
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
                    className="rounded-lg p-1.5 text-stone-500 opacity-0 transition hover:bg-rose-950/60 hover:text-rose-400 group-hover:opacity-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Feature highlights */}
        <div className="mt-10 grid gap-4 text-xs text-stone-400 sm:grid-cols-3">
          <div className="rounded-xl border border-stone-800/80 bg-stone-900/40 p-4">
            <p className="font-semibold text-stone-200">Pairing-Group Branching</p>
            <p className="mt-1">
              Kids with Partner A vs. Partner B render under separate pairing hubs — no more clumped
              spouses or tangled affairs.
            </p>
          </div>
          <div className="rounded-xl border border-stone-800/80 bg-stone-900/40 p-4">
            <p className="font-semibold text-stone-200">Save-Purge-Proof Archival</p>
            <p className="mt-1">
              Re-importing a save preserves locked edges, *Life &amp; Death* rebirth links, and
              auto-archives Sims culled by EA.
            </p>
          </div>
          <div className="rounded-xl border border-stone-800/80 bg-stone-900/40 p-4">
            <p className="flex items-center gap-1.5 font-semibold text-stone-200">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> Zero-Upload Privacy
            </p>
            <p className="mt-1">
              Stored locally in IndexedDB with one-click JSON backup and GEDCOM 5.5.1 export. Your
              dynasty is yours forever.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

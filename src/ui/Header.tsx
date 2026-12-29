// Top workspace header with Saves/ folder watch, re-import, Recap Card, JSON/GEDCOM export, and Companion toggle.

import {
  ArrowLeft,
  BookOpen,
  Download,
  FileCode2,
  FolderSync,
  ImageDown,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { LineageWorkspace } from "@/model/helpers";

interface HeaderProps {
  workspace: LineageWorkspace;
  visibleCount: number;
  generationCount: number;
  storagePersisted: boolean;
  parsing: boolean;
  folderWatchSupported: boolean;
  watchingFileName: string | null;
  companionOpen: boolean;
  unreadChronicleCount: number;
  exportingRecap: boolean;
  onBack: () => void;
  onToggleFolderWatch: () => void;
  onReimportSave: (file: File) => void;
  onExportRecapCard: () => void;
  onExportJson: () => void;
  onExportGedcom: () => void;
  onToggleCompanion: () => void;
}

export function Header({
  workspace,
  visibleCount,
  generationCount,
  storagePersisted,
  parsing,
  folderWatchSupported,
  watchingFileName,
  companionOpen,
  unreadChronicleCount,
  exportingRecap,
  onBack,
  onToggleFolderWatch,
  onReimportSave,
  onExportRecapCard,
  onExportJson,
  onExportGedcom,
  onToggleCompanion,
}: HeaderProps) {
  return (
    <header className="flex h-13 shrink-0 items-center justify-between border-b border-stone-800 bg-stone-900/90 px-4">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          title="All saved trees"
          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-800 bg-stone-950 px-2.5 py-1.5 text-xs font-medium text-stone-300 transition hover:border-stone-600 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Trees
        </button>

        <div className="flex min-w-0 items-center gap-2">
          <Sparkles className="h-4 w-4 shrink-0 text-emerald-400" />
          <h1 className="truncate text-sm font-semibold text-stone-100">
            {workspace.profile.name}
          </h1>
          <span className="hidden rounded-md bg-stone-800 px-2 py-0.5 text-[11px] text-stone-400 sm:inline">
            {visibleCount} / {Object.keys(workspace.save.sims).length} Sims · {generationCount} Gen
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        {storagePersisted && (
          <span
            title="Browser persistent storage granted"
            className="hidden items-center gap-1 rounded-md border border-emerald-500/20 bg-emerald-500/10 px-2 py-1 text-[11px] text-emerald-300 xl:inline-flex"
          >
            <ShieldCheck className="h-3 w-3" />
            Local Saved
          </span>
        )}

        <button
          type="button"
          onClick={onToggleFolderWatch}
          disabled={!folderWatchSupported}
          title={
            !folderWatchSupported
              ? "Auto-watch requires Chrome, Edge, or Brave. Use Re-import .save anytime."
              : watchingFileName
                ? `Watching ${watchingFileName} (click to stop)`
                : "Watch your Sims 4 saves/ folder (read-only) to auto-update after every in-game save"
          }
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
            watchingFileName
              ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
              : folderWatchSupported
                ? "border-stone-700 bg-stone-800 text-stone-200 hover:border-emerald-500/60 hover:text-white"
                : "cursor-not-allowed border-stone-800 bg-stone-900 text-stone-500"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              watchingFileName ? "animate-pulse bg-emerald-400" : "bg-stone-500"
            }`}
          />
          <FolderSync className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">
            {watchingFileName ? `Watching ${watchingFileName}` : "Watch Saves/"}
          </span>
        </button>

        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-800 px-2.5 py-1.5 text-xs font-medium text-stone-200 transition hover:border-emerald-500/60 hover:text-white">
          <RefreshCw className={`h-3.5 w-3.5 ${parsing ? "animate-spin text-emerald-400" : ""}`} />
          <span className="hidden sm:inline">{parsing ? "Parsing..." : "Re-import"}</span>
          <input
            type="file"
            accept=".save"
            disabled={parsing}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onReimportSave(file);
              e.target.value = "";
            }}
          />
        </label>

        <button
          type="button"
          onClick={onExportRecapCard}
          disabled={exportingRecap}
          title="Download shareable 1200×630 Dynasty Recap Card (PNG)"
          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-800/80 px-2.5 py-1.5 text-xs font-medium text-stone-200 transition hover:border-emerald-500/50 hover:text-white"
        >
          <ImageDown className="h-3.5 w-3.5" />
          <span className="hidden md:inline">{exportingRecap ? "Rendering..." : "Recap PNG"}</span>
        </button>

        <button
          type="button"
          onClick={onExportJson}
          title="Download full Plumbob v2 JSON backup"
          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-800/80 px-2.5 py-1.5 text-xs font-medium text-stone-200 transition hover:border-stone-500 hover:text-white"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">JSON</span>
        </button>

        <button
          type="button"
          onClick={onExportGedcom}
          title="Export standard GEDCOM 5.5.1 (.ged)"
          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-800/80 px-2.5 py-1.5 text-xs font-medium text-stone-200 transition hover:border-stone-500 hover:text-white"
        >
          <FileCode2 className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">GEDCOM</span>
        </button>

        <button
          type="button"
          onClick={onToggleCompanion}
          title="Toggle Second-Monitor Companion (Chronicle, Legacy Challenges, RNG)"
          className={`relative inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
            companionOpen
              ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-200"
              : "border-stone-700 bg-stone-800 text-stone-200 hover:border-emerald-500/50 hover:text-white"
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Companion</span>
          {unreadChronicleCount > 0 && (
            <span className="ml-0.5 rounded-full bg-emerald-500 px-1.5 py-0.2 text-[10px] font-bold text-stone-950">
              {unreadChronicleCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}

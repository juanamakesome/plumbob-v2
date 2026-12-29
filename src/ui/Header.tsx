// Top workspace header with re-import, JSON/GEDCOM export, and local status.

import { ArrowLeft, Download, FileCode2, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";
import type { LineageWorkspace } from "@/model/helpers";

interface HeaderProps {
  workspace: LineageWorkspace;
  visibleCount: number;
  generationCount: number;
  storagePersisted: boolean;
  parsing: boolean;
  onBack: () => void;
  onReimportSave: (file: File) => void;
  onExportJson: () => void;
  onExportGedcom: () => void;
}

export function Header({
  workspace,
  visibleCount,
  generationCount,
  storagePersisted,
  parsing,
  onBack,
  onReimportSave,
  onExportJson,
  onExportGedcom,
}: HeaderProps) {
  return (
    <header className="flex h-13 shrink-0 items-center justify-between border-b border-stone-800 bg-stone-900/90 px-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onBack}
          title="All saved trees"
          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-800 bg-stone-950 px-2.5 py-1.5 text-xs font-medium text-stone-300 transition hover:border-stone-600 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Trees
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="h-4 w-4 shrink-0 text-emerald-400" />
          <h1 className="truncate text-sm font-semibold text-stone-100">
            {workspace.profile.name}
          </h1>
          <span className="hidden rounded-md bg-stone-800 px-2 py-0.5 text-[11px] text-stone-400 sm:inline">
            {visibleCount} / {Object.keys(workspace.save.sims).length} Sims · {generationCount} Gen
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {storagePersisted && (
          <span
            title="Browser persistent storage granted"
            className="hidden items-center gap-1 rounded-md border border-emerald-500/20 bg-emerald-500/10 px-2 py-1 text-[11px] text-emerald-300 lg:inline-flex"
          >
            <ShieldCheck className="h-3 w-3" />
            Local Saved
          </span>
        )}

        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-800 px-2.5 py-1.5 text-xs font-medium text-stone-200 transition hover:border-emerald-500/60 hover:text-white">
          <RefreshCw className={`h-3.5 w-3.5 ${parsing ? "animate-spin text-emerald-400" : ""}`} />
          <span className="hidden sm:inline">{parsing ? "Parsing..." : "Re-import .save"}</span>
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
          onClick={onExportJson}
          title="Download full Plumbob v2 JSON backup"
          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-800/80 px-2.5 py-1.5 text-xs font-medium text-stone-200 transition hover:border-stone-500 hover:text-white"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden md:inline">JSON</span>
        </button>

        <button
          type="button"
          onClick={onExportGedcom}
          title="Export standard GEDCOM 5.5.1 (.ged)"
          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-800/80 px-2.5 py-1.5 text-xs font-medium text-stone-200 transition hover:border-stone-500 hover:text-white"
        >
          <FileCode2 className="h-3.5 w-3.5" />
          <span className="hidden md:inline">GEDCOM</span>
        </button>
      </div>
    </header>
  );
}

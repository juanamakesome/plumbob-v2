// Decluttered Heirloom Velvet & Brass workspace header.
// Groups Export actions (Recap PNG, JSON, GEDCOM) into a clean popover menu.

import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  ChevronDown,
  Cloud,
  Download,
  FileCode2,
  FolderSync,
  Image,
  ImageDown,
  Pencil,
  Redo2,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Undo2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { LineageWorkspace } from "@/model/helpers";
import { PlumbobMark } from "@/ui/PlumbobMark";
import { ThemeSwitcher } from "@/ui/ThemeSwitcher";

interface HeaderProps {
  workspace: LineageWorkspace;
  visibleCount: number;
  generationCount: number;
  storagePersisted: boolean;
  persistenceError?: string | null;
  onDismissPersistenceError?: () => void;
  parsing: boolean;
  folderWatchSupported: boolean;
  watchingFileName: string | null;
  companionOpen: boolean;
  unreadChronicleCount: number;
  exportingRecap: boolean;
  exportingPoster?: boolean;
  canUndo?: boolean;
  canRedo?: boolean;
  importDepth?: 1 | 2 | 3 | 4;
  readOnlyShare?: boolean;
  onBack: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onChangeImportDepth?: (depth: 1 | 2 | 3 | 4) => void;
  onRenameWorkspace?: (name: string) => void;
  onToggleFolderWatch: () => void;
  onReimportSave: (file: File) => void;
  onExportTreePoster?: () => void;
  onExportRecapCard: () => void;
  onExportJson: () => void;
  onExportGedcom: () => void;
  onOpenCloudShare: () => void;
  onToggleCompanion: () => void;
  onToggleMobileSidebar?: () => void;
}

export function Header({
  workspace,
  visibleCount,
  generationCount,
  storagePersisted,
  persistenceError = null,
  onDismissPersistenceError,
  parsing,
  folderWatchSupported,
  watchingFileName,
  companionOpen,
  unreadChronicleCount,
  exportingRecap,
  exportingPoster = false,
  canUndo = false,
  canRedo = false,
  importDepth = 2,
  readOnlyShare = false,
  onBack,
  onUndo,
  onRedo,
  onChangeImportDepth,
  onRenameWorkspace,
  onToggleFolderWatch,
  onReimportSave,
  onExportTreePoster,
  onExportRecapCard,
  onExportJson,
  onExportGedcom,
  onOpenCloudShare,
  onToggleCompanion,
  onToggleMobileSidebar,
}: HeaderProps) {
  const [exportOpen, setExportOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(workspace.profile.name);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const isManualWorkspace = workspace.profile.saveSlotId === "MANUAL";

  useEffect(() => {
    setTitleDraft(workspace.profile.name);
  }, [workspace.profile.name]);

  const commitTitle = () => {
    setEditingTitle(false);
    const trimmed = titleDraft.trim();
    if (trimmed && trimmed !== workspace.profile.name) {
      onRenameWorkspace?.(trimmed);
    } else {
      setTitleDraft(workspace.profile.name);
    }
  };

  useEffect(() => {
    if (!exportOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExportOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [exportOpen]);

  return (
    <header className="relative z-30 flex h-14 shrink-0 items-center justify-between border-b border-brass-400/20 bg-velvet-900 px-2.5 sm:px-4">
      {/* Left: Quiet Navigation & Dynasty Title */}
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
        <button
          type="button"
          onClick={onBack}
          title="All saved trees"
          className="inline-flex items-center gap-1.5 rounded-[3px] px-2 py-1.5 text-xs font-medium text-parchment-300 transition hover:bg-velvet-800 hover:text-parchment-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Trees</span>
        </button>

        {onToggleMobileSidebar && (
          <button
            type="button"
            onClick={onToggleMobileSidebar}
            title="Search & filters"
            aria-label="Open search and filters"
            className="inline-flex items-center justify-center rounded-[3px] p-1.5 text-parchment-300 transition hover:bg-velvet-800 hover:text-parchment-50 lg:hidden"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
        )}

        <div className="hidden h-4 w-px bg-brass-400/20 sm:block" />

        <div className="flex min-w-0 items-center gap-2">
          <PlumbobMark size="sm" className="shrink-0" />
          {!readOnlyShare && onRenameWorkspace && editingTitle ? (
            <input
              type="text"
              autoFocus
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitTitle();
                if (e.key === "Escape") {
                  setTitleDraft(workspace.profile.name);
                  setEditingTitle(false);
                }
              }}
              maxLength={120}
              aria-label="Tree name"
              className="font-display w-44 rounded-[3px] border border-plumbob-400 bg-velvet-950 px-2 py-0.5 text-base font-semibold tracking-tight text-parchment-50 focus:outline-none sm:w-64"
            />
          ) : !readOnlyShare && onRenameWorkspace ? (
            <button
              type="button"
              onClick={() => setEditingTitle(true)}
              title="Click to rename tree"
              className="group inline-flex min-w-0 items-center gap-1.5 rounded-[3px] px-1.5 py-0.5 text-left transition hover:bg-velvet-850"
            >
              <h1 className="font-display truncate text-base font-semibold tracking-tight text-parchment-50">
                {workspace.profile.name}
              </h1>
              <Pencil className="h-3 w-3 shrink-0 text-parchment-500 opacity-0 transition group-hover:opacity-100" />
            </button>
          ) : (
            <h1 className="font-display truncate px-1 text-base font-semibold tracking-tight text-parchment-50">
              {workspace.profile.name}
            </h1>
          )}
          <span className="hidden h-3.5 w-px bg-brass-400/20 md:inline-block" />
          <span className="hidden shrink-0 font-mono text-[11px] text-parchment-400 md:inline">
            {visibleCount}/{Object.keys(workspace.save.sims).length} Sims · {generationCount} Gen
          </span>
        </div>
      </div>

      {/* Right: Quiet Ghost Chrome separated by hairlines + Framed Companion Toggle */}
      <div className="flex items-center gap-1 sm:gap-1.5">
        {persistenceError ? (
          <span
            role="alert"
            title={persistenceError}
            className="inline-flex items-center gap-1 rounded-[3px] border border-rose-500/40 bg-rose-950/60 px-2 py-1 text-[11px] font-medium text-rose-200"
          >
            <AlertTriangle className="h-3 w-3 shrink-0" />
            <span className="hidden xl:inline">Storage Error</span>
            {onDismissPersistenceError && (
              <button
                type="button"
                aria-label="Dismiss storage warning"
                onClick={onDismissPersistenceError}
                className="ml-0.5 rounded-[2px] p-0.5 hover:bg-rose-900/60"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </span>
        ) : (
          storagePersisted && (
            <span
              title="Browser persistent storage granted"
              className="hidden items-center gap-1 px-2 py-1 font-mono text-[10px] tracking-wider text-plumbob-300 uppercase xl:inline-flex"
            >
              <ShieldCheck className="h-3 w-3" />
              Local
            </span>
          )
        )}

        {!readOnlyShare && (
          <>
            {(onUndo || onRedo) && (
              <div className="hidden items-center gap-0.5 sm:inline-flex">
                <button
                  type="button"
                  disabled={!canUndo}
                  onClick={onUndo}
                  title="Undo (Ctrl+Z)"
                  aria-label="Undo"
                  className="rounded-[3px] p-1.5 text-parchment-300 transition hover:bg-velvet-800 hover:text-parchment-50 disabled:opacity-30"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!canRedo}
                  onClick={onRedo}
                  title="Redo (Ctrl+Shift+Z)"
                  aria-label="Redo"
                  className="rounded-[3px] p-1.5 text-parchment-300 transition hover:bg-velvet-800 hover:text-parchment-50 disabled:opacity-30"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {!isManualWorkspace && (
              <>
                <span className="hidden h-4 w-px bg-brass-400/18 sm:inline-block" />

                {onChangeImportDepth && (
                  <select
                    aria-label="Save import scope"
                    title="Import scope used when re-importing or watching saves"
                    value={importDepth}
                    onChange={(e) =>
                      onChangeImportDepth(Number(e.target.value) as 1 | 2 | 3 | 4)
                    }
                    className="hidden rounded-[3px] border border-brass-400/18 bg-velvet-950/60 px-2 py-1 text-[11px] font-medium text-parchment-300 transition hover:border-brass-400/45 focus:border-plumbob-400 focus:outline-none 2xl:inline-block"
                  >
                    <option value={1}>Scope: Active</option>
                    <option value={2}>Scope: Played</option>
                    <option value={3}>Scope: Extended</option>
                    <option value={4}>Scope: All Sims</option>
                  </select>
                )}

                <button
                  type="button"
                  onClick={onToggleFolderWatch}
                  disabled={!folderWatchSupported}
                  title={
                    !folderWatchSupported
                      ? "Auto-watch requires Chrome, Edge, or Brave on HTTPS/localhost. Use Re-import .save anytime."
                      : watchingFileName
                        ? `Watching ${watchingFileName} (click to stop)`
                        : "Watch your Sims 4 saves/ folder (read-only) to auto-update after every in-game save"
                  }
                  className={`inline-flex items-center gap-1.5 rounded-[3px] border px-2.5 py-1.5 text-xs font-medium transition ${
                    watchingFileName
                      ? "border-plumbob-400/55 bg-plumbob-500/12 text-plumbob-200 hover:bg-plumbob-500/20"
                      : folderWatchSupported
                        ? "border-transparent text-parchment-200 hover:bg-velvet-800 hover:text-parchment-50"
                        : "cursor-not-allowed border-transparent text-parchment-500"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      watchingFileName ? "animate-pulse bg-plumbob-400" : "bg-parchment-500"
                    }`}
                  />
                  <FolderSync className="h-3.5 w-3.5" />
                  <span className="hidden lg:inline">
                    {watchingFileName ? `Watching ${watchingFileName}` : "Watch Saves/"}
                  </span>
                </button>

                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] px-2.5 py-1.5 text-xs font-medium text-parchment-200 transition hover:bg-velvet-800 hover:text-parchment-50">
                  <RefreshCw className={`h-3.5 w-3.5 ${parsing ? "animate-spin text-plumbob-400" : ""}`} />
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
              </>
            )}

            <span className="hidden h-4 w-px bg-brass-400/18 md:inline-block" />

            <button
              type="button"
              onClick={onOpenCloudShare}
              title="Share spoiler-free link or sync to cloud"
              className="inline-flex items-center gap-1.5 rounded-[3px] px-2.5 py-1.5 text-xs font-medium text-parchment-200 transition hover:bg-velvet-800 hover:text-parchment-50"
            >
              <Cloud className="h-3.5 w-3.5 text-plumbob-400" />
              <span className="hidden md:inline">Share</span>
            </button>
          </>
        )}

        {/* Grouped Export Popover */}
        <div ref={exportMenuRef} className="relative">
          <button
            type="button"
            onClick={() => setExportOpen((v) => !v)}
            aria-expanded={exportOpen}
            className={`inline-flex items-center gap-1.5 rounded-[3px] px-2.5 py-1.5 text-xs font-medium transition ${
              exportOpen
                ? "bg-velvet-800 text-brass-200"
                : "text-parchment-200 hover:bg-velvet-800 hover:text-parchment-50"
            }`}
          >
            <Download className="h-3.5 w-3.5 text-brass-300" />
            <span className="hidden md:inline">Export</span>
            <ChevronDown
              className={`h-3 w-3 text-parchment-400 transition-transform ${
                exportOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {exportOpen && (
            <div className="animate-popover-in heirloom-surface absolute right-0 mt-2 w-64 divide-y divide-brass-400/12 rounded-[4px] border border-brass-400/28 p-1 shadow-2xl">
              {onExportTreePoster && (
                <button
                  type="button"
                  disabled={exportingPoster}
                  onClick={() => {
                    setExportOpen(false);
                    onExportTreePoster();
                  }}
                  className="flex w-full items-start gap-2.5 rounded-[2px] px-2.5 py-2 text-left transition hover:bg-velvet-800/90 disabled:opacity-50"
                >
                  <Image className="mt-0.5 h-4 w-4 shrink-0 text-plumbob-300" />
                  <div>
                    <p className="text-xs font-semibold text-parchment-100">
                      {exportingPoster ? "Rendering Tree PNG…" : "Full Family Tree Poster (PNG)"}
                    </p>
                    <p className="text-[11px] text-parchment-400">
                      High-res export of the entire visible tree
                    </p>
                  </div>
                </button>
              )}

              <button
                type="button"
                disabled={exportingRecap}
                onClick={() => {
                  setExportOpen(false);
                  onExportRecapCard();
                }}
                className="flex w-full items-start gap-2.5 rounded-[2px] px-2.5 py-2 text-left transition hover:bg-velvet-800/90 disabled:opacity-50"
              >
                <ImageDown className="mt-0.5 h-4 w-4 shrink-0 text-plumbob-400" />
                <div>
                  <p className="text-xs font-semibold text-parchment-100">
                    {exportingRecap ? "Rendering Recap..." : "Dynasty Recap Card (PNG)"}
                  </p>
                  <p className="text-[11px] text-parchment-400">
                    Shareable 1200×630 heirloom summary
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  onExportJson();
                }}
                className="flex w-full items-start gap-2.5 rounded-[2px] px-2.5 py-2 text-left transition hover:bg-velvet-800/90"
              >
                <Download className="mt-0.5 h-4 w-4 shrink-0 text-brass-300" />
                <div>
                  <p className="text-xs font-semibold text-parchment-100">
                    Full Workspace Backup (JSON)
                  </p>
                  <p className="text-[11px] text-parchment-400">
                    Portraits, notes, locked edges &amp; challenges
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  onExportGedcom();
                }}
                className="flex w-full items-start gap-2.5 rounded-[2px] px-2.5 py-2 text-left transition hover:bg-velvet-800/90"
              >
                <FileCode2 className="mt-0.5 h-4 w-4 shrink-0 text-parchment-300" />
                <div>
                  <p className="text-xs font-semibold text-parchment-100">
                    Genealogy Export (GEDCOM)
                  </p>
                  <p className="text-[11px] text-parchment-400">
                    Standard GEDCOM 5.5.1 (.ged) format
                  </p>
                </div>
              </button>
            </div>
          )}
        </div>

        {/* Theme Switcher */}
        <ThemeSwitcher compact />

        <span className="hidden h-4 w-px bg-brass-400/20 sm:inline-block" />

        {/* Framed Primary Companion Toggle */}
        <button
          type="button"
          onClick={onToggleCompanion}
          title="Toggle Second-Monitor Companion (Chronicle, Legacy Challenges, RNG)"
          className={`relative inline-flex items-center gap-1.5 rounded-[3px] border px-3 py-1.5 text-xs font-semibold transition ${
            companionOpen
              ? "border-brass-300 bg-brass-500/18 text-brass-200"
              : "border-brass-400/45 bg-velvet-850 text-parchment-100 hover:border-brass-300/70 hover:bg-velvet-800"
          }`}
        >
          <BookOpen className="h-3.5 w-3.5 text-brass-300" />
          <span className="hidden sm:inline">Companion</span>
          {unreadChronicleCount > 0 && (
            <span className="ml-0.5 rounded-[2px] bg-plumbob-400 px-1.5 py-0.2 font-mono text-[10px] font-bold text-velvet-950">
              {unreadChronicleCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}

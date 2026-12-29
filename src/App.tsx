import { useEffect, useMemo, useRef, useState } from "react";
import { computeTreeLayout } from "@/canvas/layout";
import { TreeCanvas } from "@/canvas/TreeCanvas";
import {
  isFolderWatchSupported,
  pickAndWatchSavesFolder,
  type FolderWatchHandle,
} from "@/companion/folderWatch";
import { renderDynastyRecapCard, triggerBlobDownload } from "@/companion/recapCard";
import { useLineageStore } from "@/model/store";
import { parseSaveInWorker } from "@/parser/client";
import {
  exportWorkspaceGedcom,
  parseWorkspaceJson,
  serializeWorkspaceJson,
  triggerFileDownload,
} from "@/storage/export";
import { CompanionPanel } from "@/ui/CompanionPanel";
import { Header } from "@/ui/Header";
import { LandingView } from "@/ui/LandingView";
import { Sidebar } from "@/ui/Sidebar";
import { SimDrawer } from "@/ui/SimDrawer";

export function App() {
  const {
    workspace,
    savedProfiles,
    storagePersisted,
    selectedSimId,
    focusSimId,
    searchQuery,
    filters,
    lastDiffSummary,
    unreadChronicleCount,
    init,
    loadExtractedSave,
    loadDemo,
    openSavedWorkspace,
    importWorkspace,
    deleteSavedWorkspace,
    closeWorkspace,
    selectSim,
    setFocusSim,
    setSearchQuery,
    setFilters,
    toggleCollapseSim,
    updateSim,
    updateSimNote,
    setSimPortrait,
    setRebirthNext,
    addEdge,
    updateEdge,
    deleteEdge,
    clearUnreadChronicle,
    addTimelineEvent,
    deleteTimelineEvent,
    setChallengeRuleset,
    toggleChallengeGoal,
    addCustomChallengeGoal,
    toggleCustomChallengeGoal,
    deleteCustomChallengeGoal,
  } = useLineageStore();

  const [parsingState, setParsingState] = useState({ active: false, step: "", percent: 0 });
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [jumpTarget, setJumpTarget] = useState<{ id: string; seq: number } | null>(null);
  const [companionOpen, setCompanionOpen] = useState(false);
  const [exportingRecap, setExportingRecap] = useState(false);
  const [watchingFileName, setWatchingFileName] = useState<string | null>(null);

  const watchHandleRef = useRef<FolderWatchHandle | null>(null);
  const folderWatchSupported = useMemo(() => isFolderWatchSupported(), []);

  useEffect(() => {
    void init();
  }, [init]);

  // Clean up folder watcher on unmount or when leaving workspace
  useEffect(() => {
    if (!workspace && watchHandleRef.current) {
      watchHandleRef.current.stop();
      watchHandleRef.current = null;
      setWatchingFileName(null);
    }
    return () => {
      if (!workspace) return;
    };
  }, [workspace]);

  useEffect(() => {
    return () => {
      watchHandleRef.current?.stop();
      watchHandleRef.current = null;
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 5000);
  };

  const handleParseSaveFile = async (file: File) => {
    setError(null);
    setParsingState({ active: true, step: `Reading ${file.name}...`, percent: 5 });
    try {
      const buf = await file.arrayBuffer();
      const extracted = await parseSaveInWorker(
        buf,
        file.name,
        (step, percent) => {
          setParsingState({ active: true, step, percent });
        },
        { importDepth: 2 },
      );
      const diffSummary = await loadExtractedSave(extracted);
      if (diffSummary) {
        if (diffSummary.total > 0) {
          showToast(
            `Since You Last Played: ${diffSummary.total} update${diffSummary.total === 1 ? "" : "s"} logged in Chronicle!`,
          );
          setCompanionOpen(true);
        } else {
          showToast(`Synced ${file.name} — no new family changes detected.`);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      showToast(`Error: ${msg}`);
    } finally {
      setParsingState({ active: false, step: "", percent: 0 });
    }
  };

  const handleToggleFolderWatch = async () => {
    if (watchHandleRef.current) {
      watchHandleRef.current.stop();
      watchHandleRef.current = null;
      setWatchingFileName(null);
      showToast("Stopped watching Saves/ folder.");
      return;
    }
    if (!workspace) return;
    const handle = await pickAndWatchSavesFolder({
      preferredSlotId: workspace.save.saveSlotId,
      preferredFileName: workspace.save.saveFile,
      onSaveUpdated: (file) => handleParseSaveFile(file),
      onError: (msg) => showToast(msg),
    });
    if (handle) {
      watchHandleRef.current = handle;
      setWatchingFileName(handle.targetFileName);
      showToast(`Watching ${handle.targetFileName} in "${handle.folderName}" — save in-game to auto-sync!`);
    }
  };

  const handleImportJsonFile = async (file: File) => {
    setError(null);
    try {
      const text = await file.text();
      const parsed = parseWorkspaceJson(text);
      await importWorkspace(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const collapsedSet = useMemo(
    () => new Set(workspace?.collapsedSimIds ?? []),
    [workspace?.collapsedSimIds],
  );

  const layout = useMemo(() => {
    if (!workspace) return null;
    return computeTreeLayout(workspace.save, workspace.edges, {
      familyGroupIndex: filters.familyGroupIndex,
      householdId: filters.householdId,
      hideMcccAutonomous: filters.hideMcccAutonomous,
      hideNpc: filters.hideNpc,
      hidePets: filters.hidePets,
      hideCulledStubs: filters.hideCulledStubs,
      hideSpoilers: filters.hideSpoilers,
      showSecretLore: filters.showSecretLore,
      focusSimId,
      collapsedSimIds: collapsedSet,
    });
  }, [workspace, filters, focusSimId, collapsedSet]);

  if (!workspace || !layout) {
    return (
      <LandingView
        savedProfiles={savedProfiles}
        parsingState={parsingState}
        error={error}
        onSelectSaveFile={(file) => void handleParseSaveFile(file)}
        onImportJsonFile={(file) => void handleImportJsonFile(file)}
        onLoadDemo={() => void loadDemo()}
        onOpenSaved={(id) => void openSavedWorkspace(id)}
        onDeleteSaved={(id) => void deleteSavedWorkspace(id)}
      />
    );
  }

  const selectedSim = selectedSimId ? workspace.save.sims[selectedSimId] ?? null : null;

  const handleJumpToSim = (simId: string) => {
    selectSim(simId);
    setJumpTarget((prev) => ({ id: simId, seq: (prev?.seq ?? 0) + 1 }));
  };

  const handleCrownHeir = (simId: string) => {
    const sim = workspace.save.sims[simId];
    if (!sim) return;
    if (!sim.lineageBadges.includes("legacy_heir")) {
      updateSim(simId, { lineageBadges: [...sim.lineageBadges, "legacy_heir"] });
    }
    handleJumpToSim(simId);
    showToast(`Crowned ${sim.name} as Legacy Heir!`);
  };

  const handleExportRecapCard = async () => {
    setExportingRecap(true);
    try {
      const blob = await renderDynastyRecapCard(workspace, layout.generationCount);
      const slug = workspace.profile.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "plumbob";
      triggerBlobDownload(blob, `${slug}-recap.png`);
      showToast("Downloaded Dynasty Recap Card PNG!");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not export Recap Card.");
    } finally {
      setExportingRecap(false);
    }
  };

  const handleExportJson = () => {
    const slug = workspace.profile.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "plumbob";
    triggerFileDownload(
      serializeWorkspaceJson(workspace),
      `${slug}.plumbob.json`,
      "application/json",
    );
  };

  const handleExportGedcom = () => {
    const slug = workspace.profile.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "plumbob";
    triggerFileDownload(exportWorkspaceGedcom(workspace), `${slug}.ged`, "text/plain;charset=utf-8");
  };

  const handleToggleCompanion = () => {
    setCompanionOpen((prev) => {
      const next = !prev;
      if (next) clearUnreadChronicle();
      return next;
    });
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-velvet-950 text-parchment-100">
      <Header
        workspace={workspace}
        visibleCount={layout.totalVisibleSims}
        generationCount={layout.generationCount}
        storagePersisted={storagePersisted}
        parsing={parsingState.active}
        folderWatchSupported={folderWatchSupported}
        watchingFileName={watchingFileName}
        companionOpen={companionOpen}
        unreadChronicleCount={unreadChronicleCount}
        exportingRecap={exportingRecap}
        onBack={closeWorkspace}
        onToggleFolderWatch={() => void handleToggleFolderWatch()}
        onReimportSave={(file) => void handleParseSaveFile(file)}
        onExportRecapCard={() => void handleExportRecapCard()}
        onExportJson={handleExportJson}
        onExportGedcom={handleExportGedcom}
        onToggleCompanion={handleToggleCompanion}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <Sidebar
          workspace={workspace}
          selectedSimId={selectedSimId}
          focusSimId={focusSimId}
          searchQuery={searchQuery}
          filters={filters}
          onSearchChange={setSearchQuery}
          onFiltersChange={setFilters}
          onClearFocus={() => setFocusSim(null)}
          onJumpToSim={handleJumpToSim}
        />

        <main className="relative min-w-0 flex-1">
          <TreeCanvas
            layout={layout}
            allEdges={workspace.edges}
            portraits={workspace.portraits ?? {}}
            selectedSimId={selectedSimId}
            jumpToSimId={jumpTarget}
            onSelectSim={selectSim}
            onToggleCollapse={toggleCollapseSim}
            onFocusSim={setFocusSim}
          />

          {toast && (
            <div className="animate-toast-in pointer-events-none absolute top-3.5 left-1/2 z-30 -translate-x-1/2 rounded-full border border-brass-400/35 bg-velvet-900/95 px-4 py-2 text-xs font-medium text-plumbob-200 shadow-xl shadow-black/50 backdrop-blur-md">
              {toast}
            </div>
          )}
        </main>

        {selectedSim && (
          <SimDrawer
            workspace={workspace}
            sim={selectedSim}
            isFocused={focusSimId === selectedSim.simId}
            onClose={() => selectSim(null)}
            onFocus={setFocusSim}
            onJumpToSim={handleJumpToSim}
            onUpdateSim={updateSim}
            onUpdateNote={updateSimNote}
            onSetPortrait={setSimPortrait}
            onSetRebirthNext={setRebirthNext}
            onAddEdge={addEdge}
            onUpdateEdge={updateEdge}
            onDeleteEdge={deleteEdge}
          />
        )}

        {companionOpen && (
          <CompanionPanel
            workspace={workspace}
            lastDiffSummary={lastDiffSummary}
            selectedHouseholdId={filters.householdId}
            onClose={() => setCompanionOpen(false)}
            onJumpToSim={handleJumpToSim}
            onCrownHeir={handleCrownHeir}
            onAddEvent={addTimelineEvent}
            onDeleteEvent={deleteTimelineEvent}
            onSetChallengeRuleset={setChallengeRuleset}
            onToggleChallengeGoal={toggleChallengeGoal}
            onAddCustomGoal={addCustomChallengeGoal}
            onToggleCustomGoal={toggleCustomChallengeGoal}
            onDeleteCustomGoal={deleteCustomChallengeGoal}
          />
        )}
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import { computeTreeLayout } from "@/canvas/layout";
import { TreeCanvas } from "@/canvas/TreeCanvas";
import { useLineageStore } from "@/model/store";
import { parseSaveInWorker } from "@/parser/client";
import {
  exportWorkspaceGedcom,
  parseWorkspaceJson,
  serializeWorkspaceJson,
  triggerFileDownload,
} from "@/storage/export";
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
    setRebirthNext,
    addEdge,
    updateEdge,
    deleteEdge,
  } = useLineageStore();

  const [importDepth, setImportDepth] = useState<1 | 2 | 3 | 4>(2);
  const [parsingState, setParsingState] = useState({ active: false, step: "", percent: 0 });
  const [error, setError] = useState<string | null>(null);
  const [jumpTarget, setJumpTarget] = useState<{ id: string; seq: number } | null>(null);

  useEffect(() => {
    void init();
  }, [init]);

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
        { importDepth },
      );
      await loadExtractedSave(extracted);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setParsingState({ active: false, step: "", percent: 0 });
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
        importDepth={importDepth}
        parsingState={parsingState}
        error={error}
        onImportDepthChange={setImportDepth}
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

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-stone-950 text-stone-100">
      <Header
        workspace={workspace}
        visibleCount={layout.totalVisibleSims}
        generationCount={layout.generationCount}
        storagePersisted={storagePersisted}
        parsing={parsingState.active}
        onBack={closeWorkspace}
        onReimportSave={(file) => void handleParseSaveFile(file)}
        onExportJson={handleExportJson}
        onExportGedcom={handleExportGedcom}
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
            selectedSimId={selectedSimId}
            jumpToSimId={jumpTarget}
            onSelectSim={selectSim}
            onToggleCollapse={toggleCollapseSim}
            onFocusSim={setFocusSim}
          />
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
            onSetRebirthNext={setRebirthNext}
            onAddEdge={addEdge}
            onUpdateEdge={updateEdge}
            onDeleteEdge={deleteEdge}
          />
        )}
      </div>
    </div>
  );
}

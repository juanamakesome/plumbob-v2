import { useEffect, useMemo, useRef, useState } from "react";
import { computeTreeLayout } from "@/canvas/layout";
import { TreeCanvas } from "@/canvas/TreeCanvas";
import { fetchPublicShare } from "@/cloud/client";
import {
  isFolderWatchSupported,
  pickAndWatchSavesFolder,
  type FolderWatchHandle,
} from "@/companion/folderWatch";
import { renderDynastyRecapCard, triggerBlobDownload } from "@/companion/recapCard";
import type { LineageWorkspace } from "@/model/helpers";
import { useLineageStore } from "@/model/store";
import { parseSaveInWorker } from "@/parser/client";
import { MAX_SAVE_FILE_BYTES } from "@/parser/constants";
import {
  exportWorkspaceGedcom,
  MAX_IMPORT_JSON_BYTES,
  parseWorkspaceJson,
  serializeWorkspaceJson,
  triggerFileDownload,
} from "@/storage/export";
import { CloudShareModal } from "@/ui/CloudShareModal";
import { CompanionPanel } from "@/ui/CompanionPanel";
import { Header } from "@/ui/Header";
import { LandingView } from "@/ui/LandingView";
import { AboutPage } from "@/ui/pages/AboutPage";
import { GuidePage } from "@/ui/pages/GuidePage";
import { NotFoundPage } from "@/ui/pages/NotFoundPage";
import { PrivacyPage } from "@/ui/pages/PrivacyPage";
import { TermsPage } from "@/ui/pages/TermsPage";
import { SaveCompileStage } from "@/ui/SaveCompileStage";
import { Sidebar } from "@/ui/Sidebar";
import { SimDrawer } from "@/ui/SimDrawer";
import { BrassPhotoCorners, SiteShell, type PublicRoute } from "@/ui/SiteShell";

function normalizePathname(raw: string): string {
  const cleaned = raw.replace(/\/+$/, "");
  return cleaned === "" ? "/" : cleaned;
}

const ROUTE_TITLES: Record<string, string> = {
  "/": "Plumbob Lineage | Sims 4 Family Tree Scrapbook",
  "/guide": "User Guide & FAQ | Plumbob Lineage",
  "/about": "About & Changelog | Plumbob Lineage",
  "/privacy": "Privacy Policy | Plumbob Lineage",
  "/terms": "Terms of Service | Plumbob Lineage",
};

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
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [cloudShareOpen, setCloudShareOpen] = useState(false);
  const [sharedWorkspace, setSharedWorkspace] = useState<{
    slug: string;
    workspace: LineageWorkspace;
  } | null>(null);
  const [exportingRecap, setExportingRecap] = useState(false);
  const [watchingFileName, setWatchingFileName] = useState<string | null>(null);
  const [pathname, setPathname] = useState<string>(() => normalizePathname(window.location.pathname));

  const watchHandleRef = useRef<FolderWatchHandle | null>(null);
  const folderWatchSupported = useMemo(() => isFolderWatchSupported(), []);

  useEffect(() => {
    void init();
  }, [init]);

  // Sync browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      setPathname(normalizePathname(window.location.pathname));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const handleNavigate = (nextPath: PublicRoute) => {
    const normalized = normalizePathname(nextPath);
    if (sharedWorkspace) setSharedWorkspace(null);
    if (workspace) closeWorkspace();
    if (normalized !== pathname || window.location.search) {
      window.history.pushState({}, "", normalized);
      setPathname(normalized);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Handle ?share=<slug> read-only links and ?auth_error=... OAuth redirects
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shareSlug = params.get("share");
    const authError = params.get("auth_error");

    if (authError) {
      setError(`Sign-in did not complete (${authError}).`);
      params.delete("auth_error");
      const next = params.toString();
      window.history.replaceState({}, "", next ? `/?${next}` : "/");
    }

    if (shareSlug && /^[a-zA-Z0-9_-]{6,32}$/.test(shareSlug)) {
      setParsingState({ active: true, step: "Loading shared tree...", percent: 45 });
      void fetchPublicShare(shareSlug)
        .then((res) => {
          setSharedWorkspace({ slug: res.slug, workspace: res.workspace });
        })
        .catch((err) => {
          setError(err instanceof Error ? err.message : "Could not open shared tree.");
        })
        .finally(() => {
          setParsingState({ active: false, step: "", percent: 0 });
        });
    }
  }, []);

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
    if (file.size === 0) {
      const msg = "Selected .save file is empty.";
      setError(msg);
      showToast(msg);
      return;
    }
    if (file.size > MAX_SAVE_FILE_BYTES) {
      const msg = `Save file exceeds the ${Math.round(MAX_SAVE_FILE_BYTES / (1024 * 1024))} MB safety limit.`;
      setError(msg);
      showToast(msg);
      return;
    }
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
          showToast(`Synced ${file.name}. No new family changes.`);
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
      showToast(`Watching ${handle.targetFileName} in "${handle.folderName}". Save in-game to auto-sync.`);
    }
  };

  const handleImportJsonFile = async (file: File) => {
    setError(null);
    if (file.size === 0) {
      setError("Selected JSON file is empty.");
      return;
    }
    if (file.size > MAX_IMPORT_JSON_BYTES) {
      setError("Backup file exceeds the 50 MB size limit.");
      return;
    }
    try {
      const text = await file.text();
      const parsed = parseWorkspaceJson(text);
      await importWorkspace(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const activeWorkspace = sharedWorkspace ? sharedWorkspace.workspace : workspace;
  const isReadOnlyShare = Boolean(sharedWorkspace);

  // Dynamic document title based on active tree or current route
  useEffect(() => {
    if (activeWorkspace) {
      document.title = `${activeWorkspace.profile.name} | Plumbob Lineage`;
    } else {
      document.title = ROUTE_TITLES[pathname] ?? "Page Not Found | Plumbob Lineage";
    }
  }, [activeWorkspace, pathname]);

  const collapsedSet = useMemo(
    () => new Set(activeWorkspace?.collapsedSimIds ?? []),
    [activeWorkspace?.collapsedSimIds],
  );

  const layout = useMemo(() => {
    if (!activeWorkspace) return null;
    return computeTreeLayout(activeWorkspace.save, activeWorkspace.edges, {
      familyGroupIndex: filters.familyGroupIndex,
      householdId: filters.householdId,
      hideMcccAutonomous: filters.hideMcccAutonomous,
      hideNpc: filters.hideNpc,
      hidePets: filters.hidePets,
      hideCulledStubs: filters.hideCulledStubs,
      hideSpoilers: isReadOnlyShare ? true : filters.hideSpoilers,
      showSecretLore: isReadOnlyShare ? false : filters.showSecretLore,
      focusSimId,
      collapsedSimIds: collapsedSet,
    });
  }, [activeWorkspace, filters, focusSimId, collapsedSet, isReadOnlyShare]);

  if (!activeWorkspace || !layout) {
    const handleOpenDemo = () => {
      if (pathname !== "/") {
        window.history.pushState({}, "", "/");
        setPathname("/");
      }
      void loadDemo().then(() => {
        if (window.innerWidth >= 1024) {
          selectSim("demo_elara");
        }
      });
    };

    let pageContent: React.ReactNode;
    if (pathname === "/") {
      pageContent = (
        <LandingView
          savedProfiles={savedProfiles}
          parsingState={parsingState}
          error={error}
          onSelectSaveFile={(file) => void handleParseSaveFile(file)}
          onImportJsonFile={(file) => void handleImportJsonFile(file)}
          onLoadDemo={handleOpenDemo}
          onOpenSaved={(id) => void openSavedWorkspace(id)}
          onDeleteSaved={(id) => void deleteSavedWorkspace(id)}
          onNavigate={handleNavigate}
        />
      );
    } else if (pathname === "/guide") {
      pageContent = <GuidePage onNavigate={handleNavigate} onLoadDemo={handleOpenDemo} />;
    } else if (pathname === "/about") {
      pageContent = <AboutPage onNavigate={handleNavigate} onLoadDemo={handleOpenDemo} />;
    } else if (pathname === "/privacy") {
      pageContent = <PrivacyPage onNavigate={handleNavigate} />;
    } else if (pathname === "/terms") {
      pageContent = <TermsPage onNavigate={handleNavigate} />;
    } else {
      pageContent = (
        <NotFoundPage
          path={pathname}
          onNavigate={handleNavigate}
          onLoadDemo={handleOpenDemo}
        />
      );
    }

    return (
      <SiteShell
        currentPath={pathname}
        onNavigate={handleNavigate}
        onLoadDemo={handleOpenDemo}
      >
        {pageContent}
      </SiteShell>
    );
  }

  const selectedSim = selectedSimId ? activeWorkspace.save.sims[selectedSimId] ?? null : null;

  const handleCloseActive = () => {
    if (sharedWorkspace) {
      setSharedWorkspace(null);
      window.history.replaceState({}, "", "/");
    } else {
      closeWorkspace();
    }
  };

  const handleSaveSharedCopyLocally = async () => {
    if (!sharedWorkspace) return;
    const copy: LineageWorkspace = {
      ...sharedWorkspace.workspace,
      profile: {
        ...sharedWorkspace.workspace.profile,
        id: `shared-${sharedWorkspace.slug}-${Date.now().toString(36)}`,
        updatedAt: new Date().toISOString(),
      },
    };
    await importWorkspace(copy);
    setSharedWorkspace(null);
    window.history.replaceState({}, "", "/");
    showToast("Saved a local editable copy.");
  };

  const handleJumpToSim = (simId: string) => {
    selectSim(simId);
    setMobileSidebarOpen(false);
    setJumpTarget((prev) => ({ id: simId, seq: (prev?.seq ?? 0) + 1 }));
  };

  const handleCrownHeir = (simId: string) => {
    if (isReadOnlyShare) return;
    const sim = activeWorkspace.save.sims[simId];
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
      const blob = await renderDynastyRecapCard(activeWorkspace, layout.generationCount);
      const slug = activeWorkspace.profile.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "plumbob";
      triggerBlobDownload(blob, `${slug}-recap.png`);
      showToast("Downloaded Dynasty Recap Card PNG!");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not export Recap Card.");
    } finally {
      setExportingRecap(false);
    }
  };

  const handleExportJson = () => {
    const slug = activeWorkspace.profile.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "plumbob";
    triggerFileDownload(
      serializeWorkspaceJson(activeWorkspace),
      `${slug}.plumbob.json`,
      "application/json",
    );
  };

  const handleExportGedcom = () => {
    const slug = activeWorkspace.profile.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "plumbob";
    triggerFileDownload(exportWorkspaceGedcom(activeWorkspace), `${slug}.ged`, "text/plain;charset=utf-8");
  };

  const handleToggleCompanion = () => {
    setCompanionOpen((prev) => {
      const next = !prev;
      if (next) clearUnreadChronicle();
      return next;
    });
  };

  return (
    <div className="flex h-[100dvh] w-screen flex-col overflow-hidden bg-velvet-950 text-parchment-100">
      <Header
        workspace={activeWorkspace}
        visibleCount={layout.totalVisibleSims}
        generationCount={layout.generationCount}
        storagePersisted={storagePersisted}
        parsing={parsingState.active}
        folderWatchSupported={folderWatchSupported}
        watchingFileName={watchingFileName}
        companionOpen={companionOpen}
        unreadChronicleCount={unreadChronicleCount}
        exportingRecap={exportingRecap}
        readOnlyShare={isReadOnlyShare}
        onBack={handleCloseActive}
        onToggleFolderWatch={() => void handleToggleFolderWatch()}
        onReimportSave={(file) => void handleParseSaveFile(file)}
        onExportRecapCard={() => void handleExportRecapCard()}
        onExportJson={handleExportJson}
        onExportGedcom={handleExportGedcom}
        onOpenCloudShare={() => setCloudShareOpen(true)}
        onToggleCompanion={handleToggleCompanion}
        onToggleMobileSidebar={() => setMobileSidebarOpen((v) => !v)}
      />

      {isReadOnlyShare && (
        <div className="flex items-center justify-between border-b border-plumbob-400/25 bg-plumbob-500/10 px-4 py-1.5 text-xs text-plumbob-200">
          <span>Viewing a spoiler-free shared tree (read-only).</span>
          <button
            type="button"
            onClick={() => void handleSaveSharedCopyLocally()}
            className="rounded-md border border-plumbob-400/50 bg-plumbob-500/20 px-2.5 py-1 text-[11px] font-semibold text-plumbob-100 transition hover:bg-plumbob-500/30"
          >
            Save local copy
          </button>
        </div>
      )}

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop docked sidebar / Mobile slide-over sidebar */}
        {mobileSidebarOpen && (
          <div
            onClick={() => setMobileSidebarOpen(false)}
            className="fixed inset-0 z-30 bg-black/55 backdrop-blur-[2px] lg:hidden"
          />
        )}
        <div
          className={`${
            mobileSidebarOpen ? "fixed inset-y-0 left-0 z-40 flex" : "hidden"
          } lg:static lg:z-auto lg:flex`}
        >
          <Sidebar
            workspace={activeWorkspace}
            selectedSimId={selectedSimId}
            focusSimId={focusSimId}
            searchQuery={searchQuery}
            filters={filters}
            onSearchChange={setSearchQuery}
            onFiltersChange={setFilters}
            onClearFocus={() => setFocusSim(null)}
            onJumpToSim={handleJumpToSim}
            onCloseMobile={() => setMobileSidebarOpen(false)}
          />
        </div>

        <main className="relative min-w-0 flex-1">
          <TreeCanvas
            layout={layout}
            allEdges={activeWorkspace.edges}
            portraits={activeWorkspace.portraits ?? {}}
            selectedSimId={selectedSimId}
            jumpToSimId={jumpTarget}
            onSelectSim={selectSim}
            onToggleCollapse={isReadOnlyShare ? () => {} : toggleCollapseSim}
            onFocusSim={setFocusSim}
          />

          {toast && (
            <div className="animate-toast-in pointer-events-none absolute top-3.5 left-1/2 z-30 -translate-x-1/2 rounded-full border border-brass-400/35 bg-velvet-900/95 px-4 py-2 text-xs font-medium text-plumbob-200 shadow-xl shadow-black/50 backdrop-blur-md">
              {toast}
            </div>
          )}

          {parsingState.active && (
            <div className="absolute inset-0 z-40 flex items-center justify-center bg-velvet-950/75 p-4 backdrop-blur-sm">
              <div className="animate-modal-in scrapbook-plate relative w-full max-w-md rounded-2xl border border-brass-400/35 p-5 shadow-2xl shadow-black/60">
                <BrassPhotoCorners />
                <p className="font-display mb-2 text-center text-sm font-semibold text-parchment-50">
                  Weaving updated chronicle
                </p>
                <SaveCompileStage
                  step={parsingState.step}
                  percent={parsingState.percent}
                  compact
                />
              </div>
            </div>
          )}
        </main>

        {selectedSim && (
          <>
            <div
              onClick={() => selectSim(null)}
              className="fixed inset-0 z-30 bg-black/50 backdrop-blur-[2px] lg:hidden"
            />
            <div className="fixed inset-y-0 right-0 z-40 flex lg:static lg:z-auto">
              <SimDrawer
                workspace={activeWorkspace}
                sim={selectedSim}
                isFocused={focusSimId === selectedSim.simId}
                onClose={() => selectSim(null)}
                onFocus={setFocusSim}
                onJumpToSim={handleJumpToSim}
                onUpdateSim={isReadOnlyShare ? () => {} : updateSim}
                onUpdateNote={isReadOnlyShare ? () => {} : updateSimNote}
                onSetPortrait={isReadOnlyShare ? () => {} : setSimPortrait}
                onSetRebirthNext={isReadOnlyShare ? () => {} : setRebirthNext}
                onAddEdge={isReadOnlyShare ? () => {} : addEdge}
                onUpdateEdge={isReadOnlyShare ? () => {} : updateEdge}
                onDeleteEdge={isReadOnlyShare ? () => {} : deleteEdge}
              />
            </div>
          </>
        )}

        {companionOpen && (
          <>
            <div
              onClick={() => setCompanionOpen(false)}
              className="fixed inset-0 z-30 bg-black/50 backdrop-blur-[2px] lg:hidden"
            />
            <div className="fixed inset-y-0 right-0 z-40 flex lg:static lg:z-auto">
              <CompanionPanel
                workspace={activeWorkspace}
                lastDiffSummary={lastDiffSummary}
                selectedHouseholdId={filters.householdId}
                onClose={() => setCompanionOpen(false)}
                onJumpToSim={handleJumpToSim}
                onCrownHeir={handleCrownHeir}
                onAddEvent={isReadOnlyShare ? () => {} : addTimelineEvent}
                onDeleteEvent={isReadOnlyShare ? () => {} : deleteTimelineEvent}
                onSetChallengeRuleset={isReadOnlyShare ? () => {} : setChallengeRuleset}
                onToggleChallengeGoal={isReadOnlyShare ? () => {} : toggleChallengeGoal}
                onAddCustomGoal={isReadOnlyShare ? () => {} : addCustomChallengeGoal}
                onToggleCustomGoal={isReadOnlyShare ? () => {} : toggleCustomChallengeGoal}
                onDeleteCustomGoal={isReadOnlyShare ? () => {} : deleteCustomChallengeGoal}
              />
            </div>
          </>
        )}
      </div>

      {cloudShareOpen && !isReadOnlyShare && (
        <CloudShareModal
          workspace={activeWorkspace}
          onClose={() => setCloudShareOpen(false)}
          onImportCloudWorkspace={importWorkspace}
          onToast={showToast}
        />
      )}
    </div>
  );
}

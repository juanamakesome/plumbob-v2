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
import { ContactPage } from "@/ui/pages/ContactPage";
import { GuidePage } from "@/ui/pages/GuidePage";
import { LegacyTrackerPage } from "@/ui/pages/LegacyTrackerPage";
import { NotFoundPage } from "@/ui/pages/NotFoundPage";
import { PlumTreeAlternativePage } from "@/ui/pages/PlumTreeAlternativePage";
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

const ROUTE_META: Record<string, { title: string; description: string }> = {
  "/": {
    title: "Plumbob Lineage | Sims 4 Family Tree Scrapbook",
    description:
      "Free, local-first Sims 4 .save family tree scrapbook and second-monitor dynasty companion. Parse saves in your browser, archive culled ancestors, track legacy challenges, and export heirloom recap cards.",
  },
  "/guide": {
    title: "User Guide & FAQ | Plumbob Lineage",
    description:
      "How to find your Sims 4 .save files on Windows and macOS, set up live Watch Saves/ folder sync, crop heirloom portraits, and export JSON or GEDCOM backups.",
  },
  "/about": {
    title: "About & Changelog | Plumbob Lineage",
    description:
      "Learn how Plumbob Lineage parses Sims 4 .save files locally in your browser with zero uploads, no subscriptions, and full data portability.",
  },
  "/contact": {
    title: "Contact | Plumbob Lineage",
    description:
      "Get in touch with Plumbob Lineage for feedback, save-parsing bug reports, or privacy requests.",
  },
  "/plum-tree-app-alternative": {
    title: "Free Plum Tree App Alternative (Auto .save Import) | Plumbob Lineage",
    description:
      "Looking for a free Plum Tree App alternative? Drop any Sims 4 .save file into Plumbob Lineage to build an interactive family tree automatically in your browser—no login or manual typing.",
  },
  "/sims-4-legacy-challenge-tracker": {
    title: "Free Sims 4 Legacy Challenge Tracker & Second-Monitor Companion | Plumbob Lineage",
    description:
      "Track Sims 4 Legacy, Not So Berry, 100 Baby, and Decades challenges right beside your auto-updating family tree. Live Watch Saves/ sync, RNG rollers, culled ancestor archiving, and Recap PNGs.",
  },
  "/privacy": {
    title: "Privacy Policy | Plumbob Lineage",
    description:
      "Local-first privacy guarantees for Plumbob Lineage. Your Sims 4 .save files are parsed locally in your browser and never uploaded.",
  },
  "/terms": {
    title: "Terms of Service | Plumbob Lineage",
    description:
      "Terms of service and Electronic Arts / Maxis fan-project trademark notice for Plumbob Lineage.",
  },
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
    createBlankWorkspace,
    renameWorkspace,
    openSavedWorkspace,
    importWorkspace,
    deleteSavedWorkspace,
    closeWorkspace,
    selectSim,
    setFocusSim,
    setSearchQuery,
    setFilters,
    toggleCollapseSim,
    addSim,
    addRelativeSim,
    deleteSim,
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

  // Dynamic document title, meta description, and canonical URL based on active tree or route
  useEffect(() => {
    const meta = ROUTE_META[pathname];
    if (activeWorkspace) {
      document.title = `${activeWorkspace.profile.name} | Plumbob Lineage`;
    } else {
      document.title = meta?.title ?? "Page Not Found | Plumbob Lineage";
    }
    if (meta) {
      const descEl = document.querySelector('meta[name="description"]');
      if (descEl) descEl.setAttribute("content", meta.description);
      const canonEl = document.querySelector('link[rel="canonical"]');
      if (canonEl) {
        canonEl.setAttribute(
          "href",
          pathname === "/" ? "https://plumboblineage.com/" : `https://plumboblineage.com${pathname}`,
        );
      }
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

    const handleCreateBlankTree = () => {
      if (pathname !== "/") {
        window.history.pushState({}, "", "/");
        setPathname("/");
      }
      void createBlankWorkspace();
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
          onCreateBlankTree={handleCreateBlankTree}
          onOpenSaved={(id) => void openSavedWorkspace(id)}
          onDeleteSaved={(id) => void deleteSavedWorkspace(id)}
          onNavigate={handleNavigate}
        />
      );
    } else if (pathname === "/guide") {
      pageContent = <GuidePage onNavigate={handleNavigate} onLoadDemo={handleOpenDemo} />;
    } else if (pathname === "/plum-tree-app-alternative") {
      pageContent = (
        <PlumTreeAlternativePage onNavigate={handleNavigate} onLoadDemo={handleOpenDemo} />
      );
    } else if (pathname === "/sims-4-legacy-challenge-tracker") {
      pageContent = <LegacyTrackerPage onNavigate={handleNavigate} onLoadDemo={handleOpenDemo} />;
    } else if (pathname === "/about") {
      pageContent = <AboutPage onNavigate={handleNavigate} onLoadDemo={handleOpenDemo} />;
    } else if (pathname === "/contact") {
      pageContent = <ContactPage onNavigate={handleNavigate} />;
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
        onRenameWorkspace={isReadOnlyShare ? undefined : renameWorkspace}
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
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-plumbob-400/25 bg-plumbob-500/10 px-4 py-2 text-xs text-plumbob-200">
          <span>Viewing a spoiler-free shared tree (read-only).</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleSaveSharedCopyLocally()}
              className="rounded-md border border-plumbob-400/45 bg-plumbob-500/15 px-2.5 py-1 text-[11px] font-semibold text-plumbob-100 transition hover:bg-plumbob-500/25"
            >
              Save local copy
            </button>
            <button
              type="button"
              onClick={handleCloseActive}
              className="rounded-md bg-plumbob-400 px-2.5 py-1 text-[11px] font-semibold text-velvet-950 transition hover:bg-plumbob-300"
            >
              Build your own free tree →
            </button>
          </div>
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
            readOnly={isReadOnlyShare}
            onSearchChange={setSearchQuery}
            onFiltersChange={setFilters}
            onClearFocus={() => setFocusSim(null)}
            onJumpToSim={handleJumpToSim}
            onAddSim={
              isReadOnlyShare
                ? undefined
                : (input) => {
                    const id = addSim(input);
                    if (id) handleJumpToSim(id);
                  }
            }
            onCloseMobile={() => setMobileSidebarOpen(false)}
          />
        </div>

        <main className="relative min-w-0 flex-1">
          <TreeCanvas
            layout={layout}
            allEdges={activeWorkspace.edges}
            portraits={activeWorkspace.portraits ?? {}}
            totalSimCount={Object.keys(activeWorkspace.save.sims).length}
            readOnly={isReadOnlyShare}
            selectedSimId={selectedSimId}
            jumpToSimId={jumpTarget}
            onSelectSim={selectSim}
            onToggleCollapse={isReadOnlyShare ? () => {} : toggleCollapseSim}
            onFocusSim={setFocusSim}
            onAddFounder={
              isReadOnlyShare
                ? undefined
                : (input) => {
                    const id = addSim(input);
                    if (id) handleJumpToSim(id);
                  }
            }
            onAddChildToHub={
              isReadOnlyShare
                ? undefined
                : (parentIds, name) => {
                    const anchor = parentIds[0];
                    if (!anchor) return;
                    const id = addRelativeSim({
                      anchorSimId: anchor,
                      relation: "child",
                      name,
                      parentSimIds: parentIds,
                    });
                    if (id) handleJumpToSim(id);
                  }
            }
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
                readOnly={isReadOnlyShare}
                onClose={() => selectSim(null)}
                onFocus={setFocusSim}
                onJumpToSim={handleJumpToSim}
                onUpdateSim={isReadOnlyShare ? () => {} : updateSim}
                onUpdateNote={isReadOnlyShare ? () => {} : updateSimNote}
                onSetPortrait={isReadOnlyShare ? () => {} : setSimPortrait}
                onSetRebirthNext={isReadOnlyShare ? () => {} : setRebirthNext}
                onAddRelative={
                  isReadOnlyShare
                    ? undefined
                    : (input) => {
                        const id = addRelativeSim(input);
                        if (id) handleJumpToSim(id);
                      }
                }
                onDeleteSim={
                  isReadOnlyShare
                    ? undefined
                    : (simId) => {
                        const name = activeWorkspace.save.sims[simId]?.name ?? "Sim";
                        deleteSim(simId);
                        showToast(`Removed ${name} from tree.`);
                      }
                }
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

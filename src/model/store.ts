// Central Zustand store for Plumbob Lineage v2.
// Manages active workspace, IndexedDB persistence, filters, focus, edits,
// save-to-save Chronicle diffs, and Legacy Challenge progress.

import { create } from "zustand";
import { computeFamilyGroups, deriveEdgesFromSave } from "@/canvas/graph";
import { createDefaultChallengeProgress } from "@/companion/challenges";
import { diffSaves, type SaveDiffSummary } from "@/diff/diffSaves";
import {
  createBlankWorkspaceData,
  createManualSim,
  isCulledPlaceholderStub,
  isParentEdgeType,
  isPartnerEdgeType,
  makePairingGroupId,
  type CreateSimInput,
  type LineageWorkspace,
} from "@/model/helpers";
import type {
  ExtractedSave,
  ExtractedSim,
  RelationshipEdge,
  RelationshipEdgeType,
  SaveProfile,
  TimelineEvent,
} from "@/model/types";
import {
  deleteWorkspaceFromDb,
  listWorkspaceProfiles,
  loadWorkspaceFromDb,
  requestPersistentStorage,
  saveWorkspaceToDb,
} from "@/storage/db";

export interface TreeFiltersState {
  familyGroupIndex: number | "all";
  householdId: string | null;
  hideMcccAutonomous: boolean;
  hideNpc: boolean;
  hidePets: boolean;
  hideCulledStubs: boolean;
  hideSpoilers: boolean;
  showSecretLore: boolean;
}

export interface AddRelativeInput extends CreateSimInput {
  anchorSimId: string;
  relation: "partner" | "child" | "parent";
  edgeType?: RelationshipEdgeType;
  /** Optional explicit parent IDs when adding a child (e.g. from a couple's Pairing Hub) */
  parentSimIds?: string[];
  /** When adding a second parent, also link the two parents as spouses */
  linkParentsAsSpouses?: boolean;
}

interface LineageStore {
  workspace: LineageWorkspace | null;
  savedProfiles: SaveProfile[];
  storagePersisted: boolean;
  persistenceError: string | null;
  canUndo: boolean;
  canRedo: boolean;
  selectedSimId: string | null;
  focusSimId: string | null;
  searchQuery: string;
  filters: TreeFiltersState;
  lastDiffSummary: SaveDiffSummary | null;
  unreadChronicleCount: number;

  init: () => Promise<void>;
  clearPersistenceError: () => void;
  undo: () => void;
  redo: () => void;
  loadExtractedSave: (save: ExtractedSave) => Promise<SaveDiffSummary | null>;
  loadDemo: () => Promise<void>;
  createBlankWorkspace: (name?: string) => Promise<void>;
  renameWorkspace: (name: string) => void;
  openSavedWorkspace: (id: string) => Promise<void>;
  importWorkspace: (workspace: LineageWorkspace) => Promise<void>;
  deleteSavedWorkspace: (id: string) => Promise<void>;
  closeWorkspace: () => void;

  selectSim: (simId: string | null) => void;
  setFocusSim: (simId: string | null) => void;
  setSearchQuery: (q: string) => void;
  setFilters: (patch: Partial<TreeFiltersState>) => void;
  toggleCollapseSim: (simId: string) => void;

  addSim: (input: CreateSimInput) => string | null;
  addRelativeSim: (input: AddRelativeInput) => string | null;
  deleteSim: (simId: string) => void;
  updateSim: (simId: string, patch: Partial<ExtractedSim>) => void;
  updateSimNote: (simId: string, note: string) => void;
  setSimPortrait: (simId: string, dataUrl: string | null) => void;
  setRebirthNext: (simId: string, nextSimId: string | null) => void;
  addEdge: (input: {
    sourceSimId: string;
    targetSimId: string;
    type: RelationshipEdgeType;
    pairingGroupId?: string | null;
  }) => void;
  updateEdge: (edgeId: string, patch: Partial<RelationshipEdge>) => void;
  deleteEdge: (edgeId: string) => void;

  // Slice 3: Chronicle & Challenge actions
  clearUnreadChronicle: () => void;
  addTimelineEvent: (input: {
    title: string;
    description: string;
    kind: TimelineEvent["kind"];
    taggedSimIds?: string[];
  }) => void;
  deleteTimelineEvent: (eventId: string) => void;
  setChallengeRuleset: (rulesetId: string) => void;
  toggleChallengeGoal: (goalId: string) => void;
  addCustomChallengeGoal: (label: string) => void;
  toggleCustomChallengeGoal: (goalId: string) => void;
  deleteCustomChallengeGoal: (goalId: string) => void;
}

const DEFAULT_FILTERS: TreeFiltersState = {
  familyGroupIndex: 0,
  householdId: null,
  hideMcccAutonomous: false,
  hideNpc: false,
  hidePets: true,
  hideCulledStubs: false,
  hideSpoilers: false,
  showSecretLore: true,
};

const PERSIST_DEBOUNCE_MS = 350;

let pendingPersist: {
  workspace: LineageWorkspace;
  portraitsDirty: boolean;
  callbacks: Array<() => void>;
} | null = null;
let persistTimer: ReturnType<typeof setTimeout> | null = null;
let persistInFlight: Promise<void> | null = null;

async function drainPersistQueue(): Promise<void> {
  if (persistInFlight) return persistInFlight;
  persistInFlight = (async () => {
    while (pendingPersist) {
      const batch = pendingPersist;
      pendingPersist = null;
      const updated: LineageWorkspace = {
        ...batch.workspace,
        profile: { ...batch.workspace.profile, updatedAt: new Date().toISOString() },
      };
      try {
        await saveWorkspaceToDb(updated, { portraitsDirty: batch.portraitsDirty });
        if (useLineageStore.getState().persistenceError !== null) {
          useLineageStore.setState({ persistenceError: null });
        }
        for (const cb of batch.callbacks) cb();
      } catch (err) {
        if (typeof indexedDB !== "undefined") {
          const msg =
            err instanceof Error
              ? err.message
              : "Could not save changes to local browser storage.";
          useLineageStore.setState({ persistenceError: msg });
        }
      }
    }
  })().finally(() => {
    persistInFlight = null;
    if (pendingPersist) {
      void drainPersistQueue();
    }
  });
  return persistInFlight;
}

export async function flushPendingPersistence(): Promise<void> {
  if (persistTimer !== null) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  await drainPersistQueue();
}

function persistQuietly(
  workspace: LineageWorkspace,
  options?: { portraitsDirty?: boolean; onDone?: () => void } | (() => void),
) {
  const opts = typeof options === "function" ? { onDone: options } : (options ?? {});
  const callbacks = pendingPersist ? [...pendingPersist.callbacks] : [];
  if (opts.onDone) callbacks.push(opts.onDone);
  pendingPersist = {
    workspace,
    portraitsDirty: Boolean(pendingPersist?.portraitsDirty || opts.portraitsDirty),
    callbacks,
  };
  if (persistTimer !== null) {
    clearTimeout(persistTimer);
  }
  persistTimer = setTimeout(() => {
    persistTimer = null;
    void drainPersistQueue();
  }, PERSIST_DEBOUNCE_MS);
  (persistTimer as { unref?: () => void }).unref?.();
}

const MAX_HISTORY_STEPS = 25;
let undoStack: LineageWorkspace[] = [];
let redoStack: LineageWorkspace[] = [];
let lastHistoryEntry: { tag: string; ts: number } | null = null;

function clearHistory() {
  undoStack = [];
  redoStack = [];
  lastHistoryEntry = null;
}

function recordUndoSnapshot(ws: LineageWorkspace, tag?: string) {
  const now = Date.now();
  if (tag && lastHistoryEntry && lastHistoryEntry.tag === tag && now - lastHistoryEntry.ts < 1200) {
    lastHistoryEntry.ts = now;
    return;
  }
  undoStack.push(ws);
  if (undoStack.length > MAX_HISTORY_STEPS) {
    undoStack.shift();
  }
  redoStack = [];
  lastHistoryEntry = tag ? { tag, ts: now } : null;
}

export const useLineageStore = create<LineageStore>((set, get) => ({
  workspace: null,
  savedProfiles: [],
  storagePersisted: false,
  persistenceError: null,
  canUndo: false,
  canRedo: false,
  selectedSimId: null,
  focusSimId: null,
  searchQuery: "",
  filters: { ...DEFAULT_FILTERS },
  lastDiffSummary: null,
  unreadChronicleCount: 0,

  init: async () => {
    const [persisted, profiles] = await Promise.all([
      requestPersistentStorage(),
      listWorkspaceProfiles(),
    ]);
    set({ storagePersisted: persisted, savedProfiles: profiles });
  },

  clearPersistenceError: () => set({ persistenceError: null }),

  undo: () => {
    const current = get().workspace;
    if (!current || undoStack.length === 0) return;
    const prev = undoStack.pop()!;
    redoStack.push(current);
    lastHistoryEntry = null;
    const { selectedSimId, focusSimId } = get();
    set({
      workspace: prev,
      canUndo: undoStack.length > 0,
      canRedo: redoStack.length > 0,
      selectedSimId: selectedSimId && prev.save.sims[selectedSimId] ? selectedSimId : null,
      focusSimId: focusSimId && prev.save.sims[focusSimId] ? focusSimId : null,
    });
    persistQuietly(prev, { portraitsDirty: true });
  },

  redo: () => {
    const current = get().workspace;
    if (!current || redoStack.length === 0) return;
    const next = redoStack.pop()!;
    undoStack.push(current);
    lastHistoryEntry = null;
    const { selectedSimId, focusSimId } = get();
    set({
      workspace: next,
      canUndo: undoStack.length > 0,
      canRedo: redoStack.length > 0,
      selectedSimId: selectedSimId && next.save.sims[selectedSimId] ? selectedSimId : null,
      focusSimId: focusSimId && next.save.sims[focusSimId] ? focusSimId : null,
    });
    persistQuietly(next, { portraitsDirty: true });
  },

  loadExtractedSave: async (save) => {
    const now = new Date().toISOString();
    const id = `slot-${save.saveSlotId}`;
    const existing = await loadWorkspaceFromDb(id);

    // Run save-to-save diff BEFORE merging archived sims so EA culling (including placeholder stubs) is detected accurately
    let diffEvents: TimelineEvent[] = [];
    let diffSummary: SaveDiffSummary | null = null;
    if (existing) {
      const rawNextEdges = deriveEdgesFromSave(save, existing.edges);
      const diff = diffSaves(existing.save, existing.edges, save, rawNextEdges, now);
      diffEvents = diff.events;
      diffSummary = diff.summary;
    }

    // Preserve user archival overrides & real ancestor records (never let "Culled Ancestor" stubs overwrite archived Sims)
    const mergedSims: Record<string, ExtractedSim> = { ...save.sims };
    if (existing) {
      for (const [simId, prevSim] of Object.entries(existing.save.sims)) {
        const incoming = mergedSims[simId];
        if (!incoming || (isCulledPlaceholderStub(incoming) && !isCulledPlaceholderStub(prevSim))) {
          // Sim vanished from save (or became a missing-ref stub due to EA culling) -> preserve full ancestor record
          const archivedStatus =
            prevSim.status === "offscreen_ancestor" || simId.startsWith("manual:")
              ? prevSim.status
              : "purged_from_save";
          mergedSims[simId] = { ...prevSim, status: archivedStatus };
        } else {
          // Preserve user-authored metadata on active/present Sims
          mergedSims[simId] = {
            ...incoming,
            lineageBadges: prevSim.lineageBadges,
            rebirthPrevSimId: prevSim.rebirthPrevSimId,
            rebirthNextSimId: prevSim.rebirthNextSimId,
            customTraits: prevSim.customTraits,
            branchSource: prevSim.branchSource,
          };
        }
      }
    }

    const mergedFamilyGroups = computeFamilyGroups(mergedSims);
    const mergedSimCount = Object.keys(mergedSims).length;
    const mergedSave: ExtractedSave = {
      ...save,
      sims: mergedSims,
      simCount: mergedSimCount,
      familyGroups: mergedFamilyGroups,
      familyGroupCount: mergedFamilyGroups.length,
    };
    const edges = deriveEdgesFromSave(mergedSave, existing?.edges ?? []);

    const mergedEvents = [...diffEvents, ...(existing?.events ?? [])].slice(0, 500);

    const workspace: LineageWorkspace = {
      version: 2,
      profile: {
        id,
        saveSlotId: save.saveSlotId,
        name: existing?.profile.name ?? save.slotName ?? `Save Slot ${save.saveSlotId}`,
        modLoadoutTags: existing?.profile.modLoadoutTags ?? [],
        challengeRulesetId: existing?.profile.challengeRulesetId ?? null,
        createdAt: existing?.profile.createdAt ?? now,
        updatedAt: now,
      },
      save: mergedSave,
      edges,
      events: mergedEvents,
      collapsedSimIds: existing?.collapsedSimIds ?? [],
      notes: existing?.notes ?? {},
      portraits: existing?.portraits ?? {},
      challengeProgress:
        existing?.challengeProgress ?? createDefaultChallengeProgress("legacy-10-gen"),
    };

    try {
      await saveWorkspaceToDb(workspace, { portraitsDirty: true });
      set({ persistenceError: null });
    } catch (err) {
      if (typeof indexedDB !== "undefined") {
        set({
          persistenceError:
            err instanceof Error ? err.message : "Could not save workspace to browser storage.",
        });
      }
    }
    const profiles = await listWorkspaceProfiles();
    const isReimportOfCurrent = get().workspace?.profile.id === id;
    clearHistory();

    set((state) => ({
      workspace,
      savedProfiles: profiles,
      canUndo: false,
      canRedo: false,
      selectedSimId: isReimportOfCurrent ? state.selectedSimId : null,
      focusSimId: isReimportOfCurrent ? state.focusSimId : null,
      searchQuery: isReimportOfCurrent ? state.searchQuery : "",
      lastDiffSummary: diffSummary,
      unreadChronicleCount:
        diffEvents.length > 0
          ? (isReimportOfCurrent ? state.unreadChronicleCount : 0) + diffEvents.length
          : state.unreadChronicleCount,
      filters: isReimportOfCurrent
        ? state.filters
        : {
            ...DEFAULT_FILTERS,
            familyGroupIndex:
              mergedSave.familyGroups.length === 0 || mergedSave.familyGroups.length >= 4
                ? "all"
                : 0,
          },
    }));

    return diffSummary;
  },

  loadDemo: async () => {
    const { createDemoWorkspace } = await import("@/data/demo-dynasty");
    const demo = createDemoWorkspace();
    await saveWorkspaceToDb(demo, { portraitsDirty: true });
    const profiles = await listWorkspaceProfiles();
    clearHistory();
    set({
      workspace: demo,
      savedProfiles: profiles,
      canUndo: false,
      canRedo: false,
      selectedSimId: "demo_rowan",
      focusSimId: null,
      searchQuery: "",
      lastDiffSummary: null,
      unreadChronicleCount: 0,
      filters: { ...DEFAULT_FILTERS, familyGroupIndex: 0 },
    });
  },

  createBlankWorkspace: async (name) => {
    const blank = createBlankWorkspaceData(name);
    await saveWorkspaceToDb(blank);
    const profiles = await listWorkspaceProfiles();
    clearHistory();
    set({
      workspace: blank,
      savedProfiles: profiles,
      canUndo: false,
      canRedo: false,
      selectedSimId: null,
      focusSimId: null,
      searchQuery: "",
      lastDiffSummary: null,
      unreadChronicleCount: 0,
      filters: { ...DEFAULT_FILTERS, familyGroupIndex: "all", householdId: null },
    });
  },

  renameWorkspace: (name) => {
    const ws = get().workspace;
    const trimmed = name.trim();
    if (!ws || !trimmed || trimmed === ws.profile.name) return;
    recordUndoSnapshot(ws, "rename");
    const nextWs: LineageWorkspace = {
      ...ws,
      profile: { ...ws.profile, name: trimmed, updatedAt: new Date().toISOString() },
      save: { ...ws.save, slotName: trimmed },
    };
    set({ workspace: nextWs, canUndo: undoStack.length > 0, canRedo: false });
    persistQuietly(nextWs, () => {
      void listWorkspaceProfiles().then((profiles) => set({ savedProfiles: profiles }));
    });
  },

  openSavedWorkspace: async (id) => {
    const ws = await loadWorkspaceFromDb(id);
    if (!ws) return;
    // Strip legacy /demo-portraits/* paths if present in older IndexedDB snapshots
    const cleanedPortraits = Object.fromEntries(
      Object.entries(ws.portraits ?? {}).filter(([, url]) => !url.startsWith("/demo-portraits/")),
    );
    const cleanedWs: LineageWorkspace = { ...ws, portraits: cleanedPortraits };
    clearHistory();
    set({
      workspace: cleanedWs,
      canUndo: false,
      canRedo: false,
      selectedSimId: null,
      focusSimId: null,
      searchQuery: "",
      lastDiffSummary: null,
      unreadChronicleCount: 0,
      filters: {
        ...DEFAULT_FILTERS,
        familyGroupIndex:
          cleanedWs.save.familyGroups.length === 0 || cleanedWs.save.familyGroups.length >= 4
            ? "all"
            : 0,
      },
    });
  },

  importWorkspace: async (workspace) => {
    const updated: LineageWorkspace = {
      ...workspace,
      profile: { ...workspace.profile, updatedAt: new Date().toISOString() },
    };
    await saveWorkspaceToDb(updated);
    const profiles = await listWorkspaceProfiles();
    clearHistory();
    set({
      workspace: updated,
      savedProfiles: profiles,
      canUndo: false,
      canRedo: false,
      selectedSimId: null,
      focusSimId: null,
      searchQuery: "",
      lastDiffSummary: null,
      unreadChronicleCount: 0,
      filters: {
        ...DEFAULT_FILTERS,
        familyGroupIndex:
          updated.save.familyGroups.length === 0 || updated.save.familyGroups.length >= 4
            ? "all"
            : 0,
      },
    });
  },

  deleteSavedWorkspace: async (id) => {
    await deleteWorkspaceFromDb(id);
    const profiles = await listWorkspaceProfiles();
    const current = get().workspace;
    set({
      savedProfiles: profiles,
      workspace: current?.profile.id === id ? null : current,
    });
  },

  closeWorkspace: () => {
    clearHistory();
    set({
      workspace: null,
      canUndo: false,
      canRedo: false,
      selectedSimId: null,
      focusSimId: null,
      searchQuery: "",
      lastDiffSummary: null,
      unreadChronicleCount: 0,
    });
  },

  selectSim: (simId) => set({ selectedSimId: simId }),
  setFocusSim: (simId) => set({ focusSimId: simId }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setFilters: (patch) => set((s) => ({ filters: { ...s.filters, ...patch } })),

  toggleCollapseSim: (simId) => {
    const ws = get().workspace;
    if (!ws) return;
    const setIds = new Set(ws.collapsedSimIds);
    if (setIds.has(simId)) setIds.delete(simId);
    else setIds.add(simId);
    const nextWs: LineageWorkspace = { ...ws, collapsedSimIds: Array.from(setIds) };
    set({ workspace: nextWs });
    persistQuietly(nextWs);
  },

  addSim: (input) => {
    const ws = get().workspace;
    if (!ws) return null;
    const { filters } = get();
    const activeHhId =
      input.householdId !== undefined ? input.householdId : filters.householdId;
    const activeHh = activeHhId ? ws.save.households[activeHhId] : undefined;

    const newSim = createManualSim({
      ...input,
      householdId: activeHhId ?? null,
      householdName: input.householdName ?? activeHh?.name ?? null,
    });

    const nextSims = { ...ws.save.sims, [newSim.simId]: newSim };

    // Keep new Sim visible under the currently active family group / household filter
    const nextFamilyGroups = ws.save.familyGroups.map((fg, idx) =>
      filters.familyGroupIndex === idx ? [...fg, newSim.simId] : fg,
    );
    const nextHouseholds = { ...ws.save.households };
    if (activeHhId && nextHouseholds[activeHhId]) {
      nextHouseholds[activeHhId] = {
        ...nextHouseholds[activeHhId]!,
        members: [...nextHouseholds[activeHhId]!.members, newSim.simId],
      };
    }

    const total = Object.keys(nextSims).length;
    recordUndoSnapshot(ws);
    const nextWs: LineageWorkspace = {
      ...ws,
      save: {
        ...ws.save,
        sims: nextSims,
        simCount: total,
        totalSimCount: total,
        familyGroups: nextFamilyGroups,
        households: nextHouseholds,
      },
    };
    set({ workspace: nextWs, selectedSimId: newSim.simId, canUndo: undoStack.length > 0, canRedo: false });
    persistQuietly(nextWs);
    return newSim.simId;
  },

  addRelativeSim: (input) => {
    const ws = get().workspace;
    if (!ws) return null;
    const anchor = ws.save.sims[input.anchorSimId];
    if (!anchor) return null;

    const defaultAge =
      input.age !== undefined
        ? input.age
        : input.relation === "child"
          ? 4
          : input.relation === "parent"
            ? anchor.age === 64
              ? 64
              : 32
            : anchor.age ?? 16;

    const newSim = createManualSim({
      ...input,
      age: defaultAge,
      worldName: input.worldName !== undefined ? input.worldName : anchor.worldName,
      householdId: input.householdId !== undefined ? input.householdId : anchor.householdId,
      householdName: input.householdName !== undefined ? input.householdName : anchor.householdName,
    });

    const nextSims = { ...ws.save.sims, [newSim.simId]: newSim };

    // Add to any familyGroup containing the anchor Sim so the new relative stays visible
    const nextFamilyGroups = ws.save.familyGroups.map((fg) =>
      fg.includes(anchor.simId) ? [...fg, newSim.simId] : fg,
    );
    const nextHouseholds = { ...ws.save.households };
    if (newSim.householdId && nextHouseholds[newSim.householdId]) {
      nextHouseholds[newSim.householdId] = {
        ...nextHouseholds[newSim.householdId]!,
        members: [...nextHouseholds[newSim.householdId]!.members, newSim.simId],
      };
    }

    let nextEdges = [...ws.edges];
    const nowTag = `${Date.now().toString(36)}:${Math.random().toString(36).slice(2, 6)}`;

    if (input.relation === "partner") {
      const type: RelationshipEdgeType =
        input.edgeType && isPartnerEdgeType(input.edgeType) ? input.edgeType : "spouse";
      nextEdges.push({
        id: `manual:partner:${nowTag}`,
        sourceSimId: anchor.simId,
        targetSimId: newSim.simId,
        type,
        pairingGroupId: makePairingGroupId([anchor.simId, newSim.simId]),
        isLocked: true,
        visibility: "public",
        isExtracted: false,
      });
    } else if (input.relation === "child") {
      const type: RelationshipEdgeType =
        input.edgeType && isParentEdgeType(input.edgeType) ? input.edgeType : "biological_parent";
      const parentIds = Array.from(
        new Set(
          (input.parentSimIds && input.parentSimIds.length > 0
            ? input.parentSimIds
            : [anchor.simId]
          ).filter((pid) => Boolean(nextSims[pid])),
        ),
      );
      const pairingGroupId = makePairingGroupId(parentIds);
      for (let i = 0; i < parentIds.length; i++) {
        nextEdges.push({
          id: `manual:parent:${nowTag}:${i}`,
          sourceSimId: parentIds[i]!,
          targetSimId: newSim.simId,
          type,
          pairingGroupId,
          isLocked: true,
          visibility: "public",
          isExtracted: false,
        });
      }
    } else if (input.relation === "parent") {
      const type: RelationshipEdgeType =
        input.edgeType && isParentEdgeType(input.edgeType) ? input.edgeType : "biological_parent";
      const existingParentIds = Array.from(
        new Set(
          nextEdges
            .filter((e) => e.targetSimId === anchor.simId && isParentEdgeType(e.type))
            .map((e) => e.sourceSimId),
        ),
      );
      const allParentIds = Array.from(new Set([...existingParentIds, newSim.simId]));
      const pairingGroupId = makePairingGroupId(allParentIds);

      // Update existing parent edges of the anchor Sim so both parents share one Pairing Hub
      nextEdges = nextEdges.map((e) =>
        e.targetSimId === anchor.simId && isParentEdgeType(e.type)
          ? { ...e, pairingGroupId, isLocked: true }
          : e,
      );
      nextEdges.push({
        id: `manual:parent:${nowTag}`,
        sourceSimId: newSim.simId,
        targetSimId: anchor.simId,
        type,
        pairingGroupId,
        isLocked: true,
        visibility: "public",
        isExtracted: false,
      });

      if (input.linkParentsAsSpouses !== false && existingParentIds.length === 1) {
        const otherParentId = existingParentIds[0]!;
        const alreadyLinked = nextEdges.some(
          (e) =>
            isPartnerEdgeType(e.type) &&
            ((e.sourceSimId === otherParentId && e.targetSimId === newSim.simId) ||
              (e.sourceSimId === newSim.simId && e.targetSimId === otherParentId)),
        );
        if (!alreadyLinked) {
          nextEdges.push({
            id: `manual:spouse:${nowTag}`,
            sourceSimId: otherParentId,
            targetSimId: newSim.simId,
            type: "spouse",
            pairingGroupId: makePairingGroupId([otherParentId, newSim.simId]),
            isLocked: true,
            visibility: "public",
            isExtracted: false,
          });
        }
      }
    }

    const total = Object.keys(nextSims).length;
    recordUndoSnapshot(ws);
    const nextWs: LineageWorkspace = {
      ...ws,
      save: {
        ...ws.save,
        sims: nextSims,
        simCount: total,
        totalSimCount: total,
        totalRelations: nextEdges.length,
        familyGroups: nextFamilyGroups,
        households: nextHouseholds,
      },
      edges: nextEdges,
    };
    set({ workspace: nextWs, selectedSimId: newSim.simId, canUndo: undoStack.length > 0, canRedo: false });
    persistQuietly(nextWs);
    return newSim.simId;
  },

  deleteSim: (simId) => {
    const ws = get().workspace;
    if (!ws || !ws.save.sims[simId]) return;

    const nextSims: Record<string, ExtractedSim> = {};
    for (const [id, sim] of Object.entries(ws.save.sims)) {
      if (id === simId) continue;
      if (sim.rebirthPrevSimId === simId || sim.rebirthNextSimId === simId) {
        nextSims[id] = {
          ...sim,
          rebirthPrevSimId: sim.rebirthPrevSimId === simId ? null : sim.rebirthPrevSimId,
          rebirthNextSimId: sim.rebirthNextSimId === simId ? null : sim.rebirthNextSimId,
        };
      } else {
        nextSims[id] = sim;
      }
    }

    const nextEdges = ws.edges.filter((e) => e.sourceSimId !== simId && e.targetSimId !== simId);
    const nextNotes = { ...ws.notes };
    delete nextNotes[simId];
    const nextPortraits = { ...(ws.portraits ?? {}) };
    delete nextPortraits[simId];
    const nextCollapsed = ws.collapsedSimIds.filter((id) => id !== simId);
    const nextFamilyGroups = ws.save.familyGroups
      .map((fg) => fg.filter((id) => id !== simId))
      .filter((fg) => fg.length > 0);
    const nextHouseholds: typeof ws.save.households = {};
    for (const [hhId, hh] of Object.entries(ws.save.households)) {
      nextHouseholds[hhId] = {
        ...hh,
        members: hh.members.filter((m) => m !== simId),
      };
    }

    const total = Object.keys(nextSims).length;
    recordUndoSnapshot(ws);
    const nextWs: LineageWorkspace = {
      ...ws,
      save: {
        ...ws.save,
        sims: nextSims,
        simCount: total,
        totalSimCount: total,
        totalRelations: nextEdges.length,
        familyGroups: nextFamilyGroups,
        households: nextHouseholds,
      },
      edges: nextEdges,
      notes: nextNotes,
      portraits: nextPortraits,
      collapsedSimIds: nextCollapsed,
    };

    const { selectedSimId, focusSimId } = get();
    set({
      workspace: nextWs,
      canUndo: undoStack.length > 0,
      canRedo: false,
      selectedSimId: selectedSimId === simId ? null : selectedSimId,
      focusSimId: focusSimId === simId ? null : focusSimId,
    });
    persistQuietly(nextWs, { portraitsDirty: true });
  },

  updateSim: (simId, patch) => {
    const ws = get().workspace;
    if (!ws || !ws.save.sims[simId]) return;
    recordUndoSnapshot(ws, `sim:${simId}`);
    const nextSim: ExtractedSim = { ...ws.save.sims[simId]!, ...patch };
    const nextWs: LineageWorkspace = {
      ...ws,
      save: {
        ...ws.save,
        sims: { ...ws.save.sims, [simId]: nextSim },
      },
    };
    set({ workspace: nextWs, canUndo: undoStack.length > 0, canRedo: false });
    persistQuietly(nextWs);
  },

  updateSimNote: (simId, note) => {
    const ws = get().workspace;
    if (!ws) return;
    recordUndoSnapshot(ws, `note:${simId}`);
    const nextWs: LineageWorkspace = {
      ...ws,
      notes: { ...ws.notes, [simId]: note },
    };
    set({ workspace: nextWs, canUndo: undoStack.length > 0, canRedo: false });
    persistQuietly(nextWs);
  },

  setSimPortrait: (simId, dataUrl) => {
    const ws = get().workspace;
    if (!ws) return;
    recordUndoSnapshot(ws);
    const nextPortraits = { ...(ws.portraits ?? {}) };
    if (dataUrl) nextPortraits[simId] = dataUrl;
    else delete nextPortraits[simId];
    const nextWs: LineageWorkspace = {
      ...ws,
      portraits: nextPortraits,
    };
    set({ workspace: nextWs, canUndo: undoStack.length > 0, canRedo: false });
    persistQuietly(nextWs, { portraitsDirty: true });
  },

  setRebirthNext: (simId, nextSimId) => {
    const ws = get().workspace;
    if (!ws || !ws.save.sims[simId] || simId === nextSimId) return;
    recordUndoSnapshot(ws);
    const sims = { ...ws.save.sims };
    const prevNext = sims[simId]!.rebirthNextSimId;
    if (prevNext && sims[prevNext]) {
      sims[prevNext] = { ...sims[prevNext]!, rebirthPrevSimId: null };
    }
    sims[simId] = { ...sims[simId]!, rebirthNextSimId: nextSimId };
    if (nextSimId && sims[nextSimId]) {
      sims[nextSimId] = { ...sims[nextSimId]!, rebirthPrevSimId: simId };
    }
    const nextWs: LineageWorkspace = { ...ws, save: { ...ws.save, sims } };
    set({ workspace: nextWs, canUndo: undoStack.length > 0, canRedo: false });
    persistQuietly(nextWs);
  },

  addEdge: ({ sourceSimId, targetSimId, type, pairingGroupId }) => {
    const ws = get().workspace;
    if (!ws || sourceSimId === targetSimId) return;
    recordUndoSnapshot(ws);
    const newEdge: RelationshipEdge = {
      id: `manual:${Date.now()}:${Math.random().toString(36).slice(2, 7)}`,
      sourceSimId,
      targetSimId,
      type,
      pairingGroupId:
        pairingGroupId !== undefined
          ? pairingGroupId
          : makePairingGroupId([sourceSimId, targetSimId]),
      isLocked: true,
      visibility: "public",
      isExtracted: false,
    };
    const nextWs: LineageWorkspace = { ...ws, edges: [...ws.edges, newEdge] };
    set({ workspace: nextWs, canUndo: undoStack.length > 0, canRedo: false });
    persistQuietly(nextWs);
  },

  updateEdge: (edgeId, patch) => {
    const ws = get().workspace;
    if (!ws) return;
    recordUndoSnapshot(ws);
    const nextEdges = ws.edges.map((e) => (e.id === edgeId ? { ...e, ...patch } : e));
    const nextWs: LineageWorkspace = { ...ws, edges: nextEdges };
    set({ workspace: nextWs, canUndo: undoStack.length > 0, canRedo: false });
    persistQuietly(nextWs);
  },

  deleteEdge: (edgeId) => {
    const ws = get().workspace;
    if (!ws) return;
    recordUndoSnapshot(ws);
    const nextEdges = ws.edges.filter((e) => e.id !== edgeId);
    const nextWs: LineageWorkspace = { ...ws, edges: nextEdges };
    set({ workspace: nextWs, canUndo: undoStack.length > 0, canRedo: false });
    persistQuietly(nextWs);
  },

  clearUnreadChronicle: () => set({ unreadChronicleCount: 0 }),

  addTimelineEvent: ({ title, description, kind, taggedSimIds }) => {
    const ws = get().workspace;
    if (!ws || !title.trim()) return;
    const event: TimelineEvent = {
      id: `manual:${Date.now()}:${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim(),
      description: description.trim(),
      inGameDate: ws.save.timestamp ?? null,
      generationNumber: null,
      taggedSimIds: taggedSimIds ?? [],
      kind,
      createdAt: new Date().toISOString(),
    };
    const nextWs: LineageWorkspace = {
      ...ws,
      events: [event, ...ws.events].slice(0, 500),
    };
    set({ workspace: nextWs });
    persistQuietly(nextWs);
  },

  deleteTimelineEvent: (eventId) => {
    const ws = get().workspace;
    if (!ws) return;
    const nextWs: LineageWorkspace = {
      ...ws,
      events: ws.events.filter((e) => e.id !== eventId),
    };
    set({ workspace: nextWs });
    persistQuietly(nextWs);
  },

  setChallengeRuleset: (rulesetId) => {
    const ws = get().workspace;
    if (!ws) return;
    const prev = ws.challengeProgress ?? createDefaultChallengeProgress(rulesetId);
    const nextWs: LineageWorkspace = {
      ...ws,
      profile: { ...ws.profile, challengeRulesetId: rulesetId },
      challengeProgress: { ...prev, rulesetId },
    };
    set({ workspace: nextWs });
    persistQuietly(nextWs);
  },

  toggleChallengeGoal: (goalId) => {
    const ws = get().workspace;
    if (!ws) return;
    const prev = ws.challengeProgress ?? createDefaultChallengeProgress();
    const setIds = new Set(prev.completedGoalIds);
    if (setIds.has(goalId)) setIds.delete(goalId);
    else setIds.add(goalId);
    const nextWs: LineageWorkspace = {
      ...ws,
      challengeProgress: { ...prev, completedGoalIds: Array.from(setIds) },
    };
    set({ workspace: nextWs });
    persistQuietly(nextWs);
  },

  addCustomChallengeGoal: (label) => {
    const ws = get().workspace;
    if (!ws || !label.trim()) return;
    const prev = ws.challengeProgress ?? createDefaultChallengeProgress("custom");
    const nextGoal = {
      id: `cg:${Date.now()}:${Math.random().toString(36).slice(2, 6)}`,
      label: label.trim(),
      completed: false,
    };
    const nextWs: LineageWorkspace = {
      ...ws,
      challengeProgress: {
        ...prev,
        customGoals: [...prev.customGoals, nextGoal],
      },
    };
    set({ workspace: nextWs });
    persistQuietly(nextWs);
  },

  toggleCustomChallengeGoal: (goalId) => {
    const ws = get().workspace;
    if (!ws) return;
    const prev = ws.challengeProgress ?? createDefaultChallengeProgress("custom");
    const nextWs: LineageWorkspace = {
      ...ws,
      challengeProgress: {
        ...prev,
        customGoals: prev.customGoals.map((g) =>
          g.id === goalId ? { ...g, completed: !g.completed } : g,
        ),
      },
    };
    set({ workspace: nextWs });
    persistQuietly(nextWs);
  },

  deleteCustomChallengeGoal: (goalId) => {
    const ws = get().workspace;
    if (!ws) return;
    const prev = ws.challengeProgress ?? createDefaultChallengeProgress("custom");
    const nextWs: LineageWorkspace = {
      ...ws,
      challengeProgress: {
        ...prev,
        customGoals: prev.customGoals.filter((g) => g.id !== goalId),
      },
    };
    set({ workspace: nextWs });
    persistQuietly(nextWs);
  },
}));

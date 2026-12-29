// Right-hand Sim Inspector & Relationship Edge Editor drawer.
// Supports archival status, bloodline badges, Life & Death rebirth linking,
// MCCC branch tagging, edge locking, custom edges, custom traits, and lore notes.

import { Camera, Focus, Lock, Plus, RefreshCw, Trash2, Unlock, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { PortraitCropperModal } from "@/ui/PortraitCropperModal";
import {
  BRANCH_SOURCE_META,
  EDGE_TYPE_META,
  EDGE_VISIBILITY_LABELS,
  formatAgeLabel,
  formatGenderLabel,
  LINEAGE_BADGE_META,
  SIM_STATUS_META,
  type LineageWorkspace,
} from "@/model/helpers";
import type {
  BranchSource,
  EdgeVisibility,
  ExtractedSim,
  LineageBadge,
  RelationshipEdge,
  RelationshipEdgeType,
  SimStatus,
} from "@/model/types";

interface SimDrawerProps {
  workspace: LineageWorkspace;
  sim: ExtractedSim;
  isFocused: boolean;
  onClose: () => void;
  onFocus: (simId: string | null) => void;
  onJumpToSim: (simId: string) => void;
  onUpdateSim: (simId: string, patch: Partial<ExtractedSim>) => void;
  onUpdateNote: (simId: string, note: string) => void;
  onSetPortrait: (simId: string, dataUrl: string | null) => void;
  onSetRebirthNext: (simId: string, nextSimId: string | null) => void;
  onAddEdge: (input: {
    sourceSimId: string;
    targetSimId: string;
    type: RelationshipEdgeType;
  }) => void;
  onUpdateEdge: (edgeId: string, patch: Partial<RelationshipEdge>) => void;
  onDeleteEdge: (edgeId: string) => void;
}

const ALL_STATUSES = Object.keys(SIM_STATUS_META) as SimStatus[];
const ALL_BRANCH_SOURCES = Object.keys(BRANCH_SOURCE_META) as BranchSource[];
const ALL_BADGES = Object.keys(LINEAGE_BADGE_META) as LineageBadge[];
const ALL_EDGE_TYPES = Object.keys(EDGE_TYPE_META) as RelationshipEdgeType[];
const ALL_VISIBILITIES = Object.keys(EDGE_VISIBILITY_LABELS) as EdgeVisibility[];

export function SimDrawer({
  workspace,
  sim,
  isFocused,
  onClose,
  onFocus,
  onJumpToSim,
  onUpdateSim,
  onUpdateNote,
  onSetPortrait,
  onSetRebirthNext,
  onAddEdge,
  onUpdateEdge,
  onDeleteEdge,
}: SimDrawerProps) {
  const [newTrait, setNewTrait] = useState("");
  const [addingEdge, setAddingEdge] = useState(false);
  const [edgeTargetId, setEdgeTargetId] = useState("");
  const [edgeType, setEdgeType] = useState<RelationshipEdgeType>("partner");
  const [cropperOpen, setCropperOpen] = useState(false);
  const [pastedBlob, setPastedBlob] = useState<Blob | null>(null);

  const portraitUrl = workspace.portraits?.[sim.simId] ?? null;
  const initials = `${sim.firstName.slice(0, 1)}${sim.lastName.slice(0, 1)}`.toUpperCase() || "?";

  // Allow Ctrl+V image paste while a Sim is selected to open the Face Cropper immediately
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (cropperOpen) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            setPastedBlob(blob);
            setCropperOpen(true);
            return;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [cropperOpen]);

  const otherSims = useMemo(
    () =>
      Object.values(workspace.save.sims)
        .filter((s) => s.simId !== sim.simId)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [sim.simId, workspace.save.sims],
  );

  const simEdges = useMemo(
    () =>
      workspace.edges.filter(
        (e) => e.sourceSimId === sim.simId || e.targetSimId === sim.simId,
      ),
    [sim.simId, workspace.edges],
  );

  const toggleBadge = (badge: LineageBadge) => {
    const exists = sim.lineageBadges.includes(badge);
    const next = exists
      ? sim.lineageBadges.filter((b) => b !== badge)
      : [...sim.lineageBadges, badge];
    onUpdateSim(sim.simId, { lineageBadges: next });
  };

  const addCustomTrait = () => {
    const trimmed = newTrait.trim();
    if (!trimmed || sim.customTraits.includes(trimmed)) return;
    onUpdateSim(sim.simId, { customTraits: [...sim.customTraits, trimmed] });
    setNewTrait("");
  };

  const handleCreateEdge = () => {
    if (!edgeTargetId) return;
    onAddEdge({ sourceSimId: sim.simId, targetSimId: edgeTargetId, type: edgeType });
    setAddingEdge(false);
    setEdgeTargetId("");
  };

  return (
    <aside className="flex h-full w-96 shrink-0 flex-col border-l border-stone-800 bg-stone-900/95">
      {/* Header */}
      <div className="flex items-start justify-between border-b border-stone-800 p-4">
        <div className="flex min-w-0 flex-1 items-start gap-3 pr-2">
          <button
            type="button"
            title="Set or crop Sim portrait (or press Ctrl+V to paste a screenshot)"
            onClick={() => {
              setPastedBlob(null);
              setCropperOpen(true);
            }}
            className="group relative flex h-13 w-13 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-stone-700 bg-stone-800 text-sm font-bold text-stone-200 transition hover:border-emerald-400"
          >
            {portraitUrl ? (
              <img src={portraitUrl} alt={sim.name} className="h-full w-full object-cover" />
            ) : (
              initials
            )}
            <span className="absolute inset-0 flex items-center justify-center bg-black/55 opacity-0 transition group-hover:opacity-100">
              <Camera className="h-4 w-4 text-emerald-300" />
            </span>
          </button>

          <div className="min-w-0 flex-1">
            <input
              type="text"
              value={sim.name}
              onChange={(e) => {
                const name = e.target.value;
                const parts = name.trim().split(/\s+/);
                const firstName = parts[0] ?? "";
                const lastName = parts.slice(1).join(" ");
                onUpdateSim(sim.simId, { name, firstName, lastName });
              }}
              aria-label="Sim name"
              className="w-full rounded-md border border-transparent bg-transparent px-1 -ml-1 text-base font-bold text-stone-100 hover:border-stone-700 focus:border-emerald-500 focus:bg-stone-950 focus:outline-none"
            />
            <p className="mt-0.5 text-xs text-stone-400">
              {formatAgeLabel(sim.age)} · {formatGenderLabel(sim.gender)}
              {sim.occult ? ` · ${sim.occult}` : ""}
            </p>
            <p className="mt-0.5 text-[11px] text-stone-500">
              {sim.householdName ?? "No household"}
              {sim.worldName ? ` · ${sim.worldName}` : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onFocus(isFocused ? null : sim.simId)}
            title={isFocused ? "Clear focus" : "Focus this Sim's lineage"}
            className={`rounded-lg p-1.5 transition ${
              isFocused
                ? "bg-amber-500/20 text-amber-300"
                : "text-stone-400 hover:bg-stone-800 hover:text-white"
            }`}
          >
            <Focus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-5 overflow-y-auto p-4 text-xs">
        {/* Archival Status & Branch Source */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-medium text-stone-400">Status</label>
            <select
              value={sim.status}
              onChange={(e) => onUpdateSim(sim.simId, { status: e.target.value as SimStatus })}
              className="mt-1 w-full rounded-lg border border-stone-700 bg-stone-950 px-2 py-1.5 text-xs text-stone-100"
            >
              {ALL_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {SIM_STATUS_META[st].label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-stone-400">Branch Source</label>
            <select
              value={sim.branchSource}
              onChange={(e) =>
                onUpdateSim(sim.simId, { branchSource: e.target.value as BranchSource })
              }
              className="mt-1 w-full rounded-lg border border-stone-700 bg-stone-950 px-2 py-1.5 text-xs text-stone-100"
            >
              {ALL_BRANCH_SOURCES.map((bs) => (
                <option key={bs} value={bs}>
                  {BRANCH_SOURCE_META[bs].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Career & Aspiration */}
        {(sim.career?.careerName || sim.aspiration?.name) && (
          <div className="rounded-xl border border-stone-800 bg-stone-950/60 p-3 space-y-1">
            {sim.aspiration?.name && (
              <p className="text-stone-300">
                <span className="text-stone-500">Aspiration:</span> {sim.aspiration.name}
              </p>
            )}
            {sim.career?.careerName && (
              <p className="text-stone-300">
                <span className="text-stone-500">Career:</span> {sim.career.careerName} (Lv.{" "}
                {sim.career.careerLevel})
              </p>
            )}
          </div>
        )}

        {/* Lineage Badges */}
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
            Lineage &amp; Bloodline Badges
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {ALL_BADGES.map((b) => {
              const meta = LINEAGE_BADGE_META[b];
              const active = sim.lineageBadges.includes(b);
              return (
                <button
                  key={b}
                  type="button"
                  onClick={() => toggleBadge(b)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                    active
                      ? meta.className
                      : "border-stone-800 bg-stone-950 text-stone-500 hover:border-stone-600 hover:text-stone-300"
                  }`}
                >
                  <span>{meta.emoji}</span>
                  {meta.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Life & Death Rebirth Link */}
        <div>
          <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-amber-300/90 uppercase">
            <RefreshCw className="h-3 w-3" />
            Life &amp; Death Rebirth Link
          </p>
          {sim.rebirthPrevSimId && workspace.save.sims[sim.rebirthPrevSimId] && (
            <p className="mt-1 text-[11px] text-stone-400">
              Previous life:{" "}
              <button
                type="button"
                onClick={() => onJumpToSim(sim.rebirthPrevSimId!)}
                className="font-medium text-amber-300 underline-offset-2 hover:underline"
              >
                {workspace.save.sims[sim.rebirthPrevSimId]!.name}
              </button>
            </p>
          )}
          <div className="mt-1.5">
            <label className="block text-[11px] text-stone-400">Reborn as:</label>
            <select
              value={sim.rebirthNextSimId ?? ""}
              onChange={(e) => onSetRebirthNext(sim.simId, e.target.value || null)}
              className="mt-1 w-full rounded-lg border border-stone-700 bg-stone-950 px-2 py-1.5 text-xs text-stone-100"
            >
              <option value="">None</option>
              {otherSims.map((o) => (
                <option key={o.simId} value={o.simId}>
                  {o.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Relationships & Edge Locking */}
        <div>
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
              Relationships ({simEdges.length})
            </p>
            <button
              type="button"
              onClick={() => setAddingEdge((v) => !v)}
              className="inline-flex items-center gap-1 rounded-md border border-stone-700 bg-stone-800 px-2 py-0.5 text-[11px] text-stone-200 hover:border-emerald-500/60"
            >
              <Plus className="h-3 w-3" />
              Add Edge
            </button>
          </div>

          {addingEdge && (
            <div className="mt-2 space-y-2 rounded-xl border border-emerald-500/30 bg-stone-950 p-2.5">
              <select
                value={edgeType}
                onChange={(e) => setEdgeType(e.target.value as RelationshipEdgeType)}
                className="w-full rounded-lg border border-stone-700 bg-stone-900 px-2 py-1.5 text-xs text-stone-100"
              >
                {ALL_EDGE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {EDGE_TYPE_META[t].label}
                  </option>
                ))}
              </select>
              <select
                value={edgeTargetId}
                onChange={(e) => setEdgeTargetId(e.target.value)}
                className="w-full rounded-lg border border-stone-700 bg-stone-900 px-2 py-1.5 text-xs text-stone-100"
              >
                <option value="">Select Sim...</option>
                {otherSims.map((o) => (
                  <option key={o.simId} value={o.simId}>
                    {o.name}
                  </option>
                ))}
              </select>
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setAddingEdge(false)}
                  className="rounded-lg px-2.5 py-1 text-[11px] text-stone-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!edgeTargetId}
                  onClick={handleCreateEdge}
                  className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-stone-950 disabled:opacity-40"
                >
                  Save Locked Edge
                </button>
              </div>
            </div>
          )}

          <div className="mt-2 space-y-1.5">
            {simEdges.map((edge) => {
              const isSource = edge.sourceSimId === sim.simId;
              const otherId = isSource ? edge.targetSimId : edge.sourceSimId;
              const otherSim = workspace.save.sims[otherId];
              if (!otherSim) return null;
              return (
                <div
                  key={edge.id}
                  className="rounded-lg border border-stone-800 bg-stone-950/70 p-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onJumpToSim(otherId)}
                      className="truncate font-medium text-stone-200 hover:text-emerald-300"
                    >
                      {otherSim.name}
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        title={
                          edge.isLocked
                            ? "Locked (protected from re-import overwrite)"
                            : "Unlocked (click to lock)"
                        }
                        onClick={() => onUpdateEdge(edge.id, { isLocked: !edge.isLocked })}
                        className={`rounded p-1 ${
                          edge.isLocked
                            ? "text-amber-400 hover:bg-stone-800"
                            : "text-stone-500 hover:bg-stone-800 hover:text-stone-200"
                        }`}
                      >
                        {edge.isLocked ? (
                          <Lock className="h-3 w-3" />
                        ) : (
                          <Unlock className="h-3 w-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        title="Remove edge"
                        onClick={() => onDeleteEdge(edge.id)}
                        className="rounded p-1 text-stone-500 hover:bg-rose-950/60 hover:text-rose-400"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <select
                      value={edge.type}
                      onChange={(e) =>
                        onUpdateEdge(edge.id, {
                          type: e.target.value as RelationshipEdgeType,
                          isLocked: true,
                        })
                      }
                      className="flex-1 rounded border border-stone-800 bg-stone-900 px-1.5 py-0.5 text-[11px] text-stone-300"
                    >
                      {ALL_EDGE_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {EDGE_TYPE_META[t].label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={edge.visibility}
                      onChange={(e) =>
                        onUpdateEdge(edge.id, {
                          visibility: e.target.value as EdgeVisibility,
                          isLocked: true,
                        })
                      }
                      className="rounded border border-stone-800 bg-stone-900 px-1.5 py-0.5 text-[11px] text-stone-400"
                    >
                      {ALL_VISIBILITIES.map((v) => (
                        <option key={v} value={v}>
                          {EDGE_VISIBILITY_LABELS[v]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Traits + Custom Modded Traits */}
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
            Traits &amp; Modded Tags
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            {sim.traits.map((t) => (
              <span
                key={t.id}
                className="rounded-md border border-stone-800 bg-stone-950 px-2 py-0.5 text-[11px] text-stone-300"
              >
                {t.name}
              </span>
            ))}
            {sim.customTraits.map((ct) => (
              <span
                key={ct}
                className="inline-flex items-center gap-1 rounded-md border border-violet-500/30 bg-violet-500/15 px-2 py-0.5 text-[11px] text-violet-200"
              >
                {ct}
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSim(sim.simId, {
                      customTraits: sim.customTraits.filter((x) => x !== ct),
                    })
                  }
                  className="hover:text-white"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </span>
            ))}
          </div>
          <div className="mt-2 flex gap-1.5">
            <input
              type="text"
              value={newTrait}
              onChange={(e) => setNewTrait(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") addCustomTrait();
              }}
              placeholder="Add custom / modded trait..."
              className="flex-1 rounded-lg border border-stone-700 bg-stone-950 px-2.5 py-1 text-xs text-stone-100 placeholder-stone-500"
            />
            <button
              type="button"
              onClick={addCustomTrait}
              className="rounded-lg border border-stone-700 bg-stone-800 px-2.5 py-1 text-xs font-medium text-stone-200 hover:border-emerald-500/60"
            >
              Add
            </button>
          </div>
        </div>

        {/* Lore Notes */}
        <div>
          <label className="block text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
            Lore &amp; Notes
          </label>
          <textarea
            rows={4}
            value={workspace.notes[sim.simId] ?? ""}
            onChange={(e) => onUpdateNote(sim.simId, e.target.value)}
            placeholder="Write backstory, drama, or legacy rules notes..."
            className="mt-1.5 w-full rounded-xl border border-stone-700/80 bg-stone-950 p-2.5 text-xs text-stone-100 placeholder-stone-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      {cropperOpen && (
        <PortraitCropperModal
          simName={sim.name}
          existingPortraitUrl={portraitUrl}
          initialFile={pastedBlob}
          onSave={(dataUrl) => onSetPortrait(sim.simId, dataUrl)}
          onRemove={() => onSetPortrait(sim.simId, null)}
          onClose={() => {
            setCropperOpen(false);
            setPastedBlob(null);
          }}
        />
      )}
    </aside>
  );
}

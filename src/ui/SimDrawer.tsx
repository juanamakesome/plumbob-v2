// Right-hand Sim Inspector & Relationship Edge Editor drawer.
// Supports archival status, bloodline badges, Life & Death rebirth linking,
// MCCC branch tagging, edge locking, custom edges, custom traits, portraits, and lore notes.

import { Baby, Camera, Focus, Heart, Lock, Plus, RefreshCw, Trash2, Unlock, Users, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { SIMS4_TRAIT_POOL } from "@/companion/rng";
import aspirationsData from "@/data/aspirations.json";
import careersData from "@/data/careers.json";
import worldsData from "@/data/worlds.json";
import {
  AGE_STAGE_OPTIONS,
  BRANCH_SOURCE_META,
  EDGE_TYPE_META,
  EDGE_VISIBILITY_LABELS,
  formatAgeLabel,
  formatGenderLabel,
  isParentEdgeType,
  isPartnerEdgeType,
  LINEAGE_BADGE_META,
  OCCULT_STYLE,
  SIM_STATUS_META,
  type LineageWorkspace,
} from "@/model/helpers";
import type { AddRelativeInput } from "@/model/store";
import type {
  BranchSource,
  EdgeVisibility,
  ExtractedSim,
  LineageBadge,
  RelationshipEdge,
  RelationshipEdgeType,
  SimStatus,
} from "@/model/types";
import { GENDER_FEMALE, GENDER_MALE } from "@/parser/constants";
import { PortraitCropperModal } from "@/ui/PortraitCropperModal";

const WORLD_NAMES: string[] = Array.from(
  new Set(
    Object.entries(worldsData)
      .filter(([k, v]) => !k.startsWith("_") && typeof v === "string" && v !== "Unknown World")
      .map(([, v]) => v as string),
  ),
).sort();

const CAREER_NAMES: string[] = Array.from(
  new Set(
    Object.entries(careersData)
      .filter(([k, v]) => !k.startsWith("_") && typeof v === "object" && v !== null && "name" in v)
      .map(([, v]) => (v as { name: string }).name),
  ),
).sort();

const ASPIRATION_NAMES: string[] = Array.from(
  new Set(
    Object.entries(aspirationsData)
      .filter(([k, v]) => !k.startsWith("_") && typeof v === "object" && v !== null && "name" in v)
      .map(([, v]) => (v as { name: string }).name),
  ),
).sort();

const TRAIT_SUGGESTIONS: string[] = SIMS4_TRAIT_POOL.map((t) => t.name).sort();
const OCCULT_KEYS = Object.keys(OCCULT_STYLE);
const PARTNER_EDGE_TYPES: RelationshipEdgeType[] = ["spouse", "partner", "ex_partner", "affair"];
const PARENT_EDGE_TYPES: RelationshipEdgeType[] = [
  "biological_parent",
  "adoptive_parent",
  "step_parent",
  "surrogate",
  "alien_abduction",
];

interface SimDrawerProps {
  workspace: LineageWorkspace;
  sim: ExtractedSim;
  isFocused: boolean;
  readOnly?: boolean;
  onClose: () => void;
  onFocus: (simId: string | null) => void;
  onJumpToSim: (simId: string) => void;
  onUpdateSim: (simId: string, patch: Partial<ExtractedSim>) => void;
  onUpdateNote: (simId: string, note: string) => void;
  onSetPortrait: (simId: string, dataUrl: string | null) => void;
  onSetRebirthNext: (simId: string, nextSimId: string | null) => void;
  onAddRelative?: (input: AddRelativeInput) => void;
  onDeleteSim?: (simId: string) => void;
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
  readOnly = false,
  onClose,
  onFocus,
  onJumpToSim,
  onUpdateSim,
  onUpdateNote,
  onSetPortrait,
  onSetRebirthNext,
  onAddRelative,
  onDeleteSim,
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
  const [quickRel, setQuickRel] = useState<"partner" | "child" | "parent" | null>(null);
  const [relName, setRelName] = useState("");
  const [relEdgeType, setRelEdgeType] = useState<RelationshipEdgeType>("spouse");
  const [relCoParentId, setRelCoParentId] = useState<string>("");
  const [relAge, setRelAge] = useState<number>(16);
  const [relOccult, setRelOccult] = useState<string>("");
  const [relLinkSpouses, setRelLinkSpouses] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Reset inline forms when switching selected Sim
  useEffect(() => {
    setQuickRel(null);
    setRelName("");
    setConfirmDelete(false);
    setAddingEdge(false);
  }, [sim.simId]);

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

  const partnerSims = useMemo(() => {
    const ids = new Set<string>();
    for (const e of simEdges) {
      if (!isPartnerEdgeType(e.type)) continue;
      const otherId = e.sourceSimId === sim.simId ? e.targetSimId : e.sourceSimId;
      if (workspace.save.sims[otherId]) ids.add(otherId);
    }
    return Array.from(ids).map((id) => workspace.save.sims[id]!);
  }, [sim.simId, simEdges, workspace.save.sims]);

  const existingParentCount = useMemo(
    () =>
      simEdges.filter((e) => e.targetSimId === sim.simId && isParentEdgeType(e.type)).length,
    [sim.simId, simEdges],
  );

  const openQuickRelative = (kind: "partner" | "child" | "parent") => {
    if (quickRel === kind) {
      setQuickRel(null);
      return;
    }
    setQuickRel(kind);
    setRelName("");
    setRelOccult("");
    if (kind === "partner") {
      setRelEdgeType("spouse");
      setRelAge(sim.age ?? 16);
    } else if (kind === "child") {
      setRelEdgeType("biological_parent");
      setRelAge(4);
      setRelCoParentId(partnerSims[0]?.simId ?? "");
    } else {
      setRelEdgeType("biological_parent");
      setRelAge(sim.age === 64 ? 64 : 32);
      setRelLinkSpouses(true);
    }
  };

  const handleSubmitQuickRelative = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickRel || !relName.trim() || !onAddRelative) return;
    onAddRelative({
      anchorSimId: sim.simId,
      relation: quickRel,
      name: relName.trim(),
      edgeType: relEdgeType,
      age: relAge,
      occult: relOccult || null,
      parentSimIds:
        quickRel === "child"
          ? relCoParentId
            ? [sim.simId, relCoParentId]
            : [sim.simId]
          : undefined,
      linkParentsAsSpouses: quickRel === "parent" ? relLinkSpouses : undefined,
    });
    setQuickRel(null);
    setRelName("");
  };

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
    <aside className="animate-drawer-in flex h-full w-[min(94vw,24rem)] shrink-0 flex-col border-l border-brass-400/18 bg-velvet-900/98 shadow-2xl shadow-black/40 lg:w-96 lg:bg-velvet-900/95">
      {/* Header */}
      <div className="flex items-start justify-between border-b border-brass-400/14 p-4">
        <div className="flex min-w-0 flex-1 items-start gap-3 pr-2">
          <button
            type="button"
            title="Set or crop Sim portrait (or press Ctrl+V to paste a screenshot)"
            onClick={() => {
              setPastedBlob(null);
              setCropperOpen(true);
            }}
            className="group relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-brass-400/35 bg-velvet-850 text-sm font-bold text-parchment-200 shadow-inner transition hover:border-plumbob-400"
          >
            {portraitUrl ? (
              <img src={portraitUrl} alt={sim.name} className="h-full w-full object-cover" />
            ) : (
              <span className="font-display text-base">{initials}</span>
            )}
            <span className="absolute inset-0 flex items-center justify-center bg-velvet-950/65 opacity-0 transition group-hover:opacity-100">
              <Camera className="h-4 w-4 text-plumbob-300" />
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
              className="font-display -ml-1 w-full rounded-md border border-transparent bg-transparent px-1 text-lg font-semibold tracking-tight text-parchment-50 transition hover:border-brass-400/30 focus:border-plumbob-400 focus:bg-velvet-950 focus:outline-none"
            />
            <p className="mt-0.5 text-xs text-parchment-300">
              {formatAgeLabel(sim.age)} · {formatGenderLabel(sim.gender)}
              {sim.occult ? ` · ${sim.occult}` : ""}
            </p>
            <p className="mt-0.5 text-[11px] text-parchment-400">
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
                ? "bg-brass-500/20 text-brass-300"
                : "text-parchment-400 hover:bg-velvet-800 hover:text-parchment-50"
            }`}
          >
            <Focus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-parchment-400 transition hover:bg-velvet-800 hover:text-parchment-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Quick-Add Relatives Bar */}
      {!readOnly && onAddRelative && (
        <div className="border-b border-brass-400/14 bg-velvet-950/55 px-4 py-2.5">
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => openQuickRelative("partner")}
              className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                quickRel === "partner"
                  ? "border-pink-400/60 bg-pink-500/15 text-pink-200"
                  : "border-velvet-700 bg-velvet-900 text-parchment-200 hover:border-pink-400/50 hover:text-pink-200"
              }`}
            >
              <Heart className="h-3 w-3" />+ Partner
            </button>
            <button
              type="button"
              onClick={() => openQuickRelative("child")}
              className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                quickRel === "child"
                  ? "border-plumbob-400/60 bg-plumbob-500/15 text-plumbob-200"
                  : "border-velvet-700 bg-velvet-900 text-parchment-200 hover:border-plumbob-400/50 hover:text-plumbob-200"
              }`}
            >
              <Baby className="h-3 w-3" />+ Child
            </button>
            <button
              type="button"
              onClick={() => openQuickRelative("parent")}
              className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                quickRel === "parent"
                  ? "border-brass-400/60 bg-brass-500/15 text-brass-200"
                  : "border-velvet-700 bg-velvet-900 text-parchment-200 hover:border-brass-400/50 hover:text-brass-200"
              }`}
            >
              <Users className="h-3 w-3" />+ Parent
            </button>
          </div>

          {quickRel && (
            <form
              onSubmit={handleSubmitQuickRelative}
              className="mt-2.5 space-y-2 rounded-xl border border-plumbob-400/35 bg-velvet-950 p-2.5 text-xs"
            >
              <input
                type="text"
                autoFocus
                value={relName}
                onChange={(e) => setRelName(e.target.value)}
                placeholder={
                  quickRel === "partner"
                    ? "Partner's full name..."
                    : quickRel === "child"
                      ? `Child's name${sim.lastName ? ` (e.g. Alex ${sim.lastName})` : "..."}`
                      : `Parent's name${sim.lastName ? ` (e.g. Morgan ${sim.lastName})` : "..."}`
                }
                className="w-full rounded-lg border border-velvet-700 bg-velvet-900 px-2.5 py-1.5 text-xs text-parchment-100 placeholder-parchment-500 focus:border-plumbob-400 focus:outline-none"
              />

              <div className="grid grid-cols-2 gap-1.5">
                <select
                  value={relEdgeType}
                  onChange={(e) => setRelEdgeType(e.target.value as RelationshipEdgeType)}
                  aria-label="Relationship type"
                  className="rounded-lg border border-velvet-700 bg-velvet-900 px-2 py-1 text-[11px] text-parchment-200 focus:border-plumbob-400 focus:outline-none"
                >
                  {(quickRel === "partner" ? PARTNER_EDGE_TYPES : PARENT_EDGE_TYPES).map((t) => (
                    <option key={t} value={t}>
                      {EDGE_TYPE_META[t].label}
                    </option>
                  ))}
                </select>
                <select
                  value={relAge}
                  onChange={(e) => setRelAge(Number(e.target.value))}
                  aria-label="Life stage"
                  className="rounded-lg border border-velvet-700 bg-velvet-900 px-2 py-1 text-[11px] text-parchment-200 focus:border-plumbob-400 focus:outline-none"
                >
                  {AGE_STAGE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <select
                  value={relOccult}
                  onChange={(e) => setRelOccult(e.target.value)}
                  aria-label="Occult"
                  className="rounded-lg border border-velvet-700 bg-velvet-900 px-2 py-1 text-[11px] text-parchment-200 focus:border-plumbob-400 focus:outline-none"
                >
                  <option value="">Human</option>
                  {OCCULT_KEYS.map((occ) => (
                    <option key={occ} value={occ}>
                      {OCCULT_STYLE[occ]!.label}
                    </option>
                  ))}
                </select>

                {quickRel === "child" ? (
                  <select
                    value={relCoParentId}
                    onChange={(e) => setRelCoParentId(e.target.value)}
                    aria-label="Co-parent"
                    className="rounded-lg border border-velvet-700 bg-velvet-900 px-2 py-1 text-[11px] text-parchment-200 focus:border-plumbob-400 focus:outline-none"
                  >
                    <option value="">Solo parent</option>
                    {partnerSims.map((p) => (
                      <option key={p.simId} value={p.simId}>
                        With {p.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div />
                )}
              </div>

              {quickRel === "parent" && existingParentCount === 1 && (
                <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-parchment-300">
                  <input
                    type="checkbox"
                    checked={relLinkSpouses}
                    onChange={(e) => setRelLinkSpouses(e.target.checked)}
                    className="accent-plumbob-400"
                  />
                  Link both parents as spouses
                </label>
              )}

              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setQuickRel(null)}
                  className="rounded-lg px-2 py-1 text-[11px] text-parchment-400 hover:text-parchment-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!relName.trim()}
                  className="rounded-lg bg-plumbob-400 px-2.5 py-1 text-[11px] font-semibold text-velvet-950 transition hover:bg-plumbob-300 disabled:opacity-40"
                >
                  Add {quickRel === "partner" ? "Partner" : quickRel === "child" ? "Child" : "Parent"}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Scrollable Body */}
      <div className="flex-1 space-y-5 overflow-y-auto p-4 text-xs">
        {/* Core Sim Details (Life Stage, Gender, Occult, World, Household) */}
        <div className="space-y-2.5">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] font-medium text-parchment-400">Life Stage</label>
              <select
                value={sim.age ?? 16}
                disabled={readOnly}
                onChange={(e) => onUpdateSim(sim.simId, { age: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-velvet-700 bg-velvet-950/90 px-1.5 py-1.5 text-xs text-parchment-100 focus:border-plumbob-400 focus:outline-none disabled:opacity-70"
              >
                {AGE_STAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-parchment-400">Gender</label>
              <select
                value={sim.gender ?? 0}
                disabled={readOnly}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onUpdateSim(sim.simId, { gender: val === 0 ? null : val });
                }}
                className="mt-1 w-full rounded-lg border border-velvet-700 bg-velvet-950/90 px-1.5 py-1.5 text-xs text-parchment-100 focus:border-plumbob-400 focus:outline-none disabled:opacity-70"
              >
                <option value={GENDER_FEMALE}>Female</option>
                <option value={GENDER_MALE}>Male</option>
                <option value={0}>Other</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-parchment-400">Occult</label>
              <select
                value={sim.occult ?? ""}
                disabled={readOnly}
                onChange={(e) => onUpdateSim(sim.simId, { occult: e.target.value || null })}
                className="mt-1 w-full rounded-lg border border-velvet-700 bg-velvet-950/90 px-1.5 py-1.5 text-xs text-parchment-100 focus:border-plumbob-400 focus:outline-none disabled:opacity-70"
              >
                <option value="">Human</option>
                {OCCULT_KEYS.map((occ) => (
                  <option key={occ} value={occ}>
                    {OCCULT_STYLE[occ]!.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-parchment-400">World</label>
              <input
                type="text"
                list="plumbob-world-list"
                disabled={readOnly}
                value={sim.worldName ?? ""}
                onChange={(e) => onUpdateSim(sim.simId, { worldName: e.target.value || null })}
                placeholder="Willow Creek..."
                className="mt-1 w-full rounded-lg border border-velvet-700 bg-velvet-950/90 px-2 py-1.5 text-xs text-parchment-100 placeholder-parchment-500 focus:border-plumbob-400 focus:outline-none disabled:opacity-70"
              />
              <datalist id="plumbob-world-list">
                {WORLD_NAMES.map((w) => (
                  <option key={w} value={w} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-parchment-400">Household</label>
              <input
                type="text"
                disabled={readOnly}
                value={sim.householdName ?? ""}
                onChange={(e) => onUpdateSim(sim.simId, { householdName: e.target.value || null })}
                placeholder="Household name..."
                className="mt-1 w-full rounded-lg border border-velvet-700 bg-velvet-950/90 px-2 py-1.5 text-xs text-parchment-100 placeholder-parchment-500 focus:border-plumbob-400 focus:outline-none disabled:opacity-70"
              />
            </div>
          </div>
        </div>

        {/* Archival Status & Branch Source */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-medium text-parchment-400">Status</label>
            <select
              value={sim.status}
              disabled={readOnly}
              onChange={(e) => onUpdateSim(sim.simId, { status: e.target.value as SimStatus })}
              className="mt-1 w-full rounded-lg border border-velvet-700 bg-velvet-950/90 px-2 py-1.5 text-xs text-parchment-100 focus:border-plumbob-400 focus:outline-none disabled:opacity-70"
            >
              {ALL_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {SIM_STATUS_META[st].label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-parchment-400">Branch Source</label>
            <select
              value={sim.branchSource}
              disabled={readOnly}
              onChange={(e) =>
                onUpdateSim(sim.simId, { branchSource: e.target.value as BranchSource })
              }
              className="mt-1 w-full rounded-lg border border-velvet-700 bg-velvet-950/90 px-2 py-1.5 text-xs text-parchment-100 focus:border-plumbob-400 focus:outline-none disabled:opacity-70"
            >
              {ALL_BRANCH_SOURCES.map((bs) => (
                <option key={bs} value={bs}>
                  {BRANCH_SOURCE_META[bs].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Editable Aspiration & Career */}
        <div className="space-y-2 rounded-xl border border-brass-400/16 bg-velvet-950/70 p-3">
          <div>
            <label className="block text-[10px] font-semibold tracking-wider text-parchment-400 uppercase">
              Aspiration
            </label>
            <input
              type="text"
              list="plumbob-aspiration-list"
              disabled={readOnly}
              value={sim.aspiration?.name ?? ""}
              onChange={(e) => {
                const name = e.target.value;
                onUpdateSim(sim.simId, {
                  aspiration: name.trim()
                    ? {
                        aspirationId: sim.aspiration?.aspirationId ?? "manual",
                        aspirationIdRaw: sim.aspiration?.aspirationIdRaw ?? "manual",
                        name,
                      }
                    : null,
                });
              }}
              placeholder="Search or type aspiration..."
              className="mt-1 w-full rounded-lg border border-velvet-700 bg-velvet-900/90 px-2 py-1 text-xs text-parchment-100 placeholder-parchment-500 focus:border-plumbob-400 focus:outline-none disabled:opacity-70"
            />
            <datalist id="plumbob-aspiration-list">
              {ASPIRATION_NAMES.map((a) => (
                <option key={a} value={a} />
              ))}
            </datalist>
          </div>

          <div className="grid grid-cols-4 gap-2">
            <div className="col-span-3">
              <label className="block text-[10px] font-semibold tracking-wider text-parchment-400 uppercase">
                Career
              </label>
              <input
                type="text"
                list="plumbob-career-list"
                disabled={readOnly}
                value={sim.career?.careerName ?? ""}
                onChange={(e) => {
                  const careerName = e.target.value;
                  onUpdateSim(sim.simId, {
                    career: careerName.trim()
                      ? {
                          careerId: sim.career?.careerId ?? "manual",
                          careerName,
                          careerLevel: sim.career?.careerLevel ?? 1,
                          currentLevel: sim.career?.currentLevel ?? 1,
                          trackUid: sim.career?.trackUid ?? null,
                          attendedWork: sim.career?.attendedWork ?? false,
                          companyNameHash: sim.career?.companyNameHash ?? "0",
                          pendingPromotion: sim.career?.pendingPromotion ?? false,
                          joinTime: sim.career?.joinTime ?? "0",
                        }
                      : null,
                  });
                }}
                placeholder="Search or type career..."
                className="mt-1 w-full rounded-lg border border-velvet-700 bg-velvet-900/90 px-2 py-1 text-xs text-parchment-100 placeholder-parchment-500 focus:border-plumbob-400 focus:outline-none disabled:opacity-70"
              />
              <datalist id="plumbob-career-list">
                {CAREER_NAMES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-[10px] font-semibold tracking-wider text-parchment-400 uppercase">
                Lv.
              </label>
              <input
                type="number"
                min={1}
                max={10}
                disabled={readOnly || !sim.career}
                value={sim.career?.careerLevel ?? ""}
                onChange={(e) => {
                  if (!sim.career) return;
                  const lvl = Math.max(1, Math.min(10, Number(e.target.value) || 1));
                  onUpdateSim(sim.simId, {
                    career: { ...sim.career, careerLevel: lvl, currentLevel: lvl },
                  });
                }}
                placeholder="1"
                className="mt-1 w-full rounded-lg border border-velvet-700 bg-velvet-900/90 px-2 py-1 text-xs text-parchment-100 placeholder-parchment-500 focus:border-plumbob-400 focus:outline-none disabled:opacity-50"
              />
            </div>
          </div>
        </div>

        {/* Lineage Badges */}
        <div>
          <p className="text-[10px] font-semibold tracking-[0.14em] text-brass-300/85 uppercase">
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
                      : "border-velvet-700 bg-velvet-950/80 text-parchment-500 hover:border-brass-400/35 hover:text-parchment-200"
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
          <p className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] text-brass-300 uppercase">
            <RefreshCw className="h-3 w-3" />
            Life &amp; Death Rebirth Link
          </p>
          {sim.rebirthPrevSimId && workspace.save.sims[sim.rebirthPrevSimId] && (
            <p className="mt-1 text-[11px] text-parchment-400">
              Previous life:{" "}
              <button
                type="button"
                onClick={() => onJumpToSim(sim.rebirthPrevSimId!)}
                className="font-medium text-brass-300 underline-offset-2 hover:underline"
              >
                {workspace.save.sims[sim.rebirthPrevSimId]!.name}
              </button>
            </p>
          )}
          <div className="mt-1.5">
            <label className="block text-[11px] text-parchment-400">Reborn as:</label>
            <select
              value={sim.rebirthNextSimId ?? ""}
              onChange={(e) => onSetRebirthNext(sim.simId, e.target.value || null)}
              className="mt-1 w-full rounded-lg border border-velvet-700 bg-velvet-950/90 px-2 py-1.5 text-xs text-parchment-100 focus:border-plumbob-400 focus:outline-none"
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
            <p className="text-[10px] font-semibold tracking-[0.14em] text-brass-300/85 uppercase">
              Relationships ({simEdges.length})
            </p>
            <button
              type="button"
              onClick={() => setAddingEdge((v) => !v)}
              className="inline-flex items-center gap-1 rounded-md border border-brass-400/25 bg-velvet-850 px-2 py-0.5 text-[11px] text-parchment-200 transition hover:border-plumbob-400/60 hover:text-parchment-50"
            >
              <Plus className="h-3 w-3" />
              Add Edge
            </button>
          </div>

          {addingEdge && (
            <div className="mt-2 space-y-2 rounded-xl border border-plumbob-400/35 bg-velvet-950 p-2.5">
              <select
                value={edgeType}
                onChange={(e) => setEdgeType(e.target.value as RelationshipEdgeType)}
                className="w-full rounded-lg border border-velvet-700 bg-velvet-900 px-2 py-1.5 text-xs text-parchment-100"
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
                className="w-full rounded-lg border border-velvet-700 bg-velvet-900 px-2 py-1.5 text-xs text-parchment-100"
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
                  className="rounded-lg px-2.5 py-1 text-[11px] text-parchment-400 hover:text-parchment-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!edgeTargetId}
                  onClick={handleCreateEdge}
                  className="rounded-lg bg-plumbob-400 px-2.5 py-1 text-[11px] font-semibold text-velvet-950 transition hover:bg-plumbob-300 disabled:opacity-40"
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
                  className="rounded-lg border border-velvet-700/80 bg-velvet-950/70 p-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onJumpToSim(otherId)}
                      className="truncate font-medium text-parchment-100 hover:text-plumbob-300"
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
                            ? "text-brass-300 hover:bg-velvet-800"
                            : "text-parchment-500 hover:bg-velvet-800 hover:text-parchment-200"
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
                        className="rounded p-1 text-parchment-500 hover:bg-rose-950/60 hover:text-rose-300"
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
                      className="flex-1 rounded border border-velvet-700 bg-velvet-900 px-1.5 py-0.5 text-[11px] text-parchment-200"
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
                      className="rounded border border-velvet-700 bg-velvet-900 px-1.5 py-0.5 text-[11px] text-parchment-400"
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
          <p className="text-[10px] font-semibold tracking-[0.14em] text-brass-300/85 uppercase">
            Traits &amp; Modded Tags
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            {sim.traits.map((t) => (
              <span
                key={t.id}
                className="rounded-md border border-velvet-700 bg-velvet-950/90 px-2 py-0.5 text-[11px] text-parchment-200"
              >
                {t.name}
              </span>
            ))}
            {sim.customTraits.map((ct) => (
              <span
                key={ct}
                className="inline-flex items-center gap-1 rounded-md border border-violet-400/35 bg-violet-500/15 px-2 py-0.5 text-[11px] text-violet-200"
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
              list="plumbob-trait-list"
              disabled={readOnly}
              value={newTrait}
              onChange={(e) => setNewTrait(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") addCustomTrait();
              }}
              placeholder="Search Sims 4 or modded trait..."
              className="flex-1 rounded-lg border border-velvet-700 bg-velvet-950/90 px-2.5 py-1 text-xs text-parchment-100 placeholder-parchment-500 focus:border-plumbob-400 focus:outline-none disabled:opacity-60"
            />
            <datalist id="plumbob-trait-list">
              {TRAIT_SUGGESTIONS.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
            <button
              type="button"
              disabled={readOnly}
              onClick={addCustomTrait}
              className="rounded-lg border border-brass-400/25 bg-velvet-850 px-2.5 py-1 text-xs font-medium text-parchment-200 transition hover:border-plumbob-400/60 disabled:opacity-50"
            >
              Add
            </button>
          </div>
        </div>

        {/* Lore Notes */}
        <div>
          <label className="block text-[10px] font-semibold tracking-[0.14em] text-brass-300/85 uppercase">
            Lore &amp; Notes
          </label>
          <textarea
            rows={4}
            disabled={readOnly}
            value={workspace.notes[sim.simId] ?? ""}
            onChange={(e) => onUpdateNote(sim.simId, e.target.value)}
            placeholder="Write backstory, drama, or legacy rules notes..."
            className="mt-1.5 w-full rounded-xl border border-velvet-700 bg-velvet-950/90 p-2.5 text-xs text-parchment-100 placeholder-parchment-500 focus:border-plumbob-400 focus:outline-none disabled:opacity-70"
          />
        </div>

        {/* Delete Sim (2-step confirmation) */}
        {!readOnly && onDeleteSim && (
          <div className="border-t border-brass-400/14 pt-4">
            {confirmDelete ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2">
                <span className="text-[11px] font-medium text-rose-200">
                  Remove {sim.name}?
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-md px-2 py-1 text-[11px] text-parchment-300 hover:text-parchment-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSim(sim.simId)}
                    className="rounded-md bg-rose-500 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-rose-400"
                  >
                    Confirm
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-950/20 px-3 py-2 text-[11px] font-medium text-rose-300 transition hover:border-rose-500/50 hover:bg-rose-950/40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Sim from Tree
              </button>
            )}
          </div>
        )}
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

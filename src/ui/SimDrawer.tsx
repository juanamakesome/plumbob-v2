// Story-First Character Dossier & Relationship Editor drawer.
// Defaults to a calm, readable Simology folio (bio note, vital ledger, traits,
// family links, chronicle mentions) with an explicit Edit mode for all form inputs.

import {
  Baby,
  BookOpen,
  Camera,
  Check,
  Focus,
  Heart,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Unlock,
  User,
  Users,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SIMS4_TRAIT_POOL } from "@/companion/rng";
import aspirationsData from "@/data/aspirations.json";
import careersData from "@/data/careers.json";
import skillsData from "@/data/skills.json";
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

const SKILL_NAMES: string[] = Array.from(
  new Set(
    Object.entries(skillsData)
      .filter(([k, v]) => !k.startsWith("_") && typeof v === "object" && v !== null && "name" in v)
      .map(([, v]) => (v as { name: string }).name),
  ),
).sort();

type DrawerTab = "profile" | "family" | "skills";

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
  const [activeTab, setActiveTab] = useState<DrawerTab>("profile");
  const [isEditing, setIsEditing] = useState(false);
  const [addingSkillOpen, setAddingSkillOpen] = useState(false);
  const [newTrait, setNewTrait] = useState("");
  const [newSkillName, setNewSkillName] = useState("");
  const [newSkillLevel, setNewSkillLevel] = useState<number>(5);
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

  const editing = isEditing && !readOnly;

  // Local debounced drafts for high-frequency text fields so typing stays 60fps
  // without triggering full graph layout recomputation on every keystroke.
  const [nameDraft, setNameDraft] = useState(sim.name);
  const [noteDraft, setNoteDraft] = useState(workspace.notes[sim.simId] ?? "");
  const nameTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingNameRef = useRef<{ simId: string; value: string } | null>(null);
  const pendingNoteRef = useRef<{ simId: string; value: string } | null>(null);

  const commitName = useCallback(
    (simId: string, name: string) => {
      const parts = name.trim().split(/\s+/);
      const firstName = parts[0] ?? "";
      const lastName = parts.slice(1).join(" ");
      onUpdateSim(simId, { name, firstName, lastName });
    },
    [onUpdateSim],
  );

  const flushDrafts = useCallback(() => {
    if (nameTimerRef.current !== null) {
      clearTimeout(nameTimerRef.current);
      nameTimerRef.current = null;
    }
    if (pendingNameRef.current) {
      const { simId, value } = pendingNameRef.current;
      pendingNameRef.current = null;
      commitName(simId, value);
    }
    if (noteTimerRef.current !== null) {
      clearTimeout(noteTimerRef.current);
      noteTimerRef.current = null;
    }
    if (pendingNoteRef.current) {
      const { simId, value } = pendingNoteRef.current;
      pendingNoteRef.current = null;
      onUpdateNote(simId, value);
    }
  }, [commitName, onUpdateNote]);

  // Flush pending drafts on unmount
  useEffect(() => {
    return () => flushDrafts();
  }, [flushDrafts]);

  // Flush previous Sim's drafts and reset inline forms when switching selected Sim
  useEffect(() => {
    flushDrafts();
    setNameDraft(sim.name);
    setNoteDraft(workspace.notes[sim.simId] ?? "");
    setQuickRel(null);
    setRelName("");
    setConfirmDelete(false);
    setAddingEdge(false);
    setAddingSkillOpen(false);
  }, [sim.simId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep drafts in sync if updated externally (e.g. re-import) when not mid-edit
  useEffect(() => {
    if (!pendingNameRef.current) setNameDraft(sim.name);
  }, [sim.name]);

  useEffect(() => {
    if (!pendingNoteRef.current) setNoteDraft(workspace.notes[sim.simId] ?? "");
  }, [sim.simId, workspace.notes]);

  const portraitUrl = workspace.portraits?.[sim.simId] ?? null;
  const initials = `${sim.firstName.slice(0, 1)}${sim.lastName.slice(0, 1)}`.toUpperCase() || "?";
  const statusMeta = SIM_STATUS_META[sim.status];

  // Allow Ctrl+V image paste while a Sim is selected to open the Face Cropper immediately
  useEffect(() => {
    if (readOnly) return;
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
  }, [cropperOpen, readOnly]);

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

  const groupedEdges = useMemo(() => {
    const parents: RelationshipEdge[] = [];
    const partners: RelationshipEdge[] = [];
    const children: RelationshipEdge[] = [];
    const other: RelationshipEdge[] = [];
    for (const edge of simEdges) {
      if (isParentEdgeType(edge.type)) {
        if (edge.targetSimId === sim.simId) parents.push(edge);
        else children.push(edge);
      } else if (isPartnerEdgeType(edge.type)) {
        partners.push(edge);
      } else {
        other.push(edge);
      }
    }
    return [
      { key: "parents", label: "Parents", edges: parents },
      { key: "partners", label: "Partners", edges: partners },
      { key: "children", label: "Children", edges: children },
      { key: "other", label: "Other Connections", edges: other },
    ].filter((g) => g.edges.length > 0);
  }, [sim.simId, simEdges]);

  const sortedSkills = useMemo(
    () =>
      [...sim.skills].sort((a, b) =>
        b.level !== a.level ? b.level - a.level : b.points - a.points,
      ),
    [sim.skills],
  );

  const simEvents = useMemo(
    () => workspace.events.filter((ev) => ev.taggedSimIds.includes(sim.simId)),
    [sim.simId, workspace.events],
  );

  const household = sim.householdId ? workspace.save.households[sim.householdId] : undefined;
  const formattedFunds = useMemo(() => {
    if (!household?.funds) return null;
    const num = Number(household.funds);
    if (!Number.isFinite(num)) return null;
    return `§${num.toLocaleString()}`;
  }, [household?.funds]);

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

  const addOrUpdateSkill = () => {
    const trimmed = newSkillName.trim();
    if (!trimmed) return;
    const level = Math.max(1, Math.min(10, newSkillLevel));
    const existingIdx = sim.skills.findIndex(
      (s) => s.name.toLowerCase() === trimmed.toLowerCase(),
    );
    const nextSkills =
      existingIdx >= 0
        ? sim.skills.map((s, idx) => (idx === existingIdx ? { ...s, level } : s))
        : [
            ...sim.skills,
            {
              skillId: `manual:${trimmed.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
              name: trimmed,
              level,
              points: level * 500,
            },
          ];
    onUpdateSim(sim.simId, { skills: nextSkills });
    setNewSkillName("");
  };

  const handleCreateEdge = () => {
    if (!edgeTargetId) return;
    onAddEdge({ sourceSimId: sim.simId, targetSimId: edgeTargetId, type: edgeType });
    setAddingEdge(false);
    setEdgeTargetId("");
  };

  const toggleEditMode = () => {
    if (isEditing) flushDrafts();
    setIsEditing((v) => !v);
  };

  return (
    <aside className="animate-drawer-in flex h-full w-[min(94vw,24rem)] shrink-0 flex-col border-l border-brass-400/20 bg-velvet-900 shadow-2xl shadow-black/40 lg:w-96">
      {/* Dossier Header */}
      <div className="flex items-start justify-between border-b border-brass-400/18 p-4">
        <div className="flex min-w-0 flex-1 items-start gap-3.5 pr-2">
          <button
            type="button"
            disabled={readOnly}
            title={
              readOnly
                ? sim.name
                : "Set or crop Sim portrait (or press Ctrl+V to paste a screenshot)"
            }
            onClick={() => {
              if (readOnly) return;
              setPastedBlob(null);
              setCropperOpen(true);
            }}
            className={`portrait-mount group relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden text-sm font-bold text-parchment-200 transition ${
              readOnly ? "cursor-default" : "hover:border-plumbob-400"
            }`}
          >
            {portraitUrl ? (
              <img
                src={portraitUrl}
                alt={sim.name}
                className="h-full w-full rounded-[2px] object-cover"
              />
            ) : (
              <span className="font-display text-lg">{initials}</span>
            )}
            {!readOnly && (
              <span className="absolute inset-0 flex items-center justify-center bg-velvet-950/70 opacity-0 transition group-hover:opacity-100">
                <Camera className="h-4 w-4 text-plumbob-300" />
              </span>
            )}
          </button>

          <div className="min-w-0 flex-1">
            {editing ? (
              <input
                type="text"
                value={nameDraft}
                onChange={(e) => {
                  const value = e.target.value;
                  setNameDraft(value);
                  pendingNameRef.current = { simId: sim.simId, value };
                  if (nameTimerRef.current !== null) clearTimeout(nameTimerRef.current);
                  nameTimerRef.current = setTimeout(() => {
                    nameTimerRef.current = null;
                    const pending = pendingNameRef.current;
                    if (pending) {
                      pendingNameRef.current = null;
                      commitName(pending.simId, pending.value);
                    }
                  }, 200);
                }}
                onBlur={flushDrafts}
                aria-label="Sim name"
                className="folio-field font-display w-full px-2 py-0.5 text-base font-semibold tracking-tight text-parchment-50"
              />
            ) : (
              <h2 className="font-display truncate text-lg leading-snug font-semibold tracking-tight text-parchment-50">
                {sim.name}
              </h2>
            )}
            <p className="mt-0.5 text-xs text-parchment-300">
              {formatAgeLabel(sim.age)} · {formatGenderLabel(sim.gender)}
              {sim.occult ? ` · ${OCCULT_STYLE[sim.occult]?.label ?? sim.occult}` : ""}
            </p>
            <p className="mt-0.5 text-[11px] text-parchment-400">
              {sim.householdName ?? "No household"}
              {household?.classification === "active" && (
                <span className="ml-1 text-brass-300" title="Active Played Household">
                  ★
                </span>
              )}
              {formattedFunds && (
                <span className="ml-1.5 font-mono text-[10.5px] font-medium text-plumbob-300">
                  {formattedFunds}
                </span>
              )}
              {sim.worldName ? ` · ${sim.worldName}` : ""}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {!readOnly && (
            <button
              type="button"
              onClick={toggleEditMode}
              title={isEditing ? "Finish editing record" : "Edit Sim record"}
              className={`inline-flex items-center gap-1 rounded-[3px] border px-2 py-1 text-[11px] font-semibold transition ${
                isEditing
                  ? "border-plumbob-400/55 bg-plumbob-500/15 text-plumbob-200 hover:bg-plumbob-500/25"
                  : "border-brass-400/30 bg-velvet-850 text-parchment-200 hover:border-brass-300/60 hover:text-parchment-50"
              }`}
            >
              {isEditing ? <Check className="h-3 w-3" /> : <Pencil className="h-3 w-3" />}
              {isEditing ? "Done" : "Edit"}
            </button>
          )}
          <button
            type="button"
            onClick={() => onFocus(isFocused ? null : sim.simId)}
            title={isFocused ? "Clear focus" : "Focus this Sim's lineage"}
            className={`rounded-[3px] p-1.5 transition ${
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
            aria-label="Close Sim dossier"
            className="rounded-[3px] p-1.5 text-parchment-400 transition hover:bg-velvet-800 hover:text-parchment-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Slim Ruled Quick-Add Relatives Strip */}
      {!readOnly && onAddRelative && (
        <div className="border-b border-brass-400/18 bg-velvet-950/45">
          <div className="grid grid-cols-3 divide-x divide-brass-400/16">
            <button
              type="button"
              onClick={() => openQuickRelative("partner")}
              className={`inline-flex items-center justify-center gap-1 py-2 text-[11px] font-semibold transition ${
                quickRel === "partner"
                  ? "bg-pink-500/15 text-pink-200"
                  : "text-parchment-300 hover:bg-velvet-850 hover:text-pink-200"
              }`}
            >
              <Heart className="h-3 w-3" />+ Partner
            </button>
            <button
              type="button"
              onClick={() => openQuickRelative("child")}
              className={`inline-flex items-center justify-center gap-1 py-2 text-[11px] font-semibold transition ${
                quickRel === "child"
                  ? "bg-plumbob-500/15 text-plumbob-200"
                  : "text-parchment-300 hover:bg-velvet-850 hover:text-plumbob-200"
              }`}
            >
              <Baby className="h-3 w-3" />+ Child
            </button>
            <button
              type="button"
              onClick={() => openQuickRelative("parent")}
              className={`inline-flex items-center justify-center gap-1 py-2 text-[11px] font-semibold transition ${
                quickRel === "parent"
                  ? "bg-brass-500/15 text-brass-200"
                  : "text-parchment-300 hover:bg-velvet-850 hover:text-brass-200"
              }`}
            >
              <Users className="h-3 w-3" />+ Parent
            </button>
          </div>

          {quickRel && (
            <form
              onSubmit={handleSubmitQuickRelative}
              className="space-y-2 border-t border-brass-400/18 bg-velvet-950 p-3 text-xs"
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
                className="folio-field w-full px-2.5 py-1.5 text-xs"
              />

              <div className="grid grid-cols-2 gap-1.5">
                <select
                  value={relEdgeType}
                  onChange={(e) => setRelEdgeType(e.target.value as RelationshipEdgeType)}
                  aria-label="Relationship type"
                  className="folio-field px-2 py-1 text-[11px]"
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
                  className="folio-field px-2 py-1 text-[11px]"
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
                  className="folio-field px-2 py-1 text-[11px]"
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
                    className="folio-field px-2 py-1 text-[11px]"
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
                  className="rounded-[3px] px-2 py-1 text-[11px] text-parchment-400 hover:text-parchment-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!relName.trim()}
                  className="rounded-[3px] bg-plumbob-400 px-2.5 py-1 text-[11px] font-semibold text-velvet-950 transition hover:bg-plumbob-300 disabled:opacity-40"
                >
                  Add {quickRel === "partner" ? "Partner" : quickRel === "child" ? "Child" : "Parent"}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Editorial Underline Tabs */}
      <div className="grid grid-cols-3 border-b border-brass-400/18 bg-velvet-950/35 text-[11px]">
        <button
          type="button"
          onClick={() => setActiveTab("profile")}
          className={`flex items-center justify-center gap-1.5 border-b-2 py-2.5 transition ${
            activeTab === "profile"
              ? "border-plumbob-400 font-semibold text-parchment-50"
              : "border-transparent font-medium text-parchment-400 hover:text-parchment-100"
          }`}
        >
          <User className="h-3 w-3" />
          Dossier
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("family")}
          className={`flex items-center justify-center gap-1.5 border-b-2 py-2.5 transition ${
            activeTab === "family"
              ? "border-plumbob-400 font-semibold text-parchment-50"
              : "border-transparent font-medium text-parchment-400 hover:text-parchment-100"
          }`}
        >
          <Users className="h-3 w-3" />
          Family ({simEdges.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("skills")}
          className={`flex items-center justify-center gap-1.5 border-b-2 py-2.5 transition ${
            activeTab === "skills"
              ? "border-plumbob-400 font-semibold text-parchment-50"
              : "border-transparent font-medium text-parchment-400 hover:text-parchment-100"
          }`}
        >
          <BookOpen className="h-3 w-3" />
          Skills ({sim.skills.length})
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-5 overflow-y-auto p-4 text-xs">
        {activeTab === "profile" && !editing && (
          <>
            {/* Biography & Lore Note */}
            {noteDraft.trim() ? (
              <div className="border-l-2 border-brass-400/50 pl-3 py-0.5">
                <p className="font-mono text-[9.5px] tracking-[0.16em] text-brass-300 uppercase">
                  Biography &amp; Lore
                </p>
                <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-parchment-200">
                  {noteDraft}
                </p>
              </div>
            ) : (
              !readOnly && (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="block w-full border-l-2 border-brass-400/25 py-1 pl-3 text-left text-xs text-parchment-400 italic transition hover:border-plumbob-400/60 hover:text-parchment-200"
                >
                  + Add biography, drama, or legacy notes…
                </button>
              )
            )}

            {/* Bloodline Honors */}
            {sim.lineageBadges.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {sim.lineageBadges.map((b) => {
                  const meta = LINEAGE_BADGE_META[b];
                  return (
                    <span
                      key={b}
                      className={`inline-flex items-center gap-1 rounded-[3px] border px-2 py-0.5 text-[11px] font-medium ${meta.className}`}
                    >
                      <span>{meta.emoji}</span>
                      {meta.label}
                    </span>
                  );
                })}
              </div>
            )}

            {/* Vital Statistics Ledger (Zero raw form inputs) */}
            <div>
              <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-brass-300 uppercase">
                Vital Record
              </p>
              <dl className="mt-2 divide-y divide-brass-400/14 border-y border-brass-400/20">
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-parchment-400">Status</dt>
                  <dd className="inline-flex items-center gap-1.5 font-medium text-parchment-100">
                    <span className={`h-2 w-2 rounded-full ${statusMeta.dotClass}`} />
                    {statusMeta.label}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-parchment-400">Life Stage</dt>
                  <dd className="font-medium text-parchment-100">{formatAgeLabel(sim.age)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-parchment-400">Occult</dt>
                  <dd className="font-medium text-parchment-100">
                    {sim.occult ? (OCCULT_STYLE[sim.occult]?.label ?? sim.occult) : "Human"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-parchment-400">World</dt>
                  <dd className="font-medium text-parchment-100">{sim.worldName ?? "—"}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-parchment-400">Household</dt>
                  <dd className="truncate font-medium text-parchment-100">
                    {sim.householdName ?? "—"}
                    {formattedFunds ? ` (${formattedFunds})` : ""}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-parchment-400">Aspiration</dt>
                  <dd className="truncate font-medium text-parchment-100">
                    {sim.aspiration?.name ?? "—"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-parchment-400">Career</dt>
                  <dd className="truncate font-medium text-parchment-100">
                    {sim.career?.careerName
                      ? `${sim.career.careerName}${
                          sim.career.currentLevel || sim.career.careerLevel
                            ? ` · Lv ${sim.career.currentLevel || sim.career.careerLevel}`
                            : ""
                        }`
                      : "—"}
                  </dd>
                </div>
                {sim.careersExtra && sim.careersExtra.length > 0 && (
                  <div className="flex items-start justify-between gap-3 py-2">
                    <dt className="shrink-0 text-parchment-400">Additional</dt>
                    <dd className="text-right text-[11px] text-parchment-200">
                      {sim.careersExtra
                        .map(
                          (c) =>
                            `${c.careerName ?? "Career"} Lv ${c.currentLevel || c.careerLevel}`,
                        )
                        .join(", ")}
                    </dd>
                  </div>
                )}
                <div className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-parchment-400">Branch</dt>
                  <dd className="font-medium text-parchment-200">
                    {BRANCH_SOURCE_META[sim.branchSource].label}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Traits */}
            <div>
              <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-brass-300 uppercase">
                Traits
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {sim.traits.length === 0 && sim.customTraits.length === 0 && (
                  <span className="text-[11px] text-parchment-500 italic">
                    No traits recorded yet.
                  </span>
                )}
                {sim.traits.map((t) => (
                  <span
                    key={t.id}
                    className="rounded-[3px] border border-brass-400/22 bg-velvet-950/60 px-2 py-0.5 text-[11px] text-parchment-200"
                  >
                    {t.name}
                  </span>
                ))}
                {sim.customTraits.map((ct) => (
                  <span
                    key={ct}
                    className="rounded-[3px] border border-violet-400/35 bg-violet-500/12 px-2 py-0.5 text-[11px] text-violet-200"
                  >
                    {ct}
                  </span>
                ))}
              </div>
            </div>

            {/* Chronicle Mentions Spine */}
            {simEvents.length > 0 && (
              <div className="border-t border-brass-400/16 pt-4">
                <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-brass-300 uppercase">
                  Chronicle Mentions ({simEvents.length})
                </p>
                <div className="relative mt-2.5 ml-1.5 space-y-3 border-l border-brass-400/28 pl-3.5">
                  {simEvents.slice(0, 6).map((ev) => (
                    <div key={ev.id} className="relative">
                      <span className="absolute top-1.5 -left-[18px] h-1.5 w-1.5 rotate-45 bg-brass-400" />
                      <p className="font-display text-xs font-semibold text-parchment-100">
                        {ev.title}
                      </p>
                      {ev.description && (
                        <p className="mt-0.5 text-[11px] leading-relaxed text-parchment-400">
                          {ev.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === "profile" && editing && (
          <>
            {/* Biography & Lore Notes Editor */}
            <div>
              <label className="block font-mono text-[10px] font-semibold tracking-[0.16em] text-brass-300 uppercase">
                Biography &amp; Lore Notes
              </label>
              <textarea
                rows={4}
                value={noteDraft}
                onChange={(e) => {
                  const value = e.target.value;
                  setNoteDraft(value);
                  pendingNoteRef.current = { simId: sim.simId, value };
                  if (noteTimerRef.current !== null) clearTimeout(noteTimerRef.current);
                  noteTimerRef.current = setTimeout(() => {
                    noteTimerRef.current = null;
                    const pending = pendingNoteRef.current;
                    if (pending) {
                      pendingNoteRef.current = null;
                      onUpdateNote(pending.simId, pending.value);
                    }
                  }, 200);
                }}
                onBlur={flushDrafts}
                placeholder="Write backstory, drama, or legacy rules notes..."
                className="folio-field mt-1.5 w-full p-2.5 text-xs"
              />
            </div>

            {/* Core Sim Details */}
            <div className="space-y-2.5 border-t border-brass-400/16 pt-4">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-mono text-[10px] text-parchment-400 uppercase">
                    Life Stage
                  </label>
                  <select
                    value={sim.age ?? 16}
                    onChange={(e) => onUpdateSim(sim.simId, { age: Number(e.target.value) })}
                    className="folio-field mt-1 w-full px-1.5 py-1.5 text-xs"
                  >
                    {AGE_STAGE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-parchment-400 uppercase">
                    Gender
                  </label>
                  <select
                    value={sim.gender ?? 0}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      onUpdateSim(sim.simId, { gender: val === 0 ? null : val });
                    }}
                    className="folio-field mt-1 w-full px-1.5 py-1.5 text-xs"
                  >
                    <option value={GENDER_FEMALE}>Female</option>
                    <option value={GENDER_MALE}>Male</option>
                    <option value={0}>Other</option>
                  </select>
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-parchment-400 uppercase">
                    Occult
                  </label>
                  <select
                    value={sim.occult ?? ""}
                    onChange={(e) => onUpdateSim(sim.simId, { occult: e.target.value || null })}
                    className="folio-field mt-1 w-full px-1.5 py-1.5 text-xs"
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
                  <label className="block font-mono text-[10px] text-parchment-400 uppercase">
                    World
                  </label>
                  <input
                    type="text"
                    list="plumbob-world-list"
                    value={sim.worldName ?? ""}
                    onChange={(e) => onUpdateSim(sim.simId, { worldName: e.target.value || null })}
                    placeholder="Willow Creek..."
                    className="folio-field mt-1 w-full px-2 py-1.5 text-xs"
                  />
                  <datalist id="plumbob-world-list">
                    {WORLD_NAMES.map((w) => (
                      <option key={w} value={w} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-parchment-400 uppercase">
                    Household
                  </label>
                  <input
                    type="text"
                    value={sim.householdName ?? ""}
                    onChange={(e) =>
                      onUpdateSim(sim.simId, { householdName: e.target.value || null })
                    }
                    placeholder="Household name..."
                    className="folio-field mt-1 w-full px-2 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-mono text-[10px] text-parchment-400 uppercase">
                    Status
                  </label>
                  <select
                    value={sim.status}
                    onChange={(e) => onUpdateSim(sim.simId, { status: e.target.value as SimStatus })}
                    className="folio-field mt-1 w-full px-2 py-1.5 text-xs"
                  >
                    {ALL_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {SIM_STATUS_META[st].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-parchment-400 uppercase">
                    Branch Source
                  </label>
                  <select
                    value={sim.branchSource}
                    onChange={(e) =>
                      onUpdateSim(sim.simId, { branchSource: e.target.value as BranchSource })
                    }
                    className="folio-field mt-1 w-full px-2 py-1.5 text-xs"
                  >
                    {ALL_BRANCH_SOURCES.map((bs) => (
                      <option key={bs} value={bs}>
                        {BRANCH_SOURCE_META[bs].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Aspiration & Career */}
            <div className="space-y-2.5 border-t border-brass-400/16 pt-4">
              <div>
                <label className="block font-mono text-[10px] text-parchment-400 uppercase">
                  Aspiration
                </label>
                <input
                  type="text"
                  list="plumbob-aspiration-list"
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
                  className="folio-field mt-1 w-full px-2 py-1.5 text-xs"
                />
                <datalist id="plumbob-aspiration-list">
                  {ASPIRATION_NAMES.map((a) => (
                    <option key={a} value={a} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div className="col-span-3">
                  <label className="block font-mono text-[10px] text-parchment-400 uppercase">
                    Career
                  </label>
                  <input
                    type="text"
                    list="plumbob-career-list"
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
                    className="folio-field mt-1 w-full px-2 py-1.5 text-xs"
                  />
                  <datalist id="plumbob-career-list">
                    {CAREER_NAMES.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-parchment-400 uppercase">
                    Lv.
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    disabled={!sim.career}
                    value={sim.career?.careerLevel ?? ""}
                    onChange={(e) => {
                      if (!sim.career) return;
                      const lvl = Math.max(1, Math.min(10, Number(e.target.value) || 1));
                      onUpdateSim(sim.simId, {
                        career: { ...sim.career, careerLevel: lvl, currentLevel: lvl },
                      });
                    }}
                    placeholder="1"
                    className="folio-field mt-1 w-full px-2 py-1.5 text-xs disabled:opacity-50"
                  />
                </div>
              </div>
            </div>

            {/* Traits & Custom Modded Traits */}
            <div className="border-t border-brass-400/16 pt-4">
              <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-brass-300 uppercase">
                Traits &amp; Modded Tags
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {sim.traits.map((t) => (
                  <span
                    key={t.id}
                    className="rounded-[3px] border border-brass-400/22 bg-velvet-950/70 px-2 py-0.5 text-[11px] text-parchment-200"
                  >
                    {t.name}
                  </span>
                ))}
                {sim.customTraits.map((ct) => (
                  <span
                    key={ct}
                    className="inline-flex items-center gap-1 rounded-[3px] border border-violet-400/35 bg-violet-500/15 px-2 py-0.5 text-[11px] text-violet-200"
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
                  value={newTrait}
                  onChange={(e) => setNewTrait(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") addCustomTrait();
                  }}
                  placeholder="Search Sims 4 or modded trait..."
                  className="folio-field flex-1 px-2.5 py-1 text-xs"
                />
                <datalist id="plumbob-trait-list">
                  {TRAIT_SUGGESTIONS.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
                <button
                  type="button"
                  onClick={addCustomTrait}
                  className="rounded-[3px] border border-brass-400/30 bg-velvet-850 px-2.5 py-1 text-xs font-medium text-parchment-200 transition hover:border-plumbob-400/60"
                >
                  Add
                </button>
              </div>
            </div>

            {/* Lineage & Bloodline Badges Picker */}
            <div className="border-t border-brass-400/16 pt-4">
              <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-brass-300 uppercase">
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
                      className={`inline-flex items-center gap-1 rounded-[3px] border px-2 py-1 text-[11px] font-medium transition ${
                        active
                          ? meta.className
                          : "border-brass-400/20 bg-velvet-950/70 text-parchment-500 hover:border-brass-400/45 hover:text-parchment-200"
                      }`}
                    >
                      <span>{meta.emoji}</span>
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Delete Sim (2-step confirmation) */}
            {onDeleteSim && (
              <div className="border-t border-brass-400/16 pt-4">
                {confirmDelete ? (
                  <div className="flex items-center justify-between gap-2 rounded-[3px] border border-rose-500/45 bg-rose-950/40 px-3 py-2">
                    <span className="text-[11px] font-medium text-rose-200">
                      Remove {sim.name}?
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="rounded-[2px] px-2 py-1 text-[11px] text-parchment-300 hover:text-parchment-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSim(sim.simId)}
                        className="rounded-[2px] bg-rose-500 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-rose-400"
                      >
                        Confirm
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-[3px] border border-rose-500/30 bg-rose-950/20 px-3 py-2 text-[11px] font-medium text-rose-300 transition hover:border-rose-500/55 hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Sim from Tree
                  </button>
                )}
              </div>
            )}
          </>
        )}

        {activeTab === "family" && (
          <>
            <div>
              <div className="flex items-center justify-between">
                <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-brass-300 uppercase">
                  Family &amp; Relationships ({simEdges.length})
                </p>
                {editing && (
                  <button
                    type="button"
                    onClick={() => setAddingEdge((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-[3px] border border-brass-400/30 bg-velvet-850 px-2 py-0.5 text-[11px] text-parchment-200 transition hover:border-plumbob-400/60 hover:text-parchment-50"
                  >
                    <Plus className="h-3 w-3" />
                    Add Edge
                  </button>
                )}
              </div>

              {addingEdge && editing && (
                <div className="mt-2.5 space-y-2 rounded-[3px] border border-plumbob-400/40 bg-velvet-950 p-2.5">
                  <select
                    value={edgeType}
                    onChange={(e) => setEdgeType(e.target.value as RelationshipEdgeType)}
                    className="folio-field w-full px-2 py-1.5 text-xs"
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
                    className="folio-field w-full px-2 py-1.5 text-xs"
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
                      className="rounded-[3px] px-2.5 py-1 text-[11px] text-parchment-400 hover:text-parchment-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={!edgeTargetId}
                      onClick={handleCreateEdge}
                      className="rounded-[3px] bg-plumbob-400 px-2.5 py-1 text-[11px] font-semibold text-velvet-950 transition hover:bg-plumbob-300 disabled:opacity-40"
                    >
                      Save Locked Edge
                    </button>
                  </div>
                </div>
              )}

              {groupedEdges.length === 0 ? (
                <p className="mt-3 rounded-[3px] border border-dashed border-brass-400/24 bg-velvet-950/40 p-4 text-center text-[11px] text-parchment-400">
                  No family connections yet. Use <strong>+ Partner</strong>, <strong>+ Child</strong>
                  , or <strong>+ Parent</strong> above to build this branch.
                </p>
              ) : (
                <div className="mt-3 space-y-4">
                  {groupedEdges.map((group) => (
                    <div key={group.key}>
                      <p className="mb-1.5 font-mono text-[10px] font-semibold tracking-wider text-parchment-400 uppercase">
                        {group.label} ({group.edges.length})
                      </p>

                      {!editing ? (
                        <div className="divide-y divide-brass-400/14 border-y border-brass-400/18">
                          {group.edges.map((edge) => {
                            const isSource = edge.sourceSimId === sim.simId;
                            const otherId = isSource ? edge.targetSimId : edge.sourceSimId;
                            const otherSim = workspace.save.sims[otherId];
                            if (!otherSim) return null;
                            return (
                              <div
                                key={edge.id}
                                className="flex items-center justify-between gap-2 py-2"
                              >
                                <button
                                  type="button"
                                  onClick={() => onJumpToSim(otherId)}
                                  className="font-display truncate text-xs font-semibold text-parchment-100 transition hover:text-plumbob-300"
                                >
                                  {otherSim.name}
                                </button>
                                <div className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] text-parchment-400">
                                  <span>{EDGE_TYPE_META[edge.type].label}</span>
                                  {edge.visibility !== "public" && (
                                    <span className="text-brass-300">
                                      · {EDGE_VISIBILITY_LABELS[edge.visibility]}
                                    </span>
                                  )}
                                  {edge.isLocked && (
                                    <Lock
                                      aria-label="Locked"
                                      className="h-3 w-3 text-brass-300"
                                    />
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {group.edges.map((edge) => {
                            const isSource = edge.sourceSimId === sim.simId;
                            const otherId = isSource ? edge.targetSimId : edge.sourceSimId;
                            const otherSim = workspace.save.sims[otherId];
                            if (!otherSim) return null;
                            return (
                              <div
                                key={edge.id}
                                className="rounded-[3px] border border-brass-400/20 bg-velvet-950/70 p-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => onJumpToSim(otherId)}
                                    className="font-display truncate font-semibold text-parchment-100 hover:text-plumbob-300"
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
                                      onClick={() =>
                                        onUpdateEdge(edge.id, { isLocked: !edge.isLocked })
                                      }
                                      className={`rounded-[2px] p-1 ${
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
                                      className="rounded-[2px] p-1 text-parchment-500 hover:bg-rose-950/60 hover:text-rose-300"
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
                                    className="folio-field flex-1 px-1.5 py-0.5 text-[11px]"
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
                                    className="folio-field px-1.5 py-0.5 text-[11px] text-parchment-300"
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
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Life & Death Rebirth Link */}
            <div className="border-t border-brass-400/16 pt-4">
              <p className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.16em] text-brass-300 uppercase">
                <RefreshCw className="h-3 w-3" />
                Life &amp; Death Rebirth
              </p>

              {!editing ? (
                <dl className="mt-2 divide-y divide-brass-400/14 border-y border-brass-400/18">
                  <div className="flex items-center justify-between gap-2 py-2">
                    <dt className="text-parchment-400">Previous life</dt>
                    <dd>
                      {sim.rebirthPrevSimId && workspace.save.sims[sim.rebirthPrevSimId] ? (
                        <button
                          type="button"
                          onClick={() => onJumpToSim(sim.rebirthPrevSimId!)}
                          className="font-medium text-brass-300 underline-offset-2 hover:underline"
                        >
                          {workspace.save.sims[sim.rebirthPrevSimId]!.name}
                        </button>
                      ) : (
                        <span className="text-parchment-500">—</span>
                      )}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 py-2">
                    <dt className="text-parchment-400">Reborn as</dt>
                    <dd>
                      {sim.rebirthNextSimId && workspace.save.sims[sim.rebirthNextSimId] ? (
                        <button
                          type="button"
                          onClick={() => onJumpToSim(sim.rebirthNextSimId!)}
                          className="font-medium text-brass-300 underline-offset-2 hover:underline"
                        >
                          {workspace.save.sims[sim.rebirthNextSimId]!.name}
                        </button>
                      ) : (
                        <span className="text-parchment-500">—</span>
                      )}
                    </dd>
                  </div>
                </dl>
              ) : (
                <>
                  {sim.rebirthPrevSimId && workspace.save.sims[sim.rebirthPrevSimId] && (
                    <p className="mt-1.5 text-[11px] text-parchment-400">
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
                    <label className="block font-mono text-[10px] text-parchment-400 uppercase">
                      Reborn as
                    </label>
                    <select
                      value={sim.rebirthNextSimId ?? ""}
                      onChange={(e) => onSetRebirthNext(sim.simId, e.target.value || null)}
                      className="folio-field mt-1 w-full px-2 py-1.5 text-xs"
                    >
                      <option value="">None</option>
                      {otherSims.map((o) => (
                        <option key={o.simId} value={o.simId}>
                          {o.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}
            </div>
          </>
        )}

        {activeTab === "skills" && (
          <>
            <div>
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.16em] text-brass-300 uppercase">
                  <Sparkles className="h-3 w-3" />
                  Skills ({sortedSkills.length})
                </p>
                {!readOnly && !editing && (
                  <button
                    type="button"
                    onClick={() => setAddingSkillOpen((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-[3px] border border-brass-400/28 bg-velvet-850 px-2 py-0.5 text-[10px] font-semibold text-parchment-200 transition hover:border-plumbob-400/60"
                  >
                    <Plus className="h-3 w-3" />
                    Log Skill
                  </button>
                )}
              </div>

              {sortedSkills.length === 0 ? (
                <p className="mt-2.5 rounded-[3px] border border-dashed border-brass-400/22 bg-velvet-950/40 p-3 text-center text-[11px] text-parchment-400">
                  No skills recorded for this Sim yet.
                </p>
              ) : (
                <div className="mt-2.5 divide-y divide-brass-400/14 border-y border-brass-400/18">
                  {sortedSkills.map((sk) => {
                    const isMax = sk.level >= 10;
                    return (
                      <div key={sk.skillId} className="group py-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-medium text-parchment-100">{sk.name}</span>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <span
                              className={`font-mono text-[11px] font-semibold ${
                                isMax ? "text-brass-300" : "text-plumbob-300"
                              }`}
                            >
                              Lv {sk.level}
                              {isMax ? " · MAX" : ""}
                            </span>
                            {(editing || addingSkillOpen) && !readOnly && (
                              <button
                                type="button"
                                title="Remove skill"
                                onClick={() =>
                                  onUpdateSim(sim.simId, {
                                    skills: sim.skills.filter((s) => s.skillId !== sk.skillId),
                                  })
                                }
                                className="rounded-[2px] p-0.5 text-parchment-500 transition hover:text-rose-300"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="mt-1.5 h-1 overflow-hidden bg-velvet-800">
                          <div
                            className={`h-full transition-all ${
                              isMax ? "bg-brass-300" : "bg-plumbob-400"
                            }`}
                            style={{ width: `${Math.min(100, Math.max(10, sk.level * 10))}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {!readOnly && (editing || addingSkillOpen) && (
                <div className="mt-3 flex gap-1.5">
                  <input
                    type="text"
                    list="plumbob-skill-list"
                    value={newSkillName}
                    onChange={(e) => setNewSkillName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") addOrUpdateSkill();
                    }}
                    placeholder="Add or update skill..."
                    className="folio-field min-w-0 flex-1 px-2.5 py-1 text-xs"
                  />
                  <datalist id="plumbob-skill-list">
                    {SKILL_NAMES.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                  <select
                    aria-label="Skill level"
                    value={newSkillLevel}
                    onChange={(e) => setNewSkillLevel(Number(e.target.value))}
                    className="folio-field w-16 px-1.5 py-1 text-xs"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((lv) => (
                      <option key={lv} value={lv}>
                        Lv {lv}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={addOrUpdateSkill}
                    disabled={!newSkillName.trim()}
                    className="rounded-[3px] border border-brass-400/30 bg-velvet-850 px-2.5 py-1 text-xs font-medium text-parchment-200 transition hover:border-plumbob-400/60 disabled:opacity-40"
                  >
                    Save
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {cropperOpen && !readOnly && (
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

// Domain display helpers and canonical workspace container types.

import type { ChallengeProgress } from "@/companion/challenges";
import { createDefaultChallengeProgress } from "@/companion/challenges";
import type {
  BranchSource,
  EdgeVisibility,
  ExtractedSave,
  ExtractedSim,
  LineageBadge,
  RelationshipEdge,
  RelationshipEdgeType,
  SaveProfile,
  SimStatus,
  TimelineEvent,
} from "./types";
import { GENDER_FEMALE, GENDER_MALE } from "@/parser/constants";

export interface LineageWorkspace {
  version: 2;
  profile: SaveProfile;
  save: ExtractedSave;
  edges: RelationshipEdge[];
  events: TimelineEvent[];
  collapsedSimIds: string[];
  notes: Record<string, string>;
  /** Compact 256x256 WebP data URLs keyed by simId */
  portraits?: Record<string, string>;
  /** Legacy challenge checklist progress */
  challengeProgress?: ChallengeProgress;
}

export function formatAgeLabel(age: number | null): string {
  if (age === null) return "Unknown";
  switch (age) {
    case 1:
      return "Baby";
    case 2:
      return "Toddler";
    case 4:
      return "Child";
    case 8:
      return "Teen";
    case 16:
      return "Young Adult";
    case 32:
      return "Adult";
    case 64:
      return "Elder";
    case 128:
      return "Infant";
    default:
      return `Stage ${age}`;
  }
}

export function formatGenderLabel(gender: number | null): string {
  if (gender === GENDER_MALE) return "Male";
  if (gender === GENDER_FEMALE) return "Female";
  return "Other";
}

export const SIM_STATUS_META: Record<
  SimStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  active: {
    label: "Active",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    dotClass: "bg-emerald-400",
  },
  ghost_playable: {
    label: "Playable Ghost",
    badgeClass: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
    dotClass: "bg-cyan-400",
  },
  deceased_archived: {
    label: "Deceased",
    badgeClass: "bg-parchment-500/20 text-parchment-300 border-parchment-400/35",
    dotClass: "bg-parchment-400",
  },
  purged_from_save: {
    label: "Purged (Archived)",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    dotClass: "bg-amber-400",
  },
  offscreen_ancestor: {
    label: "Offscreen Ancestor",
    badgeClass: "bg-purple-500/15 text-purple-300 border-purple-500/30",
    dotClass: "bg-purple-400",
  },
};

export const BRANCH_SOURCE_META: Record<BranchSource, { label: string; short: string }> = {
  played_household: { label: "Played Household", short: "Played" },
  rotational: { label: "Rotational", short: "Rotational" },
  mccc_autonomous: { label: "MCCC / Autonomous", short: "MCCC" },
};

export const LINEAGE_BADGE_META: Record<
  LineageBadge,
  { label: string; emoji: string; className: string }
> = {
  legacy_heir: {
    label: "Legacy Heir",
    emoji: "👑",
    className: "bg-amber-500/20 text-amber-200 border-amber-400/40",
  },
  sulani_mana: {
    label: "Sulani Mana",
    emoji: "🌺",
    className: "bg-teal-500/20 text-teal-200 border-teal-400/40",
  },
  grim_descendant: {
    label: "Grim Descendant",
    emoji: "💀",
    className: "bg-zinc-600/30 text-zinc-200 border-zinc-400/40",
  },
  spellcaster_bloodline: {
    label: "Spellcaster Bloodline",
    emoji: "✨",
    className: "bg-violet-500/20 text-violet-200 border-violet-400/40",
  },
  father_winter: {
    label: "Father Winter's Baby",
    emoji: "❄️",
    className: "bg-sky-500/20 text-sky-200 border-sky-400/40",
  },
  occult_custom: {
    label: "Custom Bloodline",
    emoji: "🔮",
    className: "bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/40",
  },
};

export const OCCULT_STYLE: Record<string, { label: string; ring: string; badge: string }> = {
  vampire: {
    label: "Vampire",
    ring: "border-rose-500/60",
    badge: "bg-rose-500/20 text-rose-200",
  },
  spellcaster: {
    label: "Spellcaster",
    ring: "border-violet-500/60",
    badge: "bg-violet-500/20 text-violet-200",
  },
  mermaid: {
    label: "Mermaid",
    ring: "border-cyan-500/60",
    badge: "bg-cyan-500/20 text-cyan-200",
  },
  werewolf: {
    label: "Werewolf",
    ring: "border-orange-500/60",
    badge: "bg-orange-500/20 text-orange-200",
  },
  alien: {
    label: "Alien",
    ring: "border-lime-500/60",
    badge: "bg-lime-500/20 text-lime-200",
  },
  ghost: {
    label: "Ghost",
    ring: "border-sky-400/50",
    badge: "bg-sky-400/15 text-sky-200",
  },
  servo: {
    label: "Servo",
    ring: "border-slate-400/60",
    badge: "bg-slate-500/20 text-slate-200",
  },
  plantsim: {
    label: "PlantSim",
    ring: "border-green-500/60",
    badge: "bg-green-500/20 text-green-200",
  },
  fairy: {
    label: "Fairy",
    ring: "border-pink-400/60",
    badge: "bg-pink-500/20 text-pink-200",
  },
};

export const EDGE_TYPE_META: Record<
  RelationshipEdgeType,
  { label: string; category: "partner" | "parent" | "other"; stroke: string; dash?: string }
> = {
  spouse: { label: "Spouse", category: "partner", stroke: "#ec4899" },
  partner: { label: "Partner", category: "partner", stroke: "#f472b6", dash: "6 3" },
  ex_partner: { label: "Ex-Partner", category: "partner", stroke: "#9ca3af", dash: "4 4" },
  affair: { label: "Affair", category: "partner", stroke: "#f59e0b", dash: "3 3" },
  biological_parent: { label: "Biological Parent", category: "parent", stroke: "#34d399" },
  adoptive_parent: { label: "Adoptive Parent", category: "parent", stroke: "#38bdf8", dash: "6 3" },
  step_parent: { label: "Step-Parent", category: "parent", stroke: "#a78bfa", dash: "4 4" },
  surrogate: { label: "Surrogate", category: "parent", stroke: "#2dd4bf", dash: "2 4" },
  alien_abduction: { label: "Alien Abduction", category: "parent", stroke: "#a3e635", dash: "5 2 2 2" },
  sibling: { label: "Sibling", category: "other", stroke: "#64748b", dash: "2 3" },
  mentor: { label: "Occult Mentor", category: "other", stroke: "#c084fc", dash: "4 3" },
};

export const EDGE_VISIBILITY_LABELS: Record<EdgeVisibility, string> = {
  public: "Public",
  hidden_spoiler: "Hidden Spoiler",
  secret_in_lore: "Secret in Lore",
};

export function isParentEdgeType(type: RelationshipEdgeType): boolean {
  return EDGE_TYPE_META[type].category === "parent";
}

export function isPartnerEdgeType(type: RelationshipEdgeType): boolean {
  return EDGE_TYPE_META[type].category === "partner";
}

export const AGE_STAGE_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 1, label: "Baby" },
  { value: 128, label: "Infant" },
  { value: 2, label: "Toddler" },
  { value: 4, label: "Child" },
  { value: 8, label: "Teen" },
  { value: 16, label: "Young Adult" },
  { value: 32, label: "Adult" },
  { value: 64, label: "Elder" },
];

export interface CreateSimInput {
  name: string;
  age?: number | null;
  gender?: number | null;
  occult?: string | null;
  worldName?: string | null;
  householdId?: string | null;
  householdName?: string | null;
  status?: SimStatus;
  branchSource?: BranchSource;
  lineageBadges?: LineageBadge[];
}

export function createManualSim(input: CreateSimInput): ExtractedSim {
  const trimmed = input.name.trim() || "Unnamed Sim";
  const parts = trimmed.split(/\s+/);
  const firstName = parts[0] ?? trimmed;
  const lastName = parts.slice(1).join(" ");
  const simId = `manual:${Date.now().toString(36)}:${Math.random().toString(36).slice(2, 7)}`;

  return {
    simId,
    firstName,
    lastName,
    name: trimmed,
    age: input.age !== undefined ? input.age : 16,
    gender: input.gender !== undefined ? input.gender : GENDER_FEMALE,
    householdId: input.householdId ?? null,
    householdName: input.householdName ?? null,
    householdClassification: "active",
    worldId: null,
    worldName: input.worldName ?? null,
    genealogy: [],
    relationships: [],
    traits: [],
    skills: [],
    career: null,
    aspiration: null,
    death: null,
    occult: input.occult ?? null,
    species: null,
    status: input.status ?? "active",
    branchSource: input.branchSource ?? "played_household",
    lineageBadges: input.lineageBadges ?? [],
    rebirthPrevSimId: null,
    rebirthNextSimId: null,
    customTraits: [],
  };
}

export function createBlankWorkspaceData(name?: string): LineageWorkspace {
  const now = new Date().toISOString();
  const title = name?.trim() || "Untitled Dynasty";
  const id = `manual-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  return {
    version: 2,
    profile: {
      id,
      saveSlotId: "MANUAL",
      name: title,
      modLoadoutTags: [],
      challengeRulesetId: "legacy-10-gen",
      createdAt: now,
      updatedAt: now,
    },
    save: {
      saveFile: "Manual Tree",
      saveSlotId: "MANUAL",
      slotName: title,
      timestamp: now,
      simCount: 0,
      totalSimCount: 0,
      householdCount: 0,
      playedHouseholdCount: 0,
      neighborhoodCount: 0,
      zoneCount: 0,
      simsWithGenealogy: 0,
      totalRelations: 0,
      familyGroupCount: 0,
      filtered: false,
      sims: {},
      households: {},
      familyGroups: [],
      worlds: {},
    },
    edges: [],
    events: [],
    collapsedSimIds: [],
    notes: {},
    portraits: {},
    challengeProgress: createDefaultChallengeProgress("legacy-10-gen"),
  };
}

export function makePairingGroupId(parentIds: string[]): string {
  const unique = Array.from(new Set(parentIds)).sort();
  if (unique.length === 0) return "orphan";
  if (unique.length === 1) return `solo:${unique[0]}`;
  return `pair:${unique.join("+")}`;
}

export function isCulledPlaceholderStub(sim: ExtractedSim): boolean {
  return (
    sim.status === "purged_from_save" &&
    sim.name === "Culled Ancestor" &&
    sim.genealogy.length === 0 &&
    sim.traits.length === 0
  );
}

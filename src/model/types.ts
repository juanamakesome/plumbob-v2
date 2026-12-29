// Canonical v2 domain model for Plumbob Lineage.
// Designed for local-first IndexedDB persistence, .save extraction parity,
// save-to-save diffing ("Since You Last Played"), and optional future cloud sync.

export type SimStatus =
  | "active"
  | "ghost_playable"
  | "deceased_archived"
  | "purged_from_save"
  | "offscreen_ancestor";

export type BranchSource = "played_household" | "rotational" | "mccc_autonomous";

export type LineageBadge =
  | "legacy_heir"
  | "sulani_mana"
  | "grim_descendant"
  | "spellcaster_bloodline"
  | "father_winter"
  | "occult_custom";

export type RelationshipEdgeType =
  | "partner"
  | "spouse"
  | "ex_partner"
  | "affair"
  | "biological_parent"
  | "adoptive_parent"
  | "step_parent"
  | "surrogate"
  | "alien_abduction"
  | "sibling"
  | "mentor";

export type EdgeVisibility = "public" | "hidden_spoiler" | "secret_in_lore";

export type HouseholdClassification = "active" | "player" | "npc";

export interface ExtractedGenealogyRef {
  relatedSimId: string;
  relationType: string;
  relationTypeValue: number;
}

export interface ExtractedRelationshipRef {
  targetId: string;
  value: number | null;
  bits: string[];
  decodedBits: string[];
}

export interface ExtractedTrait {
  id: string;
  name: string;
}

export interface ExtractedSkill {
  skillId: string;
  name: string;
  level: number;
  points: number;
}

export interface ExtractedCareer {
  careerId: string | null;
  careerName: string | null;
  careerLevel: number;
  currentLevel: number;
  trackUid: number | null;
  attendedWork: boolean;
  companyNameHash: string;
  pendingPromotion: boolean;
  joinTime: string;
}

export interface ExtractedAspiration {
  aspirationId: string;
  aspirationIdRaw: string;
  name: string;
}

export interface ExtractedDeath {
  deathType: number;
  deathTime: string;
}

export interface ExtractedSim {
  simId: string;
  firstName: string;
  lastName: string;
  name: string;
  age: number | null;
  gender: number | null;
  householdId: string | null;
  householdName: string | null;
  householdClassification: HouseholdClassification;
  worldId: number | null;
  worldName: string | null;
  genealogy: ExtractedGenealogyRef[];
  relationships: ExtractedRelationshipRef[];
  traits: ExtractedTrait[];
  skills: ExtractedSkill[];
  career: ExtractedCareer | null;
  careersExtra?: ExtractedCareer[];
  aspiration: ExtractedAspiration | null;
  death: ExtractedDeath | null;
  occult: string | null;
  species: string | null;
  // v2 archival & play-loop defaults populated during normalization
  status: SimStatus;
  branchSource: BranchSource;
  lineageBadges: LineageBadge[];
  rebirthPrevSimId: string | null;
  rebirthNextSimId: string | null;
  customTraits: string[];
}

export interface ExtractedHousehold {
  householdId: string;
  name: string | null;
  funds: string | null;
  members: string[];
  classification: HouseholdClassification;
  zoneId: string | null;
  hidden: boolean;
  worldId: number | null;
  worldName: string | null;
}

export interface ExtractedWorld {
  worldId: number;
  name: string;
  neighborhoodIds: string[];
  householdIds: string[];
  zoneIds: string[];
  neighborhoodNames: Record<string, string>;
}

export interface ExtractedSave {
  saveFile: string;
  saveSlotId: string;
  slotName: string | null;
  timestamp: string | null;
  simCount: number;
  totalSimCount: number;
  householdCount: number;
  playedHouseholdCount: number;
  neighborhoodCount: number;
  zoneCount: number;
  simsWithGenealogy: number;
  totalRelations: number;
  familyGroupCount: number;
  filtered: boolean;
  sims: Record<string, ExtractedSim>;
  households: Record<string, ExtractedHousehold>;
  familyGroups: string[][];
  worlds: Record<string, ExtractedWorld>;
}

export interface RelationshipEdge {
  id: string;
  sourceSimId: string;
  targetSimId: string;
  type: RelationshipEdgeType;
  pairingGroupId: string | null;
  isLocked: boolean;
  visibility: EdgeVisibility;
  isExtracted: boolean;
}

export interface TimelineEvent {
  id: string;
  title: string;
  description: string;
  inGameDate: string | null;
  generationNumber: number | null;
  taggedSimIds: string[];
  kind: "birth" | "death" | "marriage" | "affair" | "move" | "occult" | "culling" | "milestone" | "custom";
  createdAt: string;
}

export interface SaveProfile {
  id: string;
  saveSlotId: string;
  name: string;
  modLoadoutTags: string[];
  challengeRulesetId: string | null;
  createdAt: string;
  updatedAt: string;
}

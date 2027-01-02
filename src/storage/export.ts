// Zod-validated JSON workspace export/import and GEDCOM 5.5.1 export.
// Protects against prototype pollution and malformed external files.

import { z } from "zod";
import { isParentEdgeType, isPartnerEdgeType, makePairingGroupId, type LineageWorkspace } from "@/model/helpers";
import { GENDER_FEMALE, GENDER_MALE } from "@/parser/constants";

export const MAX_IMPORT_JSON_BYTES = 50 * 1024 * 1024; // 50 MB
const MAX_JSON_DEPTH = 32;
const MAX_SIMS_PER_WORKSPACE = 25_000;
const MAX_EDGES_PER_WORKSPACE = 100_000;
const MAX_PORTRAITS_PER_WORKSPACE = 2_000;
const SAFE_PORTRAIT_DATA_URL_RE =
  /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;

const LineageBadgeSchema = z.enum([
  "legacy_heir",
  "sulani_mana",
  "grim_descendant",
  "spellcaster_bloodline",
  "father_winter",
  "occult_custom",
]);

const ExtractedCareerSchema = z.object({
  careerId: z.string().max(128).nullable(),
  careerName: z.string().max(200).nullable(),
  careerLevel: z.number().finite(),
  currentLevel: z.number().finite(),
  trackUid: z.number().finite().nullable(),
  attendedWork: z.boolean(),
  companyNameHash: z.string().max(128),
  pendingPromotion: z.boolean(),
  joinTime: z.string().max(128),
});

const ExtractedSimSchema = z.object({
  simId: z.string().min(1).max(128),
  firstName: z.string().max(200),
  lastName: z.string().max(200),
  name: z.string().max(400),
  age: z.number().finite().nullable(),
  gender: z.number().finite().nullable(),
  householdId: z.string().max(128).nullable(),
  householdName: z.string().max(200).nullable(),
  householdClassification: z.enum(["active", "player", "npc"]),
  worldId: z.number().finite().nullable(),
  worldName: z.string().max(200).nullable(),
  genealogy: z
    .array(
      z.object({
        relatedSimId: z.string().max(128),
        relationType: z.string().max(80),
        relationTypeValue: z.number().finite(),
      }),
    )
    .max(500)
    .default([]),
  relationships: z
    .array(
      z.object({
        targetId: z.string().max(128),
        value: z.number().finite().nullable(),
        bits: z.array(z.string().max(128)).max(200).default([]),
        decodedBits: z.array(z.string().max(128)).max(200).default([]),
      }),
    )
    .max(1000)
    .default([]),
  traits: z
    .array(z.object({ id: z.string().max(128), name: z.string().max(200) }))
    .max(200)
    .default([]),
  skills: z
    .array(
      z.object({
        skillId: z.string().max(128),
        name: z.string().max(200),
        level: z.number().finite(),
        points: z.number().finite(),
      }),
    )
    .max(200)
    .default([]),
  career: ExtractedCareerSchema.nullable().default(null),
  careersExtra: z.array(ExtractedCareerSchema).max(20).optional(),
  aspiration: z
    .object({
      aspirationId: z.string().max(128),
      aspirationIdRaw: z.string().max(128),
      name: z.string().max(200),
    })
    .nullable()
    .default(null),
  death: z
    .object({
      deathType: z.number().finite(),
      deathTime: z.string().max(128),
    })
    .nullable()
    .default(null),
  occult: z.string().max(80).nullable().default(null),
  species: z.string().max(80).nullable().default(null),
  status: z
    .enum([
      "active",
      "ghost_playable",
      "deceased_archived",
      "purged_from_save",
      "offscreen_ancestor",
    ])
    .default("active"),
  branchSource: z
    .enum(["played_household", "rotational", "mccc_autonomous"])
    .default("played_household"),
  lineageBadges: z.array(LineageBadgeSchema).max(20).default([]),
  rebirthPrevSimId: z.string().max(128).nullable().default(null),
  rebirthNextSimId: z.string().max(128).nullable().default(null),
  customTraits: z.array(z.string().max(120)).max(100).default([]),
});

const ExtractedHouseholdSchema = z.object({
  householdId: z.string().min(1).max(128),
  name: z.string().max(200).nullable(),
  funds: z.string().max(64).nullable(),
  members: z.array(z.string().max(128)).max(500).default([]),
  classification: z.enum(["active", "player", "npc"]),
  zoneId: z.string().max(128).nullable(),
  hidden: z.boolean(),
  worldId: z.number().finite().nullable(),
  worldName: z.string().max(200).nullable(),
});

const ExtractedWorldSchema = z.object({
  worldId: z.number().finite(),
  name: z.string().max(200),
  neighborhoodIds: z.array(z.string().max(128)).max(500).default([]),
  householdIds: z.array(z.string().max(128)).max(5000).default([]),
  zoneIds: z.array(z.string().max(128)).max(5000).default([]),
  neighborhoodNames: z.record(z.string().max(128), z.string().max(200)).default({}),
});

const RelationshipEdgeSchema = z.object({
  id: z.string().min(1).max(200),
  sourceSimId: z.string().min(1).max(128),
  targetSimId: z.string().min(1).max(128),
  type: z.enum([
    "partner",
    "spouse",
    "ex_partner",
    "affair",
    "biological_parent",
    "adoptive_parent",
    "step_parent",
    "surrogate",
    "alien_abduction",
    "sibling",
    "mentor",
  ]),
  pairingGroupId: z.string().max(256).nullable(),
  isLocked: z.boolean(),
  visibility: z.enum(["public", "hidden_spoiler", "secret_in_lore"]),
  isExtracted: z.boolean(),
});

const SaveProfileSchema = z.object({
  id: z.string().min(1).max(128),
  saveSlotId: z.string().max(128),
  name: z.string().min(1).max(200),
  modLoadoutTags: z.array(z.string().max(80)).max(100),
  challengeRulesetId: z.string().max(128).nullable(),
  createdAt: z.string().max(64),
  updatedAt: z.string().max(64),
});

const TimelineEventSchema = z.object({
  id: z.string().min(1).max(128),
  title: z.string().max(200),
  description: z.string().max(4000),
  inGameDate: z.string().max(120).nullable(),
  generationNumber: z.number().int().min(0).max(999).nullable(),
  taggedSimIds: z.array(z.string().max(128)).max(200),
  kind: z.enum([
    "birth",
    "death",
    "marriage",
    "affair",
    "move",
    "occult",
    "culling",
    "milestone",
    "custom",
  ]),
  createdAt: z.string().max(64),
});

const WorkspaceSchema = z.object({
  version: z.literal(2),
  profile: SaveProfileSchema,
  save: z.object({
    saveFile: z.string().max(256),
    saveSlotId: z.string().max(128),
    slotName: z.string().max(200).nullable(),
    timestamp: z.string().max(128).nullable(),
    simCount: z.number().finite(),
    totalSimCount: z.number().finite(),
    householdCount: z.number().finite(),
    playedHouseholdCount: z.number().finite(),
    neighborhoodCount: z.number().finite(),
    zoneCount: z.number().finite(),
    simsWithGenealogy: z.number().finite(),
    totalRelations: z.number().finite(),
    familyGroupCount: z.number().finite(),
    filtered: z.boolean(),
    sims: z
      .record(z.string().max(128), ExtractedSimSchema)
      .refine((r) => Object.keys(r).length <= MAX_SIMS_PER_WORKSPACE, "Too many Sims in backup"),
    households: z.record(z.string().max(128), ExtractedHouseholdSchema),
    familyGroups: z.array(z.array(z.string().max(128)).max(5000)).max(5000),
    worlds: z.record(z.string().max(128), ExtractedWorldSchema),
  }),
  edges: z.array(RelationshipEdgeSchema).max(MAX_EDGES_PER_WORKSPACE),
  events: z.array(TimelineEventSchema).max(1000),
  collapsedSimIds: z.array(z.string().max(128)).max(MAX_SIMS_PER_WORKSPACE),
  notes: z.record(z.string().max(128), z.string().max(20_000)),
  portraits: z
    .record(
      z.string().max(128),
      z
        .string()
        .max(250_000)
        .refine(
          (val) => SAFE_PORTRAIT_DATA_URL_RE.test(val),
          "Portrait must be a safe base64 WebP/JPEG/PNG data URL",
        ),
    )
    .refine(
      (r) => Object.keys(r).length <= MAX_PORTRAITS_PER_WORKSPACE,
      "Too many portraits in backup",
    )
    .optional(),
  challengeProgress: z
    .object({
      rulesetId: z.string().min(1).max(64),
      completedGoalIds: z.array(z.string().max(80)).max(200),
      customGoals: z
        .array(
          z.object({
            id: z.string().min(1).max(80),
            label: z.string().min(1).max(300),
            completed: z.boolean(),
          }),
        )
        .max(200),
    })
    .optional(),
});

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export function sanitizeJsonObject(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON nesting depth exceeds security limit.");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJsonObject(item, depth + 1));
  }
  if (value && typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (DANGEROUS_KEYS.has(k)) continue;
      clean[k] = sanitizeJsonObject(v, depth + 1);
    }
    return clean;
  }
  return value;
}

export function serializeWorkspaceJson(workspace: LineageWorkspace): string {
  return JSON.stringify(workspace, null, 2);
}

export function parseWorkspaceValue(rawValue: unknown): LineageWorkspace {
  const safe = sanitizeJsonObject(rawValue, 0);
  const result = WorkspaceSchema.safeParse(safe);
  if (!result.success) {
    const issue = result.error.issues[0];
    const path = issue?.path?.length ? `${issue.path.join(".")}: ` : "";
    throw new Error(`Invalid Plumbob v2 backup: ${path}${issue?.message ?? "schema mismatch"}`);
  }
  return result.data as LineageWorkspace;
}

export function parseWorkspaceJson(rawText: string): LineageWorkspace {
  if (rawText.length > MAX_IMPORT_JSON_BYTES) {
    throw new Error("Backup file exceeds the 50 MB size limit.");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    throw new Error(`Invalid JSON file: ${err instanceof Error ? err.message : String(err)}`);
  }
  return parseWorkspaceValue(parsed);
}

function gedcomClean(text: string): string {
  // Strip ASCII control chars & newlines so names/notes cannot inject fake GEDCOM tags
  return text
    .replace(/[\x00-\x1f\x7f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function exportWorkspaceGedcom(
  workspace: LineageWorkspace,
  options: { includeSecretLore?: boolean } = {},
): string {
  const includeSecretLore = options.includeSecretLore === true;
  const shouldSkipEdge = (visibility: string) =>
    visibility === "hidden_spoiler" || (!includeSecretLore && visibility === "secret_in_lore");
  const lines: string[] = [
    "0 HEAD",
    "1 SOUR PLUMBOB_LINEAGE_V2",
    "2 NAME Plumbob Lineage",
    "2 VERS 2.0",
    "1 GEDC",
    "2 VERS 5.5.1",
    "2 FORM LINEAGE-LINKED",
    "1 CHAR UTF-8",
  ];

  const sims = Object.values(workspace.save.sims);
  const indiIdMap = new Map<string, string>();
  sims.forEach((sim, idx) => {
    indiIdMap.set(sim.simId, `@I${idx + 1}@`);
  });

  // Group families by pairingGroupId (for parent->child) and partner edges
  interface FamUnit {
    id: string;
    parents: string[];
    children: string[];
    married: boolean;
  }
  const famMap = new Map<string, FamUnit>();
  const ensureFam = (key: string, parents: string[]): FamUnit => {
    let f = famMap.get(key);
    if (!f) {
      f = { id: `@F${famMap.size + 1}@`, parents: [...parents], children: [], married: false };
      famMap.set(key, f);
    }
    return f;
  };

  for (const edge of workspace.edges) {
    if (shouldSkipEdge(edge.visibility)) continue;
    if (isPartnerEdgeType(edge.type)) {
      const key = makePairingGroupId([edge.sourceSimId, edge.targetSimId]);
      const fam = ensureFam(key, [edge.sourceSimId, edge.targetSimId]);
      if (edge.type === "spouse") fam.married = true;
    }
  }

  // Gather parents per child
  const childParents = new Map<string, { parents: string[]; groupId: string }>();
  for (const edge of workspace.edges) {
    if (shouldSkipEdge(edge.visibility)) continue;
    if (!isParentEdgeType(edge.type)) continue;
    const entry = childParents.get(edge.targetSimId) ?? { parents: [], groupId: "" };
    if (!entry.parents.includes(edge.sourceSimId)) entry.parents.push(edge.sourceSimId);
    if (edge.pairingGroupId) entry.groupId = edge.pairingGroupId;
    childParents.set(edge.targetSimId, entry);
  }

  for (const [childId, info] of childParents.entries()) {
    const key = info.groupId || makePairingGroupId(info.parents);
    const fam = ensureFam(key, info.parents);
    if (!fam.children.includes(childId)) fam.children.push(childId);
  }

  const famsByIndi = new Map<string, string[]>();
  const famcByIndi = new Map<string, string[]>();
  for (const fam of famMap.values()) {
    for (const p of fam.parents) {
      const arr = famsByIndi.get(p) ?? [];
      arr.push(fam.id);
      famsByIndi.set(p, arr);
    }
    for (const c of fam.children) {
      const arr = famcByIndi.get(c) ?? [];
      arr.push(fam.id);
      famcByIndi.set(c, arr);
    }
  }

  // Emit INDI records
  for (const sim of sims) {
    const indi = indiIdMap.get(sim.simId)!;
    const given = gedcomClean(sim.firstName || sim.name);
    const surname = gedcomClean(sim.lastName || "");
    lines.push(`0 ${indi} INDI`);
    lines.push(`1 NAME ${given} /${surname}/`);
    if (given) lines.push(`2 GIVN ${given}`);
    if (surname) lines.push(`2 SURN ${surname}`);
    if (sim.gender === GENDER_MALE) lines.push("1 SEX M");
    else if (sim.gender === GENDER_FEMALE) lines.push("1 SEX F");

    if (sim.death || sim.status === "deceased_archived" || sim.status === "purged_from_save") {
      lines.push("1 DEAT Y");
    }

    const noteParts: string[] = [];
    if (sim.occult) noteParts.push(`Occult: ${sim.occult}`);
    if (sim.worldName) noteParts.push(`World: ${sim.worldName}`);
    if (sim.traits.length > 0) {
      noteParts.push(`Traits: ${sim.traits.map((t) => t.name).join(", ")}`);
    }
    if (sim.lineageBadges.length > 0) {
      noteParts.push(`Badges: ${sim.lineageBadges.join(", ")}`);
    }
    const customNote = workspace.notes[sim.simId];
    if (customNote) noteParts.push(customNote);
    if (noteParts.length > 0) {
      lines.push(`1 NOTE ${gedcomClean(noteParts.join(" | "))}`);
    }

    for (const fid of famsByIndi.get(sim.simId) ?? []) {
      lines.push(`1 FAMS ${fid}`);
    }
    for (const fid of famcByIndi.get(sim.simId) ?? []) {
      lines.push(`1 FAMC ${fid}`);
    }
  }

  // Emit FAM records
  for (const fam of famMap.values()) {
    lines.push(`0 ${fam.id} FAM`);
    const p1 = fam.parents[0] ? indiIdMap.get(fam.parents[0]) : undefined;
    const p2 = fam.parents[1] ? indiIdMap.get(fam.parents[1]) : undefined;
    if (p1) lines.push(`1 HUSB ${p1}`);
    if (p2) lines.push(`1 WIFE ${p2}`);
    if (fam.married) lines.push("1 MARR Y");
    for (const c of fam.children) {
      const cid = indiIdMap.get(c);
      if (cid) lines.push(`1 CHIL ${cid}`);
    }
  }

  lines.push("0 TRLR");
  return `${lines.join("\n")}\n`;
}

export function triggerFileDownload(content: string, fileName: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

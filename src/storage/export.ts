// Zod-validated JSON workspace export/import and GEDCOM 5.5.1 export.
// Protects against prototype pollution and malformed external files.

import { z } from "zod";
import { isParentEdgeType, isPartnerEdgeType, makePairingGroupId, type LineageWorkspace } from "@/model/helpers";
import { GENDER_FEMALE, GENDER_MALE } from "@/parser/constants";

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
    saveFile: z.string(),
    saveSlotId: z.string(),
    slotName: z.string().nullable(),
    timestamp: z.string().nullable(),
    simCount: z.number(),
    totalSimCount: z.number(),
    householdCount: z.number(),
    playedHouseholdCount: z.number(),
    neighborhoodCount: z.number(),
    zoneCount: z.number(),
    simsWithGenealogy: z.number(),
    totalRelations: z.number(),
    familyGroupCount: z.number(),
    filtered: z.boolean(),
    sims: z.record(z.string(), z.any()),
    households: z.record(z.string(), z.any()),
    familyGroups: z.array(z.array(z.string())),
    worlds: z.record(z.string(), z.any()),
  }),
  edges: z.array(RelationshipEdgeSchema),
  events: z.array(TimelineEventSchema),
  collapsedSimIds: z.array(z.string()),
  notes: z.record(z.string(), z.string()),
  portraits: z
    .record(
      z.string(),
      z
        .string()
        .max(250_000)
        .refine(
          (val) =>
            val.startsWith("data:image/webp;base64,") ||
            val.startsWith("data:image/jpeg;base64,") ||
            val.startsWith("data:image/png;base64,"),
          "Portrait must be a safe WebP/JPEG/PNG data URL",
        ),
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

function sanitizeJsonObject(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sanitizeJsonObject);
  if (value && typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (DANGEROUS_KEYS.has(k)) continue;
      clean[k] = sanitizeJsonObject(v);
    }
    return clean;
  }
  return value;
}

export function serializeWorkspaceJson(workspace: LineageWorkspace): string {
  return JSON.stringify(workspace, null, 2);
}

export function parseWorkspaceJson(rawText: string): LineageWorkspace {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    throw new Error(`Invalid JSON file: ${err instanceof Error ? err.message : String(err)}`);
  }
  const safe = sanitizeJsonObject(parsed);
  const result = WorkspaceSchema.safeParse(safe);
  if (!result.success) {
    throw new Error(`Invalid Plumbob v2 backup: ${result.error.issues[0]?.message ?? "schema mismatch"}`);
  }
  return result.data as LineageWorkspace;
}

function gedcomClean(text: string): string {
  return text.replace(/[\r\n]+/g, " ").trim();
}

export function exportWorkspaceGedcom(workspace: LineageWorkspace): string {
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
    if (edge.visibility === "hidden_spoiler") continue;
    if (isPartnerEdgeType(edge.type)) {
      const key = makePairingGroupId([edge.sourceSimId, edge.targetSimId]);
      const fam = ensureFam(key, [edge.sourceSimId, edge.targetSimId]);
      if (edge.type === "spouse") fam.married = true;
    }
  }

  // Gather parents per child
  const childParents = new Map<string, { parents: string[]; groupId: string }>();
  for (const edge of workspace.edges) {
    if (edge.visibility === "hidden_spoiler") continue;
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
  URL.revokeObjectURL(url);
}

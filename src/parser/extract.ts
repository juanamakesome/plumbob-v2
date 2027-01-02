// Main client-side Sims 4 .save extraction pipeline.
// Produces canonical ExtractedSave with parity against the Python extractor.

import { computeFamilyGroups } from "@/canvas/graph";
import type {
  BranchSource,
  ExtractedCareer,
  ExtractedHousehold,
  ExtractedSave,
  ExtractedSim,
  ExtractedSkill,
  ExtractedTrait,
  ExtractedWorld,
  HouseholdClassification,
  SimStatus,
} from "@/model/types";
import {
  ALLOWED_TRAIT_CATEGORIES,
  CLOSE_FAMILY_RELATIONS,
  FAMILY_REL_BITS,
  META_TRAIT_NAME_PREFIXES,
  META_TRAIT_PATTERNS,
  META_TRAIT_PREFIXES,
  OCCULT_TRAIT_MAP,
  PET_SPECIES_MAP,
  RELATIONSHIP_INDEX_NAMES,
  SKILL_XP_THRESHOLDS,
  TYPE_SAVE_GAME_DATA,
} from "./constants";
import { getEntriesByType, readDbpf } from "./dbpf";
import { decodeRelBits, getSimsLookups, resolveId, type SimsLookups } from "./lookups";
import { DecompressionBudget, decompressEntry } from "./refpack";
import { decodeSaveGameData, type RawSaveGameData } from "./savegame";

export interface ParseOptions {
  fileName?: string;
  importDepth?: 1 | 2 | 3 | 4;
  onProgress?: (step: string, percent: number) => void;
}

function formatHex8(id: bigint | number): string {
  const hex = BigInt(id).toString(16).toUpperCase();
  return `0x${hex.padStart(8, "0")}`;
}

export function extractSaveSlotId(fileName: string): string {
  const base = fileName.replace(/^.*[/\\]/, "");
  const slotMatch = /^Slot_([0-9a-fA-F]+)/i.exec(base);
  if (slotMatch?.[1]) {
    return slotMatch[1].toLowerCase().padStart(8, "0");
  }
  const stem = base.replace(/\.[^.]+$/, "");
  return stem.startsWith("Slot_") ? stem.slice(5) : stem;
}

export function formatCanonicalSlotId(
  slotId: bigint | null | undefined,
  fileName: string,
): string {
  if (slotId !== null && slotId !== undefined && slotId > 0n) {
    return slotId.toString(16).toLowerCase().padStart(8, "0");
  }
  return extractSaveSlotId(fileName);
}

function cleanTraitName(name: string | null): string | null {
  if (!name) return null;
  const stripped = name.startsWith("Trait_") ? name.slice(6) : name;
  return stripped.replace(/_/g, " ").trim();
}

function isDisplayableTrait(traitName: string | null, category?: string): boolean {
  if (!traitName || traitName.startsWith("0x")) return false;
  for (const prefix of META_TRAIT_PREFIXES) {
    if (traitName.startsWith(prefix)) return false;
  }
  for (const pat of META_TRAIT_PATTERNS) {
    if (traitName.includes(pat)) return false;
  }
  for (const prefix of META_TRAIT_NAME_PREFIXES) {
    if (traitName.startsWith(prefix)) return false;
  }
  if (category && !ALLOWED_TRAIT_CATEGORIES.has(category)) return false;
  return true;
}

function extractHouseholds(sgd: RawSaveGameData): Map<string, ExtractedHousehold> {
  const households = new Map<string, ExtractedHousehold>();
  const activeHhId = sgd.saveSlot?.activeHouseholdId ?? null;

  for (const hh of sgd.households) {
    if (hh.householdId === null) continue;
    const hhIdStr = hh.householdId.toString();
    let classification: HouseholdClassification;
    if (activeHhId !== null && hh.householdId === activeHhId) {
      classification = "active";
    } else if (!hh.isNpc) {
      classification = "player";
    } else {
      classification = "npc";
    }

    households.set(hhIdStr, {
      householdId: hhIdStr,
      name: hh.name,
      funds: hh.money !== null ? hh.money.toString() : null,
      members: hh.simIds.map((id) => id.toString()),
      classification,
      zoneId: hh.homeZone !== null ? hh.homeZone.toString() : null,
      hidden: hh.hidden,
      worldId: null,
      worldName: null,
    });
  }
  return households;
}

function decodeOccultMask(mask: number): string | null {
  // Sims 4 PersistableOccultTracker.occult_types bitmask:
  // 1=Human, 2=Alien, 4=Vampire, 8=Mermaid, 16=Spellcaster, 32=Werewolf, 64=Fairy
  if (mask & 4) return "vampire";
  if (mask & 16) return "spellcaster";
  if (mask & 8) return "mermaid";
  if (mask & 32) return "werewolf";
  if (mask & 2) return "alien";
  if (mask & 64) return "fairy";
  return null;
}

function decodeExtendedSpecies(val: number | null): string | null {
  // Sims 4 SimData.extended_species (field 57): 1=Human, 2=Dog, 3=Cat, 4=SmallDog, 5=Fox, 6=Horse
  switch (val) {
    case 2:
    case 4:
      return "dog";
    case 3:
      return "cat";
    case 5:
      return "fox";
    case 6:
      return "horse";
    default:
      return null;
  }
}

function extractSims(
  sgd: RawSaveGameData,
  lookups: SimsLookups,
): { sims: Map<string, ExtractedSim>; explicitGhostIds: Set<string> } {
  const sims = new Map<string, ExtractedSim>();
  const explicitGhostIds = new Set<string>();

  for (const raw of sgd.sims) {
    const simId = raw.simId.toString();
    const firstName = raw.firstName || "";
    const lastName = raw.lastName || "";
    const name = `${firstName} ${lastName}`.trim() || "Unknown Sim";

    const genealogy =
      raw.attributes?.familyRelations.map((rel) => ({
        relatedSimId: rel.simId.toString(),
        relationType: RELATIONSHIP_INDEX_NAMES[rel.relationType] ?? `UNKNOWN_${rel.relationType}`,
        relationTypeValue: rel.relationType,
      })) ?? [];

    const relationships =
      raw.attributes?.relationships.map((rel) => ({
        targetId: rel.targetId.toString(),
        value: rel.value,
        bits: rel.bits.map((b) => b.toString()),
        decodedBits: decodeRelBits(rel.bits, lookups.relBits),
      })) ?? [];

    // Modern Sims 4 stores active spouse/partner in SimData.significant_other (field 15)
    if (raw.significantOther !== null && raw.significantOther !== 0n) {
      const targetId = raw.significantOther.toString();
      const alreadyHas = relationships.some((r) => r.targetId === targetId);
      if (!alreadyHas) {
        relationships.push({
          targetId,
          value: null,
          bits: [],
          decodedBits: ["Romantic Significant Other"],
        });
      }
      const alreadyInGeno = genealogy.some(
        (g) => g.relatedSimId === targetId && g.relationType === "RELATIONSHIP_SPOUSE",
      );
      if (!alreadyInGeno) {
        genealogy.push({
          relatedSimId: targetId,
          relationType: "RELATIONSHIP_SPOUSE",
          relationTypeValue: 9,
        });
      }
    }

    let occult: string | null = decodeOccultMask(raw.attributes?.occultTypes ?? 0);
    let species: string | null = decodeExtendedSpecies(raw.extendedSpecies);
    const displayTraits: ExtractedTrait[] = [];

    if (raw.attributes) {
      const resolvedTraits = raw.attributes.traitIds.map((tid) => ({
        tid,
        hexId: formatHex8(tid),
        name: resolveId(tid, lookups.traits),
        category: lookups.traits.get(tid)?.category,
      }));

      let hasExplicitGhostTrait = false;
      for (const t of resolvedTraits) {
        if (t.name === "Trait_Ghost") {
          hasExplicitGhostTrait = true;
        }
        if (!occult && t.name) {
          if (t.name in OCCULT_TRAIT_MAP) {
            occult = OCCULT_TRAIT_MAP[t.name]!;
          } else if (t.name.startsWith("Humanoid Robot ")) {
            occult = "servo";
          }
        }
      }
      if (hasExplicitGhostTrait) {
        explicitGhostIds.add(simId);
        if (!occult) occult = "ghost";
      }

      if (!species) {
        for (const t of resolvedTraits) {
          if (t.name && t.name in PET_SPECIES_MAP) {
            species = PET_SPECIES_MAP[t.name]!;
            break;
          }
        }
      }
      for (const t of resolvedTraits) {
        const cleaned = cleanTraitName(t.name);
        if (isDisplayableTrait(cleaned, t.category)) {
          displayTraits.push({ id: t.hexId, name: cleaned! });
        }
      }
    }

    const skills: ExtractedSkill[] = [];
    if (raw.attributes) {
      for (const sk of raw.attributes.skills) {
        const skillName = resolveId(sk.nameHash, lookups.skills);
        if (!skillName || skillName.startsWith("0x") || skillName.endsWith("Hidden")) continue;
        let level = 0;
        if (sk.value > 0) {
          for (let i = 0; i < SKILL_XP_THRESHOLDS.length; i++) {
            if (sk.value >= SKILL_XP_THRESHOLDS[i]!) level = i + 1;
          }
          level = Math.min(level, 10);
        }
        if (level > 0) {
          skills.push({
            skillId: formatHex8(sk.nameHash),
            name: skillName,
            level,
            points: sk.value,
          });
        }
      }
    }

    let career: ExtractedCareer | null = null;
    let careersExtra: ExtractedCareer[] | undefined;
    if (raw.attributes && raw.attributes.careers.length > 0) {
      const mapped: ExtractedCareer[] = raw.attributes.careers.map((c) => {
        const resolved = c.careerUid ? resolveId(BigInt(c.careerUid), lookups.careers) : null;
        return {
          careerId: c.careerUid ? formatHex8(c.careerUid) : null,
          careerName: resolved && !resolved.startsWith("0x") ? resolved : null,
          careerLevel: c.trackLevel,
          currentLevel: c.userDisplayLevel,
          trackUid: c.trackUid,
          attendedWork: c.attendedWork,
          companyNameHash: c.companyNameHash.toString(),
          pendingPromotion: c.pendingPromotion,
          joinTime: c.joinTime.toString(),
        };
      });
      career = mapped[0] ?? null;
      if (mapped.length > 1) careersExtra = mapped.slice(1);
    }

    const death =
      raw.attributes?.death && raw.attributes.death.deathType !== 0
        ? {
            deathType: raw.attributes.death.deathType,
            deathTime: raw.attributes.death.deathTime.toString(),
          }
        : null;

    let aspiration = null;
    if (raw.primaryAspiration !== 0n) {
      const aspName = resolveId(raw.primaryAspiration, lookups.aspirations);
      if (aspName && !aspName.startsWith("0x")) {
        aspiration = {
          aspirationId: `0x${raw.primaryAspiration.toString(16).toUpperCase()}`,
          aspirationIdRaw: raw.primaryAspiration.toString(),
          name: aspName,
        };
      }
    }

    const isGhost = occult === "ghost";
    const status: SimStatus = death
      ? isGhost
        ? "ghost_playable"
        : "deceased_archived"
      : isGhost
        ? "ghost_playable"
        : "active";

    const sim: ExtractedSim = {
      simId,
      firstName,
      lastName,
      name,
      age: raw.age,
      gender: raw.gender,
      householdId: raw.householdId !== null ? raw.householdId.toString() : null,
      householdName: null,
      householdClassification: "npc",
      worldId: raw.worldId,
      worldName: null,
      genealogy,
      relationships,
      traits: displayTraits,
      skills,
      career,
      ...(careersExtra ? { careersExtra } : {}),
      aspiration,
      death,
      occult,
      species,
      status,
      branchSource: "mccc_autonomous",
      lineageBadges: [],
      rebirthPrevSimId: null,
      rebirthNextSimId: null,
      customTraits: [],
    };
    sims.set(simId, sim);
  }

  return { sims, explicitGhostIds };
}

function extractWorlds(sgd: RawSaveGameData, lookups: SimsLookups): Record<string, ExtractedWorld> {
  const worlds = new Map<
    number,
    {
      worldId: number;
      name: string;
      unresolved: boolean;
      neighborhoodIds: Set<string>;
      householdIds: Set<string>;
      zoneIds: Set<string>;
      neighborhoodNames: Record<string, string>;
    }
  >();

  for (const zone of sgd.zones) {
    if (zone.worldId === null) continue;
    const wid = zone.worldId;
    let entry = worlds.get(wid);
    if (!entry) {
      const resolved = resolveId(BigInt(wid), lookups.worlds);
      const fallback = `World ${wid}`;
      entry = {
        worldId: wid,
        name: resolved || fallback,
        unresolved: !resolved,
        neighborhoodIds: new Set(),
        householdIds: new Set(),
        zoneIds: new Set(),
        neighborhoodNames: {},
      };
      worlds.set(wid, entry);
    }
    if (zone.zoneId !== null) entry.zoneIds.add(zone.zoneId.toString());
    if (zone.neighborhoodId !== null && zone.neighborhoodId !== 0n) {
      entry.neighborhoodIds.add(zone.neighborhoodId.toString());
    }
    if (zone.householdId !== null && zone.householdId !== 0n) {
      entry.householdIds.add(zone.householdId.toString());
    }
  }

  const nbNames = new Map<string, string>();
  for (const nb of sgd.neighborhoods) {
    if (nb.neighborhoodId !== null && nb.name) {
      nbNames.set(nb.neighborhoodId.toString(), nb.name);
    }
  }

  const result: Record<string, ExtractedWorld> = {};
  for (const [wid, w] of worlds.entries()) {
    const neighborhoodIds = Array.from(w.neighborhoodIds).sort();
    for (const nid of neighborhoodIds) {
      w.neighborhoodNames[nid] = nbNames.get(nid) ?? `Neighborhood ${nid}`;
    }
    if (w.unresolved) {
      const label = Object.values(w.neighborhoodNames).find((n) => n && !n.startsWith("Neighborhood "));
      if (label) w.name = label;
    }
    result[String(wid)] = {
      worldId: wid,
      name: w.name,
      neighborhoodIds,
      householdIds: Array.from(w.householdIds).sort(),
      zoneIds: Array.from(w.zoneIds).sort(),
      neighborhoodNames: w.neighborhoodNames,
    };
  }
  return result;
}

function enrichWithWorlds(
  sgd: RawSaveGameData,
  sims: Map<string, ExtractedSim>,
  households: Map<string, ExtractedHousehold>,
  lookups: SimsLookups,
  explicitGhostIds: ReadonlySet<string>,
): void {
  const zoneToWorld = new Map<string, number>();
  for (const z of sgd.zones) {
    if (z.zoneId !== null && z.worldId !== null) {
      zoneToWorld.set(z.zoneId.toString(), z.worldId);
    }
  }

  for (const hh of households.values()) {
    let wid = hh.zoneId ? (zoneToWorld.get(hh.zoneId) ?? null) : null;
    if (wid === null) {
      const counts = new Map<number, number>();
      for (const mid of hh.members) {
        const mwid = sims.get(mid)?.worldId;
        if (mwid !== null && mwid !== undefined) {
          counts.set(mwid, (counts.get(mwid) ?? 0) + 1);
        }
      }
      let best: number | null = null;
      let bestCount = 0;
      for (const [k, v] of counts.entries()) {
        if (v > bestCount) {
          best = k;
          bestCount = v;
        }
      }
      wid = best;
    }
    hh.worldId = wid;
    hh.worldName = wid !== null ? (resolveId(BigInt(wid), lookups.worlds) ?? `World ${wid}`) : null;
  }

  for (const sim of sims.values()) {
    const hh = sim.householdId ? households.get(sim.householdId) : undefined;
    if (hh) {
      sim.householdName = hh.name;
      sim.householdClassification = hh.classification;
      sim.branchSource =
        hh.classification === "active"
          ? "played_household"
          : hh.classification === "player"
            ? "rotational"
            : ("mccc_autonomous" as BranchSource);
      const wid = sim.worldId ?? hh.worldId;
      sim.worldId = wid;
      sim.worldName = wid !== null ? (resolveId(BigInt(wid), lookups.worlds) ?? `World ${wid}`) : null;
    } else {
      sim.householdName = null;
      sim.householdClassification = "npc";
      sim.worldName =
        sim.worldId !== null ? (resolveId(BigInt(sim.worldId), lookups.worlds) ?? `World ${sim.worldId}`) : null;
    }

    // Refine playable-ghost vs deceased_archived status once household membership is known
    if (sim.death !== null) {
      const inPlayedVisibleHh = Boolean(
        hh && !hh.hidden && (hh.classification === "active" || hh.classification === "player"),
      );
      const standaloneExplicitGhost =
        explicitGhostIds.has(sim.simId) && (!hh || (!hh.hidden && hh.classification !== "npc"));
      if (inPlayedVisibleHh || standaloneExplicitGhost) {
        sim.status = "ghost_playable";
        if (!sim.occult) sim.occult = "ghost";
      } else {
        sim.status = "deceased_archived";
      }
    } else if (sim.occult === "ghost") {
      sim.status = "ghost_playable";
    }
  }
}

function buildPlayedSimIds(households: Map<string, ExtractedHousehold>, importDepth: number): Set<string> {
  const ids = new Set<string>();
  for (const hh of households.values()) {
    const include =
      importDepth >= 4 ||
      (importDepth >= 2 && (hh.classification === "active" || hh.classification === "player")) ||
      (importDepth >= 1 && hh.classification === "active");
    if (include) {
      for (const m of hh.members) ids.add(m);
    }
  }
  return ids;
}

function filterByImportDepth(
  sims: Map<string, ExtractedSim>,
  households: Map<string, ExtractedHousehold>,
  importDepth: number,
  playedSimIds: Set<string>,
): { sims: Map<string, ExtractedSim>; filtered: boolean } {
  if (playedSimIds.size === 0 || importDepth >= 4) {
    return { sims, filtered: false };
  }

  const expanded = new Set<string>(playedSimIds);
  const reverseGen = new Map<string, string[]>();
  for (const [sid, sim] of sims.entries()) {
    for (const g of sim.genealogy) {
      if (!CLOSE_FAMILY_RELATIONS.has(g.relationType)) continue;
      const list = reverseGen.get(g.relatedSimId) ?? [];
      list.push(sid);
      reverseGen.set(g.relatedSimId, list);
    }
  }

  let changed = true;
  while (changed) {
    changed = false;
    for (const sid of Array.from(expanded)) {
      const sim = sims.get(sid);
      if (!sim) continue;

      for (const g of sim.genealogy) {
        if (!CLOSE_FAMILY_RELATIONS.has(g.relationType)) continue;
        if (!expanded.has(g.relatedSimId)) {
          expanded.add(g.relatedSimId);
          changed = true;
        }
      }

      for (const otherSid of reverseGen.get(sid) ?? []) {
        if (!expanded.has(otherSid)) {
          expanded.add(otherSid);
          changed = true;
        }
      }

      for (const r of sim.relationships) {
        const isFamilyBit = r.decodedBits.some((b) => FAMILY_REL_BITS.has(b));
        const isExtendedRomance =
          importDepth >= 3 &&
          r.decodedBits.some(
            (b) => b.includes("Romantic") || b.includes("Broken Up") || b.includes("Divorced"),
          );
        if (isFamilyBit || isExtendedRomance) {
          if (!expanded.has(r.targetId)) {
            expanded.add(r.targetId);
            changed = true;
          }
        }
      }

      if (sim.householdId) {
        const members = households.get(sim.householdId)?.members ?? [];
        for (const mid of members) {
          if (sims.has(mid) && !expanded.has(mid)) {
            expanded.add(mid);
            changed = true;
          }
        }
      }
    }
  }

  const kept = new Map<string, ExtractedSim>();
  for (const [sid, sim] of sims.entries()) {
    if (expanded.has(sid)) kept.set(sid, sim);
  }
  return { sims: kept, filtered: true };
}

const DIRECT_GENEALOGY_TYPES = new Set([
  "RELATIONSHIP_MOTHER",
  "RELATIONSHIP_FATHER",
  "RELATIONSHIP_PARENT",
  "RELATIONSHIP_SPOUSE",
  "RELATIONSHIP_SIBLING",
  "RELATIONSHIP_DESCENDANT",
]);

function addMissingReferenceStubs(sims: Map<string, ExtractedSim>): void {
  const stubs = new Set<string>();
  for (const sim of sims.values()) {
    for (const g of sim.genealogy) {
      if (DIRECT_GENEALOGY_TYPES.has(g.relationType) && !sims.has(g.relatedSimId)) {
        stubs.add(g.relatedSimId);
      }
    }
  }
  for (const sid of stubs) {
    sims.set(sid, {
      simId: sid,
      firstName: "Culled",
      lastName: "Ancestor",
      name: "Culled Ancestor",
      age: null,
      gender: null,
      householdId: null,
      householdName: null,
      householdClassification: "npc",
      worldId: null,
      worldName: null,
      genealogy: [],
      relationships: [],
      traits: [],
      skills: [],
      career: null,
      aspiration: null,
      death: { deathType: 1, deathTime: "0" },
      occult: null,
      species: null,
      status: "purged_from_save",
      branchSource: "mccc_autonomous",
      lineageBadges: [],
      rebirthPrevSimId: null,
      rebirthNextSimId: null,
      customTraits: [],
    });
  }
}

function buildFamilyGroups(sims: Map<string, ExtractedSim>): string[][] {
  return computeFamilyGroups(sims.values());
}

export function parseSaveFile(bytes: Uint8Array, options: ParseOptions = {}): ExtractedSave {
  const fileName = options.fileName ?? "unknown.save";
  const importDepth = options.importDepth ?? 2;
  const progress = options.onProgress;

  progress?.("Reading DBPF archive...", 10);
  const archive = readDbpf(bytes);

  progress?.("Decompressing SaveGameData...", 25);
  const sgdEntries = getEntriesByType(archive.entries, TYPE_SAVE_GAME_DATA);
  if (sgdEntries.length === 0) {
    throw new Error("No SaveGameData entry found in save file");
  }
  const budget = new DecompressionBudget();
  const sgdBlob = decompressEntry(bytes, sgdEntries[0]!, budget);

  progress?.("Decoding protobuf save data...", 45);
  const sgd = decodeSaveGameData(sgdBlob);
  const lookups = getSimsLookups();

  progress?.("Extracting sims and households...", 65);
  const { sims: allSims, explicitGhostIds } = extractSims(sgd, lookups);
  const households = extractHouseholds(sgd);

  // Backfill household_id for sims (especially pets) listed as household members
  const hhByMember = new Map<string, string>();
  for (const [hhId, hh] of households.entries()) {
    for (const mid of hh.members) hhByMember.set(mid, hhId);
  }
  for (const [sid, sim] of allSims.entries()) {
    if (sim.householdId === null) {
      const backfill = hhByMember.get(sid);
      if (backfill !== undefined) sim.householdId = backfill;
    }
  }

  const worlds = extractWorlds(sgd, lookups);
  enrichWithWorlds(sgd, allSims, households, lookups, explicitGhostIds);

  const totalSimCount = allSims.size;
  const playedHouseholdCount = Array.from(households.values()).filter(
    (h) => h.classification === "active" || h.classification === "player",
  ).length;

  progress?.("Filtering and resolving genealogy...", 80);
  const playedSimIds = buildPlayedSimIds(households, importDepth);
  const { sims, filtered } = filterByImportDepth(allSims, households, importDepth, playedSimIds);
  addMissingReferenceStubs(sims);

  const familyGroups = buildFamilyGroups(sims);
  let simsWithGenealogy = 0;
  let totalRelations = 0;
  for (const sim of sims.values()) {
    if (sim.genealogy.length > 0) simsWithGenealogy++;
    totalRelations += sim.genealogy.length;
  }

  const simsRecord: Record<string, ExtractedSim> = {};
  for (const [k, v] of sims.entries()) simsRecord[k] = v;
  const householdsRecord: Record<string, ExtractedHousehold> = {};
  for (const [k, v] of households.entries()) householdsRecord[k] = v;

  progress?.("Complete", 100);
  return {
    saveFile: fileName,
    saveSlotId: formatCanonicalSlotId(sgd.saveSlot?.slotId, fileName),
    slotName: sgd.saveSlot?.slotName ?? null,
    timestamp: sgd.saveSlot?.timestamp !== null && sgd.saveSlot?.timestamp !== undefined ? sgd.saveSlot.timestamp.toString() : null,
    simCount: sims.size,
    totalSimCount,
    householdCount: households.size,
    playedHouseholdCount,
    neighborhoodCount: sgd.neighborhoods.length,
    zoneCount: sgd.zones.length,
    simsWithGenealogy,
    totalRelations,
    familyGroupCount: familyGroups.length,
    filtered,
    sims: simsRecord,
    households: householdsRecord,
    familyGroups,
    worlds,
  };
}

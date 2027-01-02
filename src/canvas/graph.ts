// Derives canonical RelationshipEdge records with explicit pairingGroupId
// from an ExtractedSave, while preserving user-locked / manual edges.

import { isParentEdgeType, isPartnerEdgeType, makePairingGroupId } from "@/model/helpers";
import type { ExtractedSave, ExtractedSim, RelationshipEdge, RelationshipEdgeType } from "@/model/types";
import { FAMILY_REL_BITS } from "@/parser/constants";

const DIRECT_GENEALOGY_TYPES = new Set([
  "RELATIONSHIP_MOTHER",
  "RELATIONSHIP_FATHER",
  "RELATIONSHIP_PARENT",
  "RELATIONSHIP_SPOUSE",
  "RELATIONSHIP_SIBLING",
  "RELATIONSHIP_DESCENDANT",
]);

const PARENT_GENEALOGY_TYPES = new Set([
  "RELATIONSHIP_MOTHER",
  "RELATIONSHIP_FATHER",
  "RELATIONSHIP_PARENT",
]);

const SPOUSE_BITS = new Set([
  "Romantic Married",
  "Romantic Married Newly Wed",
  "Romantic Renewing Vows",
  "Family Husband Wife",
]);

const PARTNER_BITS = new Set([
  "Romantic Significant Other",
  "Romantic Engaged",
  "Romantic Getting Married",
  "Romantic Promised",
]);

const EX_PARTNER_BITS = new Set([
  "Romantic Broken Up",
  "Romantic Divorced",
  "Romantic Left At The Altar",
]);

function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function deriveEdgesFromSave(
  save: ExtractedSave,
  existingEdges: RelationshipEdge[] = [],
): RelationshipEdge[] {
  const validIds = new Set(Object.keys(save.sims));

  // Keep locked or manually authored edges intact
  const preserved = existingEdges.filter((e) => e.isLocked || !e.isExtracted);
  const lockedParentPairs = new Set<string>();
  const lockedPartnerPairs = new Set<string>();

  for (const edge of preserved) {
    if (isParentEdgeType(edge.type)) {
      lockedParentPairs.add(`${edge.sourceSimId}->${edge.targetSimId}`);
    } else if (
      edge.type === "spouse" ||
      edge.type === "partner" ||
      edge.type === "ex_partner" ||
      edge.type === "affair"
    ) {
      lockedPartnerPairs.add(pairKey(edge.sourceSimId, edge.targetSimId));
    }
  }

  // Track parent -> child links: childId -> Map<parentId, edgeType>
  const childParents = new Map<string, Map<string, RelationshipEdgeType>>();
  const ensureParent = (parentId: string, childId: string, type: RelationshipEdgeType) => {
    if (parentId === childId) return;
    if (!validIds.has(parentId) || !validIds.has(childId)) return;
    if (lockedParentPairs.has(`${parentId}->${childId}`)) return;
    let map = childParents.get(childId);
    if (!map) {
      map = new Map();
      childParents.set(childId, map);
    }
    // Prefer adoptive_parent if explicitly tagged, otherwise biological_parent
    const prev = map.get(parentId);
    if (!prev || (prev === "biological_parent" && type === "adoptive_parent")) {
      map.set(parentId, type);
    }
  };

  // Track partner links: pairKey -> { a, b, type }
  const partnerMap = new Map<
    string,
    { a: string; b: string; type: "spouse" | "partner" | "ex_partner" }
  >();
  const partnerRank: Record<"ex_partner" | "partner" | "spouse", number> = {
    ex_partner: 1,
    partner: 2,
    spouse: 3,
  };
  const upsertPartner = (a: string, b: string, type: "spouse" | "partner" | "ex_partner") => {
    if (a === b) return;
    if (!validIds.has(a) || !validIds.has(b)) return;
    const key = pairKey(a, b);
    if (lockedPartnerPairs.has(key)) return;
    const existing = partnerMap.get(key);
    if (!existing || partnerRank[type] > partnerRank[existing.type]) {
      const [first, second] = a < b ? [a, b] : [b, a];
      partnerMap.set(key, { a: first, b: second, type });
    }
  };

  for (const sim of Object.values(save.sims)) {
    // 1. Genealogy tracker
    for (const rel of sim.genealogy) {
      if (PARENT_GENEALOGY_TYPES.has(rel.relationType)) {
        // In Sims 4 genealogy, sim.genealogy lists sim's parents -> source=parent, target=child
        ensureParent(rel.relatedSimId, sim.simId, "biological_parent");
      } else if (rel.relationType === "RELATIONSHIP_SPOUSE") {
        upsertPartner(sim.simId, rel.relatedSimId, "spouse");
      }
    }

    // 2. Relationship bits (captures adoption, partners, ex-partners)
    for (const rel of sim.relationships) {
      const targetId = rel.targetId;
      for (const bit of rel.decodedBits) {
        if (SPOUSE_BITS.has(bit)) {
          upsertPartner(sim.simId, targetId, "spouse");
        } else if (PARTNER_BITS.has(bit)) {
          upsertPartner(sim.simId, targetId, "partner");
        } else if (EX_PARTNER_BITS.has(bit)) {
          upsertPartner(sim.simId, targetId, "ex_partner");
        } else if (bit === "Adopted By Sim") {
          ensureParent(targetId, sim.simId, "adoptive_parent");
        } else if (bit === "Adopted Sim") {
          ensureParent(sim.simId, targetId, "adoptive_parent");
        } else if (bit === "Family Parent") {
          ensureParent(sim.simId, targetId, "biological_parent");
        } else if (bit === "Family Son Daughter") {
          ensureParent(targetId, sim.simId, "biological_parent");
        }
      }
    }
  }

  const derived: RelationshipEdge[] = [...preserved];

  // Emit partner edges
  for (const [key, { a, b, type }] of partnerMap.entries()) {
    derived.push({
      id: `ext:partner:${key}`,
      sourceSimId: a,
      targetSimId: b,
      type,
      pairingGroupId: makePairingGroupId([a, b]),
      isLocked: false,
      visibility: "public",
      isExtracted: true,
    });
  }

  // Emit parent->child edges with explicit pairingGroupId
  for (const [childId, parents] of childParents.entries()) {
    // Include any locked parents of this child when computing the pairingGroupId
    const lockedParentsForChild = preserved
      .filter((e) => e.targetSimId === childId && isParentEdgeType(e.type))
      .map((e) => e.sourceSimId);
    const allParentIds = [...Array.from(parents.keys()), ...lockedParentsForChild];
    const pairingGroupId = makePairingGroupId(allParentIds);

    for (const [parentId, type] of parents.entries()) {
      derived.push({
        id: `ext:parent:${parentId}->${childId}`,
        sourceSimId: parentId,
        targetSimId: childId,
        type,
        pairingGroupId,
        isLocked: false,
        visibility: "public",
        isExtracted: true,
      });
    }
  }

  // Preserve previously extracted edges touching purged_from_save ancestors when not superseded
  const emittedParentPairs = new Set<string>();
  const emittedPartnerPairs = new Set<string>();
  for (const e of derived) {
    if (isParentEdgeType(e.type)) {
      emittedParentPairs.add(`${e.sourceSimId}->${e.targetSimId}`);
    } else if (isPartnerEdgeType(e.type)) {
      emittedPartnerPairs.add(pairKey(e.sourceSimId, e.targetSimId));
    }
  }

  for (const e of existingEdges) {
    if (e.isLocked || !e.isExtracted) continue;
    if (!validIds.has(e.sourceSimId) || !validIds.has(e.targetSimId)) continue;
    const src = save.sims[e.sourceSimId];
    const tgt = save.sims[e.targetSimId];
    if (src?.status !== "purged_from_save" && tgt?.status !== "purged_from_save") continue;

    if (isParentEdgeType(e.type)) {
      const k = `${e.sourceSimId}->${e.targetSimId}`;
      if (emittedParentPairs.has(k)) continue;
      emittedParentPairs.add(k);
      derived.push(e);
    } else if (isPartnerEdgeType(e.type)) {
      const k = pairKey(e.sourceSimId, e.targetSimId);
      if (emittedPartnerPairs.has(k)) continue;
      emittedPartnerPairs.add(k);
      derived.push(e);
    }
  }

  return derived;
}

export function computeFamilyGroups(
  simsInput: Iterable<ExtractedSim> | Record<string, ExtractedSim>,
): string[][] {
  const simsMap = new Map<string, ExtractedSim>();
  if (Symbol.iterator in simsInput) {
    for (const sim of simsInput as Iterable<ExtractedSim>) {
      simsMap.set(sim.simId, sim);
    }
  } else {
    for (const [sid, sim] of Object.entries(simsInput)) {
      simsMap.set(sid, sim);
    }
  }

  const parent = new Map<string, string>();
  const rank = new Map<string, number>();

  const ensure = (x: string) => {
    if (!parent.has(x)) {
      parent.set(x, x);
      rank.set(x, 0);
    }
  };
  const find = (x: string): string => {
    let cur = x;
    while (parent.get(cur) !== cur) {
      const p = parent.get(cur)!;
      parent.set(cur, parent.get(p)!);
      cur = p;
    }
    return cur;
  };
  const union = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra === rb) return;
    const rankA = rank.get(ra) ?? 0;
    const rankB = rank.get(rb) ?? 0;
    if (rankA < rankB) parent.set(ra, rb);
    else if (rankA > rankB) parent.set(rb, ra);
    else {
      parent.set(rb, ra);
      rank.set(ra, rankA + 1);
    }
  };

  for (const [sid, sim] of simsMap.entries()) {
    if (sim.species !== null) continue; // Keep pets out of genealogy family groups
    ensure(sid);
  }

  for (const [sid, sim] of simsMap.entries()) {
    if (sim.species !== null) continue;
    for (const g of sim.genealogy) {
      if (!DIRECT_GENEALOGY_TYPES.has(g.relationType)) continue;
      const other = simsMap.get(g.relatedSimId);
      if (!other || other.species !== null) continue;
      ensure(g.relatedSimId);
      union(sid, g.relatedSimId);
    }
    for (const r of sim.relationships) {
      if (!r.decodedBits.some((b) => FAMILY_REL_BITS.has(b))) continue;
      const other = simsMap.get(r.targetId);
      if (!other || other.species !== null) continue;
      ensure(r.targetId);
      union(sid, r.targetId);
    }
  }

  const groupsByRoot = new Map<string, string[]>();
  for (const sid of parent.keys()) {
    const root = find(sid);
    const list = groupsByRoot.get(root) ?? [];
    list.push(sid);
    groupsByRoot.set(root, list);
  }

  const groups: string[][] = [];
  for (const members of groupsByRoot.values()) {
    if (members.length > 1) {
      members.sort();
      groups.push(members);
    }
  }
  // Sort largest dynasties first so familyGroups[0] is always the main tree
  groups.sort((a, b) => b.length - a.length);
  return groups;
}

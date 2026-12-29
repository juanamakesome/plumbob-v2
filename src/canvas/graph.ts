// Derives canonical RelationshipEdge records with explicit pairingGroupId
// from an ExtractedSave, while preserving user-locked / manual edges.

import { isParentEdgeType, makePairingGroupId } from "@/model/helpers";
import type { ExtractedSave, RelationshipEdge, RelationshipEdgeType } from "@/model/types";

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

  return derived;
}

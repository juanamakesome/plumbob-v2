// Deterministic Pairing-Group Hub layout engine for Plumbob Lineage v2.
// - Separates multi-partner children via virtual pairing hubs
// - Minimizes edge crossings with a 3-pass barycenter sweep
// - Packs multi-household / multi-dynasty views into a clean 2D cluster grid

import { isParentEdgeType, isPartnerEdgeType, makePairingGroupId } from "@/model/helpers";
import type { ExtractedSave, ExtractedSim, RelationshipEdge } from "@/model/types";

export const CARD_WIDTH = 216;
export const CARD_HEIGHT = 104;
const SIBLING_GAP = 36;
const PARTNER_GAP = 44;
const UNIT_GAP = 84;
const GENERATION_GAP = 172;
const HUB_DROP_Y = 58;
const CANVAS_PAD_X = 96;
const CANVAS_PAD_Y = 84;
const CLUSTER_PAD_X = 36;
const CLUSTER_PAD_TOP = 54;
const CLUSTER_PAD_BOTTOM = 36;
const CLUSTER_GAP = 56;
const MAX_SHELF_WIDTH = 2600;

export interface LayoutFilters {
  familyGroupIndex: number | "all";
  householdId?: string | null;
  hideMcccAutonomous: boolean;
  hideNpc: boolean;
  hidePets?: boolean;
  hideCulledStubs?: boolean;
  hideSpoilers: boolean;
  showSecretLore: boolean;
  focusSimId: string | null;
  collapsedSimIds: ReadonlySet<string>;
}

export interface LayoutNode {
  simId: string;
  sim: ExtractedSim;
  generation: number;
  x: number;
  y: number;
  cx: number;
  cy: number;
  hiddenDescendantCount: number;
  isCollapsed: boolean;
  isFocused: boolean;
}

export interface LayoutHub {
  id: string;
  parentIds: string[];
  childIds: string[];
  generation: number;
  x: number;
  y: number;
  partnerEdge: RelationshipEdge | null;
}

export interface LayoutEdgePath {
  id: string;
  edge: RelationshipEdge;
  kind: "partner" | "parent_to_hub" | "hub_to_child" | "direct_parent" | "other";
  path: string;
  label?: string;
}

export interface LayoutRebirthArc {
  id: string;
  fromSimId: string;
  toSimId: string;
  path: string;
}

export interface LayoutCluster {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  simCount: number;
  generationCount: number;
}

export interface LayoutResult {
  nodes: LayoutNode[];
  nodeMap: Map<string, LayoutNode>;
  hubs: LayoutHub[];
  edges: LayoutEdgePath[];
  rebirthArcs: LayoutRebirthArc[];
  clusters: LayoutCluster[];
  width: number;
  height: number;
  totalVisibleSims: number;
  generationCount: number;
}

function edgeIsVisible(edge: RelationshipEdge, filters: LayoutFilters): boolean {
  if (filters.hideSpoilers && edge.visibility === "hidden_spoiler") return false;
  if (!filters.showSecretLore && edge.visibility === "secret_in_lore") return false;
  return true;
}

function collectFocusSet(
  focusSimId: string,
  validIds: Set<string>,
  parentEdges: RelationshipEdge[],
  partnerEdges: RelationshipEdge[],
): Set<string> {
  const focus = new Set<string>([focusSimId]);
  if (!validIds.has(focusSimId)) return focus;

  const parentsOf = new Map<string, string[]>();
  const childrenOf = new Map<string, string[]>();
  for (const e of parentEdges) {
    if (!validIds.has(e.sourceSimId) || !validIds.has(e.targetSimId)) continue;
    const p = parentsOf.get(e.targetSimId) ?? [];
    p.push(e.sourceSimId);
    parentsOf.set(e.targetSimId, p);
    const c = childrenOf.get(e.sourceSimId) ?? [];
    c.push(e.targetSimId);
    childrenOf.set(e.sourceSimId, c);
  }

  const upQueue = [focusSimId];
  while (upQueue.length > 0) {
    const cur = upQueue.pop()!;
    for (const pid of parentsOf.get(cur) ?? []) {
      if (!focus.has(pid)) {
        focus.add(pid);
        upQueue.push(pid);
      }
    }
  }

  const downQueue = [focusSimId];
  while (downQueue.length > 0) {
    const cur = downQueue.pop()!;
    for (const cid of childrenOf.get(cur) ?? []) {
      if (!focus.has(cid)) {
        focus.add(cid);
        downQueue.push(cid);
      }
    }
  }

  for (const pid of parentsOf.get(focusSimId) ?? []) {
    for (const sib of childrenOf.get(pid) ?? []) {
      focus.add(sib);
    }
  }

  for (const pe of partnerEdges) {
    if (focus.has(pe.sourceSimId) && validIds.has(pe.targetSimId)) focus.add(pe.targetSimId);
    if (focus.has(pe.targetSimId) && validIds.has(pe.sourceSimId)) focus.add(pe.sourceSimId);
  }

  return focus;
}

function computeDescendants(rootId: string, childrenOf: Map<string, string[]>): Set<string> {
  const desc = new Set<string>();
  const stack = [...(childrenOf.get(rootId) ?? [])];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    if (desc.has(cur) || cur === rootId) continue;
    desc.add(cur);
    for (const nxt of childrenOf.get(cur) ?? []) {
      if (!desc.has(nxt)) stack.push(nxt);
    }
  }
  return desc;
}

interface SubLayout {
  label: string;
  simIds: string[];
  nodes: LayoutNode[];
  hubs: LayoutHub[];
  edges: LayoutEdgePath[];
  width: number;
  height: number;
  generationCount: number;
}

function labelForComponent(ids: string[], save: ExtractedSave): string {
  const hhCounts = new Map<string, number>();
  const lastCounts = new Map<string, number>();
  for (const id of ids) {
    const sim = save.sims[id];
    if (!sim) continue;
    const hh = sim.householdName?.trim();
    if (hh && hh !== "Archived") hhCounts.set(hh, (hhCounts.get(hh) ?? 0) + 1);
    const ln = sim.lastName?.trim();
    if (ln && ln !== "Ancestor") lastCounts.set(ln, (lastCounts.get(ln) ?? 0) + 1);
  }

  let bestLast = "";
  let bestLastCount = 0;
  for (const [ln, c] of lastCounts.entries()) {
    if (c > bestLastCount) {
      bestLastCount = c;
      bestLast = ln;
    }
  }
  if (bestLastCount >= 2) return `${bestLast} Family`;

  let bestHh = "";
  let bestHhCount = 0;
  for (const [hh, c] of hhCounts.entries()) {
    if (c > bestHhCount) {
      bestHhCount = c;
      bestHh = hh;
    }
  }
  if (bestHh) return bestHh;
  return save.sims[ids[0]!]?.name ?? "Household";
}

function layoutSingleComponent(
  compIds: Set<string>,
  save: ExtractedSave,
  allParentEdges: RelationshipEdge[],
  allPartnerEdges: RelationshipEdge[],
  allOtherEdges: RelationshipEdge[],
  hiddenDescendantCounts: Map<string, number>,
  filters: LayoutFilters,
  originX: number,
  originY: number,
): SubLayout {
  const activeParentEdges = allParentEdges.filter(
    (e) =>
      e.sourceSimId !== e.targetSimId &&
      compIds.has(e.sourceSimId) &&
      compIds.has(e.targetSimId),
  );
  const activePartnerEdges = allPartnerEdges.filter(
    (e) =>
      e.sourceSimId !== e.targetSimId &&
      compIds.has(e.sourceSimId) &&
      compIds.has(e.targetSimId),
  );
  const activeOtherEdges = allOtherEdges.filter(
    (e) =>
      e.sourceSimId !== e.targetSimId &&
      compIds.has(e.sourceSimId) &&
      compIds.has(e.targetSimId),
  );

  const parentsOf = new Map<string, string[]>();
  const childrenOf = new Map<string, string[]>();
  for (const e of activeParentEdges) {
    const p = parentsOf.get(e.targetSimId) ?? [];
    if (!p.includes(e.sourceSimId)) p.push(e.sourceSimId);
    parentsOf.set(e.targetSimId, p);

    const c = childrenOf.get(e.sourceSimId) ?? [];
    if (!c.includes(e.targetSimId)) c.push(e.targetSimId);
    childrenOf.set(e.sourceSimId, c);
  }

  const generation = new Map<string, number>();
  for (const id of compIds) generation.set(id, 0);

  const maxIters = Math.min(compIds.size + 4, 24);
  for (let iter = 0; iter < maxIters; iter++) {
    let changed = false;
    for (const e of activeParentEdges) {
      const pGen = generation.get(e.sourceSimId) ?? 0;
      const cGen = generation.get(e.targetSimId) ?? 0;
      if (cGen < pGen + 1) {
        generation.set(e.targetSimId, pGen + 1);
        changed = true;
      }
    }
    for (const pe of activePartnerEdges) {
      const ga = generation.get(pe.sourceSimId) ?? 0;
      const gb = generation.get(pe.targetSimId) ?? 0;
      if (ga !== gb) {
        const aHasParents = (parentsOf.get(pe.sourceSimId)?.length ?? 0) > 0;
        const bHasParents = (parentsOf.get(pe.targetSimId)?.length ?? 0) > 0;
        if (!aHasParents && bHasParents && ga < gb) {
          generation.set(pe.sourceSimId, gb);
          changed = true;
        } else if (!bHasParents && aHasParents && gb < ga) {
          generation.set(pe.targetSimId, ga);
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  let minGen = Infinity;
  let maxGen = 0;
  for (const g of generation.values()) {
    if (g < minGen) minGen = g;
    if (g > maxGen) maxGen = g;
  }
  if (minGen > 0 && Number.isFinite(minGen)) {
    for (const [id, g] of generation.entries()) {
      generation.set(id, g - minGen);
    }
    maxGen -= minGen;
  }

  // Pairing hubs
  const partnerEdgeLookup = new Map<string, RelationshipEdge>();
  for (const pe of activePartnerEdges) {
    const key =
      pe.sourceSimId < pe.targetSimId
        ? `${pe.sourceSimId}|${pe.targetSimId}`
        : `${pe.targetSimId}|${pe.sourceSimId}`;
    partnerEdgeLookup.set(key, pe);
  }

  const hubMap = new Map<
    string,
    { id: string; parentIds: string[]; childIds: string[]; partnerEdge: RelationshipEdge | null }
  >();

  for (const id of compIds) {
    const pids = parentsOf.get(id);
    if (!pids || pids.length === 0) continue;
    const sortedParents = [...pids].sort();
    const edgeForChild = activeParentEdges.find((e) => e.targetSimId === id && e.pairingGroupId);
    const hubId = edgeForChild?.pairingGroupId ?? makePairingGroupId(sortedParents);

    let hub = hubMap.get(hubId);
    if (!hub) {
      let partnerEdge: RelationshipEdge | null = null;
      if (sortedParents.length === 2) {
        const key = `${sortedParents[0]}|${sortedParents[1]}`;
        partnerEdge = partnerEdgeLookup.get(key) ?? null;
      }
      hub = { id: hubId, parentIds: sortedParents, childIds: [], partnerEdge };
      hubMap.set(hubId, hub);
    } else {
      for (const p of sortedParents) {
        if (!hub.parentIds.includes(p)) hub.parentIds.push(p);
      }
    }
    hub.childIds.push(id);
  }

  const rows = new Map<number, string[]>();
  for (const id of compIds) {
    const g = generation.get(id) ?? 0;
    const row = rows.get(g) ?? [];
    row.push(id);
    rows.set(g, row);
  }

  const sameGenPartners = new Map<string, string[]>();
  const addPartnerAdj = (a: string, b: string) => {
    if ((generation.get(a) ?? 0) !== (generation.get(b) ?? 0)) return;
    const la = sameGenPartners.get(a) ?? [];
    if (!la.includes(b)) la.push(b);
    sameGenPartners.set(a, la);
    const lb = sameGenPartners.get(b) ?? [];
    if (!lb.includes(a)) lb.push(a);
    sameGenPartners.set(b, lb);
  };
  for (const pe of activePartnerEdges) addPartnerAdj(pe.sourceSimId, pe.targetSimId);
  for (const hub of hubMap.values()) {
    if (hub.parentIds.length === 2) addPartnerAdj(hub.parentIds[0]!, hub.parentIds[1]!);
  }

  const nodeX = new Map<string, number>();
  const nodeY = new Map<string, number>();

  const rowChains = new Map<number, string[][]>();
  for (let g = 0; g <= maxGen; g++) {
    const rowIds = rows.get(g) ?? [];
    const visited = new Set<string>();
    const chains: string[][] = [];
    const sortedRow = [...rowIds].sort((a, b) =>
      (save.sims[a]?.name ?? "").localeCompare(save.sims[b]?.name ?? ""),
    );

    for (const id of sortedRow) {
      if (visited.has(id)) continue;
      const comp: string[] = [];
      const q = [id];
      visited.add(id);
      while (q.length > 0) {
        const cur = q.shift()!;
        comp.push(cur);
        for (const p of sameGenPartners.get(cur) ?? []) {
          if (!visited.has(p) && rowIds.includes(p)) {
            visited.add(p);
            q.push(p);
          }
        }
      }
      let ordered = comp;
      if (comp.length >= 3) {
        const center = [...comp].sort(
          (a, b) => (sameGenPartners.get(b)?.length ?? 0) - (sameGenPartners.get(a)?.length ?? 0),
        )[0]!;
        const others = comp.filter((x) => x !== center);
        const left = others.slice(0, Math.ceil(others.length / 2));
        const right = others.slice(Math.ceil(others.length / 2));
        ordered = [...left, center, ...right];
      }
      chains.push(ordered);
    }
    rowChains.set(g, chains);
  }

  const placeRow = (
    g: number,
    barycenterFn: (simId: string) => number | null,
    pullTowardIdeal: boolean,
  ) => {
    const chains = rowChains.get(g) ?? [];
    if (chains.length === 0) return;

    const scored = chains.map((members, origIdx) => {
      const vals = members
        .map((m) => barycenterFn(m))
        .filter((v): v is number => v !== null && Number.isFinite(v));
      const sortKey =
        vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : Number.POSITIVE_INFINITY;
      return { members, sortKey, origIdx };
    });

    scored.sort((a, b) => {
      if (a.sortKey !== b.sortKey) return a.sortKey - b.sortKey;
      return a.origIdx - b.origIdx;
    });

    rowChains.set(
      g,
      scored.map((s) => s.members),
    );

    let cursorX = 0;
    const y = g * (CARD_HEIGHT + GENERATION_GAP);
    for (const item of scored) {
      const chainWidth =
        item.members.length * CARD_WIDTH + Math.max(0, item.members.length - 1) * PARTNER_GAP;
      let startX = cursorX;
      if (pullTowardIdeal && Number.isFinite(item.sortKey)) {
        const idealStart = item.sortKey - chainWidth / 2;
        if (idealStart > cursorX) startX = idealStart;
      }
      for (let i = 0; i < item.members.length; i++) {
        const mId = item.members[i]!;
        nodeX.set(mId, startX + i * (CARD_WIDTH + PARTNER_GAP));
        nodeY.set(mId, y);
      }
      cursorX = startX + chainWidth + (item.members.length > 1 ? UNIT_GAP : SIBLING_GAP + 20);
    }
  };

  const parentBarycenter = (id: string): number | null => {
    const pids = (parentsOf.get(id) ?? []).filter((p) => nodeX.has(p));
    if (pids.length === 0) return null;
    return pids.reduce((s, p) => s + (nodeX.get(p)! + CARD_WIDTH / 2), 0) / pids.length;
  };

  const childBarycenter = (id: string): number | null => {
    const cids = (childrenOf.get(id) ?? []).filter((c) => nodeX.has(c));
    if (cids.length === 0) return null;
    return cids.reduce((s, c) => s + (nodeX.get(c)! + CARD_WIDTH / 2), 0) / cids.length;
  };

  for (let g = 0; g <= maxGen; g++) placeRow(g, parentBarycenter, false);
  for (let g = maxGen - 1; g >= 0; g--) placeRow(g, childBarycenter, false);
  for (let g = 0; g <= maxGen; g++) placeRow(g, g === 0 ? childBarycenter : parentBarycenter, true);

  let maxLocalX = 0;
  let maxLocalY = 0;
  const nodes: LayoutNode[] = [];
  const localNodeMap = new Map<string, LayoutNode>();

  for (const id of compIds) {
    const sim = save.sims[id]!;
    const lx = nodeX.get(id) ?? 0;
    const ly = nodeY.get(id) ?? 0;
    if (lx + CARD_WIDTH > maxLocalX) maxLocalX = lx + CARD_WIDTH;
    if (ly + CARD_HEIGHT > maxLocalY) maxLocalY = ly + CARD_HEIGHT;

    const x = originX + lx;
    const y = originY + ly;
    const node: LayoutNode = {
      simId: id,
      sim,
      generation: generation.get(id) ?? 0,
      x,
      y,
      cx: x + CARD_WIDTH / 2,
      cy: y + CARD_HEIGHT / 2,
      hiddenDescendantCount: hiddenDescendantCounts.get(id) ?? 0,
      isCollapsed: filters.collapsedSimIds.has(id),
      isFocused: filters.focusSimId === id,
    };
    nodes.push(node);
    localNodeMap.set(id, node);
  }

  const hubs: LayoutHub[] = [];
  const edgePaths: LayoutEdgePath[] = [];

  for (const pe of activePartnerEdges) {
    const a = localNodeMap.get(pe.sourceSimId);
    const b = localNodeMap.get(pe.targetSimId);
    if (!a || !b) continue;
    const [left, right] = a.cx <= b.cx ? [a, b] : [b, a];
    let path: string;
    if (Math.abs(left.cy - right.cy) < 4) {
      path = `M ${left.x + CARD_WIDTH} ${left.cy} L ${right.x} ${right.cy}`;
    } else {
      const midX = (left.cx + right.cx) / 2;
      path = `M ${left.cx} ${left.cy} C ${midX} ${left.cy}, ${midX} ${right.cy}, ${right.cx} ${right.cy}`;
    }
    edgePaths.push({ id: `partner:${pe.id}`, edge: pe, kind: "partner", path });
  }

  for (const hubData of hubMap.values()) {
    const parentNodes = hubData.parentIds
      .map((pid) => localNodeMap.get(pid))
      .filter((n): n is LayoutNode => Boolean(n));
    const childNodes = hubData.childIds
      .map((cid) => localNodeMap.get(cid))
      .filter((n): n is LayoutNode => Boolean(n));
    if (parentNodes.length === 0 || childNodes.length === 0) continue;

    const avgParentX = parentNodes.reduce((s, n) => s + n.cx, 0) / parentNodes.length;
    const maxParentBottomY = Math.max(...parentNodes.map((n) => n.y + CARD_HEIGHT));
    const hubGen = Math.max(...parentNodes.map((n) => n.generation));
    const hubY = maxParentBottomY + HUB_DROP_Y;

    const hub: LayoutHub = {
      id: hubData.id,
      parentIds: hubData.parentIds,
      childIds: hubData.childIds,
      generation: hubGen,
      x: avgParentX,
      y: hubY,
      partnerEdge: hubData.partnerEdge,
    };
    hubs.push(hub);

    for (const pNode of parentNodes) {
      const repEdge =
        activeParentEdges.find(
          (e) => e.sourceSimId === pNode.simId && hubData.childIds.includes(e.targetSimId),
        ) ?? activeParentEdges[0]!;
      const startY = pNode.y + CARD_HEIGHT;
      const midY = startY + (hubY - startY) * 0.55;
      edgePaths.push({
        id: `p2h:${hub.id}:${pNode.simId}`,
        edge: repEdge,
        kind: "parent_to_hub",
        path: `M ${pNode.cx} ${startY} C ${pNode.cx} ${midY}, ${hub.x} ${midY}, ${hub.x} ${hub.y}`,
      });
    }

    for (const cNode of childNodes) {
      const childEdge =
        activeParentEdges.find(
          (e) => e.targetSimId === cNode.simId && hubData.parentIds.includes(e.sourceSimId),
        ) ?? activeParentEdges[0]!;
      const endY = cNode.y;
      const midY = hub.y + (endY - hub.y) * 0.48;
      edgePaths.push({
        id: `h2c:${hub.id}:${cNode.simId}`,
        edge: childEdge,
        kind: "hub_to_child",
        path: `M ${hub.x} ${hub.y} C ${hub.x} ${midY}, ${cNode.cx} ${midY}, ${cNode.cx} ${endY}`,
      });
    }
  }

  for (const oe of activeOtherEdges) {
    const a = localNodeMap.get(oe.sourceSimId);
    const b = localNodeMap.get(oe.targetSimId);
    if (!a || !b) continue;
    const midX = (a.cx + b.cx) / 2;
    const midY = Math.min(a.cy, b.cy) - 42;
    edgePaths.push({
      id: `other:${oe.id}`,
      edge: oe,
      kind: "other",
      path: `M ${a.cx} ${a.y} Q ${midX} ${midY} ${b.cx} ${b.y}`,
    });
  }

  const idsArr = Array.from(compIds);
  return {
    label: labelForComponent(idsArr, save),
    simIds: idsArr,
    nodes,
    hubs,
    edges: edgePaths,
    width: Math.max(CARD_WIDTH, maxLocalX),
    height: Math.max(CARD_HEIGHT, maxLocalY),
    generationCount: maxGen + 1,
  };
}

export function computeTreeLayout(
  save: ExtractedSave,
  allEdges: RelationshipEdge[],
  filters: LayoutFilters,
): LayoutResult {
  // 1. Base candidate set from household or family group selection
  let candidateIds: Set<string>;
  if (filters.householdId && save.households[filters.householdId]) {
    const hhMembers = save.households[filters.householdId]!.members.filter((m) => Boolean(save.sims[m]));
    candidateIds = new Set(hhMembers);
    // Include any family groups that contain members of this household
    for (const fg of save.familyGroups) {
      if (fg.some((id) => candidateIds.has(id))) {
        for (const id of fg) candidateIds.add(id);
      }
    }
  } else if (
    filters.familyGroupIndex !== "all" &&
    save.familyGroups[filters.familyGroupIndex]
  ) {
    candidateIds = new Set(save.familyGroups[filters.familyGroupIndex]!);
  } else {
    candidateIds = new Set(Object.keys(save.sims));
  }

  const filteredIds = new Set<string>();
  for (const id of candidateIds) {
    const sim = save.sims[id];
    if (!sim) continue;
    if (id === filters.focusSimId) {
      filteredIds.add(id);
      continue;
    }
    if (filters.hideMcccAutonomous && sim.branchSource === "mccc_autonomous") continue;
    if (filters.hideNpc && sim.householdClassification === "npc") continue;
    if (filters.hidePets && sim.species !== null) continue;
    if (filters.hideCulledStubs && sim.status === "purged_from_save" && sim.name === "Culled Ancestor") {
      continue;
    }
    filteredIds.add(id);
  }

  const visibleEdgesAll = allEdges.filter(
    (e) =>
      edgeIsVisible(e, filters) &&
      filteredIds.has(e.sourceSimId) &&
      filteredIds.has(e.targetSimId),
  );
  const parentEdgesAll = visibleEdgesAll.filter((e) => isParentEdgeType(e.type));
  const partnerEdgesAll = visibleEdgesAll.filter((e) => isPartnerEdgeType(e.type));
  const otherEdgesAll = visibleEdgesAll.filter(
    (e) => !isParentEdgeType(e.type) && !isPartnerEdgeType(e.type),
  );

  let activeIds = filteredIds;
  if (filters.focusSimId && filteredIds.has(filters.focusSimId)) {
    activeIds = collectFocusSet(filters.focusSimId, filteredIds, parentEdgesAll, partnerEdgesAll);
  }

  const childrenOfAll = new Map<string, string[]>();
  for (const e of parentEdgesAll) {
    if (!activeIds.has(e.sourceSimId) || !activeIds.has(e.targetSimId)) continue;
    const arr = childrenOfAll.get(e.sourceSimId) ?? [];
    arr.push(e.targetSimId);
    childrenOfAll.set(e.sourceSimId, arr);
  }

  const hiddenByCollapse = new Set<string>();
  const hiddenDescendantCounts = new Map<string, number>();
  for (const collapsedId of filters.collapsedSimIds) {
    if (!activeIds.has(collapsedId)) continue;
    const desc = computeDescendants(collapsedId, childrenOfAll);
    hiddenDescendantCounts.set(collapsedId, desc.size);
    for (const d of desc) {
      if (d !== filters.focusSimId) hiddenByCollapse.add(d);
    }
  }

  const visibleIds = new Set<string>();
  for (const id of activeIds) {
    if (!hiddenByCollapse.has(id)) visibleIds.add(id);
  }

  if (visibleIds.size === 0) {
    return {
      nodes: [],
      nodeMap: new Map(),
      hubs: [],
      edges: [],
      rebirthArcs: [],
      clusters: [],
      width: 800,
      height: 500,
      totalVisibleSims: 0,
      generationCount: 0,
    };
  }

  // 2. Partition visibleIds into connected components (edge-connected + household fallback for edge-less sims)
  const adj = new Map<string, Set<string>>();
  for (const id of visibleIds) adj.set(id, new Set());
  for (const e of visibleEdgesAll) {
    if (visibleIds.has(e.sourceSimId) && visibleIds.has(e.targetSimId)) {
      adj.get(e.sourceSimId)!.add(e.targetSimId);
      adj.get(e.targetSimId)!.add(e.sourceSimId);
    }
  }
  // Group completely unlinked sims who share a household (e.g. Partihaus roommates) into one cluster
  const edgelessByHh = new Map<string, string[]>();
  for (const id of visibleIds) {
    if (adj.get(id)!.size === 0) {
      const hhId = save.sims[id]?.householdId;
      if (hhId) {
        const arr = edgelessByHh.get(hhId) ?? [];
        arr.push(id);
        edgelessByHh.set(hhId, arr);
      }
    }
  }
  for (const members of edgelessByHh.values()) {
    for (let i = 1; i < members.length; i++) {
      adj.get(members[0]!)!.add(members[i]!);
      adj.get(members[i]!)!.add(members[0]!);
    }
  }

  const visitedComp = new Set<string>();
  const components: Set<string>[] = [];
  for (const id of visibleIds) {
    if (visitedComp.has(id)) continue;
    const comp = new Set<string>();
    const q = [id];
    visitedComp.add(id);
    while (q.length > 0) {
      const cur = q.shift()!;
      comp.add(cur);
      for (const nxt of adj.get(cur) ?? []) {
        if (!visitedComp.has(nxt)) {
          visitedComp.add(nxt);
          q.push(nxt);
        }
      }
    }
    components.push(comp);
  }

  // Sort largest connected dynasties first
  components.sort((a, b) => b.size - a.size);

  const allNodes: LayoutNode[] = [];
  const nodeMap = new Map<string, LayoutNode>();
  const allHubs: LayoutHub[] = [];
  const allEdgePaths: LayoutEdgePath[] = [];
  const clusters: LayoutCluster[] = [];
  let maxGenCount = 1;
  let totalWidth = 0;
  let totalHeight = 0;

  if (components.length === 1) {
    const sub = layoutSingleComponent(
      components[0]!,
      save,
      parentEdgesAll,
      partnerEdgesAll,
      otherEdgesAll,
      hiddenDescendantCounts,
      filters,
      CANVAS_PAD_X,
      CANVAS_PAD_Y,
    );
    allNodes.push(...sub.nodes);
    for (const n of sub.nodes) nodeMap.set(n.simId, n);
    allHubs.push(...sub.hubs);
    allEdgePaths.push(...sub.edges);
    maxGenCount = sub.generationCount;
    totalWidth = sub.width + CANVAS_PAD_X * 2;
    totalHeight = sub.height + CANVAS_PAD_Y * 2;
  } else {
    // Multi-cluster 2D shelf packing!
    // First measure each component at (0, 0), then pack onto shelves <= MAX_SHELF_WIDTH
    const measured = components.map((comp) => ({
      comp,
      sub: layoutSingleComponent(
        comp,
        save,
        parentEdgesAll,
        partnerEdgesAll,
        otherEdgesAll,
        hiddenDescendantCounts,
        filters,
        0,
        0,
      ),
    }));

    let shelfX = CANVAS_PAD_X;
    let shelfY = CANVAS_PAD_Y;
    let shelfRowHeight = 0;

    for (let idx = 0; idx < measured.length; idx++) {
      const { comp, sub: probe } = measured[idx]!;
      const boxW = probe.width + CLUSTER_PAD_X * 2;
      const boxH = probe.height + CLUSTER_PAD_TOP + CLUSTER_PAD_BOTTOM;

      if (shelfX > CANVAS_PAD_X && shelfX + boxW > MAX_SHELF_WIDTH) {
        shelfX = CANVAS_PAD_X;
        shelfY += shelfRowHeight + CLUSTER_GAP;
        shelfRowHeight = 0;
      }

      const placed = layoutSingleComponent(
        comp,
        save,
        parentEdgesAll,
        partnerEdgesAll,
        otherEdgesAll,
        hiddenDescendantCounts,
        filters,
        shelfX + CLUSTER_PAD_X,
        shelfY + CLUSTER_PAD_TOP,
      );

      allNodes.push(...placed.nodes);
      for (const n of placed.nodes) nodeMap.set(n.simId, n);
      allHubs.push(...placed.hubs);
      allEdgePaths.push(...placed.edges);
      if (placed.generationCount > maxGenCount) maxGenCount = placed.generationCount;

      clusters.push({
        id: `cluster:${idx}`,
        label: placed.label,
        x: shelfX,
        y: shelfY,
        width: boxW,
        height: boxH,
        simCount: placed.nodes.length,
        generationCount: placed.generationCount,
      });

      if (shelfX + boxW > totalWidth) totalWidth = shelfX + boxW;
      if (shelfY + boxH > totalHeight) totalHeight = shelfY + boxH;
      if (boxH > shelfRowHeight) shelfRowHeight = boxH;
      shelfX += boxW + CLUSTER_GAP;
    }

    totalWidth += CANVAS_PAD_X;
    totalHeight += CANVAS_PAD_Y;
  }

  // Rebirth arcs across all visible nodes
  const rebirthArcs: LayoutRebirthArc[] = [];
  const seenRebirth = new Set<string>();
  for (const node of allNodes) {
    const nextId = node.sim.rebirthNextSimId;
    if (!nextId || nextId === node.simId) continue;
    const target = nodeMap.get(nextId);
    if (!target) continue;
    const key = `${node.simId}->${nextId}`;
    if (seenRebirth.has(key)) continue;
    seenRebirth.add(key);

    const ctrlX = Math.max(node.cx, target.cx) + 120;
    const ctrlY = (node.cy + target.cy) / 2;
    rebirthArcs.push({
      id: `rebirth:${key}`,
      fromSimId: node.simId,
      toSimId: nextId,
      path: `M ${node.x + CARD_WIDTH} ${node.cy} Q ${ctrlX} ${ctrlY} ${target.x + CARD_WIDTH} ${target.cy}`,
    });
  }

  return {
    nodes: allNodes,
    nodeMap,
    hubs: allHubs,
    edges: allEdgePaths,
    rebirthArcs,
    clusters,
    width: Math.max(960, totalWidth),
    height: Math.max(600, totalHeight),
    totalVisibleSims: allNodes.length,
    generationCount: maxGenCount,
  };
}

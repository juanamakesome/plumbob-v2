// Deterministic Pairing-Group Hub layout engine for Plumbob Lineage v2.
// Solves multi-partner clumping by giving each partner pairing its own virtual hub
// and positioning children directly beneath their specific pairing hub.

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

export interface LayoutFilters {
  familyGroupIndex: number | "all";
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
  x: number; // left
  y: number; // top
  cx: number; // center x
  cy: number; // center y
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

export interface LayoutResult {
  nodes: LayoutNode[];
  nodeMap: Map<string, LayoutNode>;
  hubs: LayoutHub[];
  edges: LayoutEdgePath[];
  rebirthArcs: LayoutRebirthArc[];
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

  // Walk ancestors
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

  // Walk descendants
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

  // Include siblings of focus sim
  for (const pid of parentsOf.get(focusSimId) ?? []) {
    for (const sib of childrenOf.get(pid) ?? []) {
      focus.add(sib);
    }
  }

  // Include partners of anyone in the focus set
  for (const pe of partnerEdges) {
    if (focus.has(pe.sourceSimId) && validIds.has(pe.targetSimId)) focus.add(pe.targetSimId);
    if (focus.has(pe.targetSimId) && validIds.has(pe.sourceSimId)) focus.add(pe.sourceSimId);
  }

  return focus;
}

function computeDescendants(
  rootId: string,
  childrenOf: Map<string, string[]>,
): Set<string> {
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

export function computeTreeLayout(
  save: ExtractedSave,
  allEdges: RelationshipEdge[],
  filters: LayoutFilters,
): LayoutResult {
  // 1. Base candidate set from family group selection
  let candidateIds: Set<string>;
  if (
    filters.familyGroupIndex !== "all" &&
    save.familyGroups[filters.familyGroupIndex]
  ) {
    candidateIds = new Set(save.familyGroups[filters.familyGroupIndex]!);
  } else {
    candidateIds = new Set(Object.keys(save.sims));
  }

  // Apply branch & NPC filters (keep focusSimId even if filtered)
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

  // Apply focus filter if active
  let activeIds = filteredIds;
  if (filters.focusSimId && filteredIds.has(filters.focusSimId)) {
    activeIds = collectFocusSet(filters.focusSimId, filteredIds, parentEdgesAll, partnerEdgesAll);
  }

  // Build adjacency for collapse calculation
  const childrenOfAll = new Map<string, string[]>();
  for (const e of parentEdgesAll) {
    if (!activeIds.has(e.sourceSimId) || !activeIds.has(e.targetSimId)) continue;
    const arr = childrenOfAll.get(e.sourceSimId) ?? [];
    arr.push(e.targetSimId);
    childrenOfAll.set(e.sourceSimId, arr);
  }

  // Compute collapsed descendants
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
      width: 800,
      height: 500,
      totalVisibleSims: 0,
      generationCount: 0,
    };
  }

  const activeParentEdges = parentEdgesAll.filter(
    (e) => visibleIds.has(e.sourceSimId) && visibleIds.has(e.targetSimId),
  );
  const activePartnerEdges = partnerEdgesAll.filter(
    (e) => visibleIds.has(e.sourceSimId) && visibleIds.has(e.targetSimId),
  );
  const activeOtherEdges = visibleEdgesAll.filter(
    (e) =>
      !isParentEdgeType(e.type) &&
      !isPartnerEdgeType(e.type) &&
      visibleIds.has(e.sourceSimId) &&
      visibleIds.has(e.targetSimId),
  );

  // 2. Generation assignment (longest-path from roots + partner row alignment)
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
  for (const id of visibleIds) generation.set(id, 0);

  // Relax parent->child constraints (bounded iterations for cycle safety)
  const maxIters = Math.min(visibleIds.size + 4, 24);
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
    // Align partners to the same generation when one has no parents (married-in spouse)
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

  // Normalize min generation to 0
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

  // 3. Build pairing groups (virtual hubs) for every distinct parent combination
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

  // Group children by their explicit pairingGroupId (computed from their visible parents)
  for (const id of visibleIds) {
    const pids = parentsOf.get(id);
    if (!pids || pids.length === 0) continue;
    const sortedParents = [...pids].sort();
    // Respect custom pairingGroupId if present on edges, else derive deterministically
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

  // 4. Order each generation row so partners sit adjacent (multi-partner: Partner A - Sim - Partner B)
  // and children are ordered by their parents' average X position.
  const rows = new Map<number, string[]>();
  for (const id of visibleIds) {
    const g = generation.get(id) ?? 0;
    const row = rows.get(g) ?? [];
    row.push(id);
    rows.set(g, row);
  }

  // Build partner adjacency within the same generation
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
  for (const pe of activePartnerEdges) {
    addPartnerAdj(pe.sourceSimId, pe.targetSimId);
  }
  for (const hub of hubMap.values()) {
    if (hub.parentIds.length === 2) {
      addPartnerAdj(hub.parentIds[0]!, hub.parentIds[1]!);
    }
  }

  const nodeX = new Map<string, number>();
  const nodeY = new Map<string, number>();

  // Build partner-chains per generation once so we can sweep top-down & bottom-up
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

    let cursorX = CANVAS_PAD_X;
    const y = CANVAS_PAD_Y + g * (CARD_HEIGHT + GENERATION_GAP);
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

  // Pass 1: Initial top-down placement
  for (let g = 0; g <= maxGen; g++) {
    placeRow(g, parentBarycenter, false);
  }
  // Pass 2: Bottom-up barycenter sweep (pulls intermarried parent families adjacent)
  for (let g = maxGen - 1; g >= 0; g--) {
    placeRow(g, childBarycenter, false);
  }
  // Pass 3: Final top-down alignment with ideal centering
  for (let g = 0; g <= maxGen; g++) {
    placeRow(g, g === 0 ? childBarycenter : parentBarycenter, true);
  }

  // 5. Center rows horizontally relative to widest row if Gen 0 is narrower than descendants
  let maxX = 0;
  let maxY = 0;
  for (const id of visibleIds) {
    const x = (nodeX.get(id) ?? 0) + CARD_WIDTH;
    const y = (nodeY.get(id) ?? 0) + CARD_HEIGHT;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }

  // Build final LayoutNode list
  const nodes: LayoutNode[] = [];
  const nodeMap = new Map<string, LayoutNode>();
  for (const id of visibleIds) {
    const sim = save.sims[id]!;
    const x = nodeX.get(id) ?? CANVAS_PAD_X;
    const y = nodeY.get(id) ?? CANVAS_PAD_Y;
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
    nodeMap.set(id, node);
  }

  // 6. Position virtual Pairing Hubs and route SVG edges
  const hubs: LayoutHub[] = [];
  const edgePaths: LayoutEdgePath[] = [];

  // Partner bars (horizontal between partners)
  for (const pe of activePartnerEdges) {
    const a = nodeMap.get(pe.sourceSimId);
    const b = nodeMap.get(pe.targetSimId);
    if (!a || !b) continue;
    const [left, right] = a.cx <= b.cx ? [a, b] : [b, a];
    let path: string;
    if (Math.abs(left.cy - right.cy) < 4) {
      path = `M ${left.x + CARD_WIDTH} ${left.cy} L ${right.x} ${right.cy}`;
    } else {
      const midX = (left.cx + right.cx) / 2;
      path = `M ${left.cx} ${left.cy} C ${midX} ${left.cy}, ${midX} ${right.cy}, ${right.cx} ${right.cy}`;
    }
    edgePaths.push({
      id: `partner:${pe.id}`,
      edge: pe,
      kind: "partner",
      path,
    });
  }

  // Hubs + Parent -> Hub -> Child orthogonal curves
  for (const hubData of hubMap.values()) {
    const parentNodes = hubData.parentIds
      .map((pid) => nodeMap.get(pid))
      .filter((n): n is LayoutNode => Boolean(n));
    const childNodes = hubData.childIds
      .map((cid) => nodeMap.get(cid))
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

    // Parent -> Hub lines
    for (const pNode of parentNodes) {
      const repEdge =
        activeParentEdges.find(
          (e) => e.sourceSimId === pNode.simId && hubData.childIds.includes(e.targetSimId),
        ) ?? activeParentEdges[0]!;
      const startY = pNode.y + CARD_HEIGHT;
      const midY = startY + (hubY - startY) * 0.55;
      const path = `M ${pNode.cx} ${startY} C ${pNode.cx} ${midY}, ${hub.x} ${midY}, ${hub.x} ${hub.y}`;
      edgePaths.push({
        id: `p2h:${hub.id}:${pNode.simId}`,
        edge: repEdge,
        kind: "parent_to_hub",
        path,
      });
    }

    // Hub -> Child lines
    for (const cNode of childNodes) {
      const childEdge =
        activeParentEdges.find(
          (e) => e.targetSimId === cNode.simId && hubData.parentIds.includes(e.sourceSimId),
        ) ?? activeParentEdges[0]!;
      const endY = cNode.y;
      const midY = hub.y + (endY - hub.y) * 0.48;
      const path = `M ${hub.x} ${hub.y} C ${hub.x} ${midY}, ${cNode.cx} ${midY}, ${cNode.cx} ${endY}`;
      edgePaths.push({
        id: `h2c:${hub.id}:${cNode.simId}`,
        edge: childEdge,
        kind: "hub_to_child",
        path,
      });
    }
  }

  // Other edges (mentor, custom sibling)
  for (const oe of activeOtherEdges) {
    const a = nodeMap.get(oe.sourceSimId);
    const b = nodeMap.get(oe.targetSimId);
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

  // 7. Life & Death Rebirth arcs (gold dashed curves linking previous -> reborn life)
  const rebirthArcs: LayoutRebirthArc[] = [];
  const seenRebirth = new Set<string>();
  for (const node of nodes) {
    const nextId = node.sim.rebirthNextSimId;
    if (!nextId) continue;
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
    nodes,
    nodeMap,
    hubs,
    edges: edgePaths,
    rebirthArcs,
    width: Math.max(960, maxX + CANVAS_PAD_X),
    height: Math.max(600, maxY + CANVAS_PAD_Y),
    totalVisibleSims: nodes.length,
    generationCount: maxGen + 1,
  };
}

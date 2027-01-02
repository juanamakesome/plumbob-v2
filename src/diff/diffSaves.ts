// Save-to-save diff engine ("Since You Last Played" Chronicle).
// Compares a previous ExtractedSave + RelationshipEdge[] snapshot against
// a newly imported save to detect births, deaths, marriages, household moves,
// occult transformations, age-ups, and EA culling archival.

import { formatAgeLabel, isCulledPlaceholderStub, isPartnerEdgeType } from "@/model/helpers";
import type {
  ExtractedSave,
  ExtractedSim,
  RelationshipEdge,
  TimelineEvent,
} from "@/model/types";

export interface SaveDiffSummary {
  births: number;
  deaths: number;
  marriages: number;
  moves: number;
  occultChanges: number;
  ageUps: number;
  culledArchived: number;
  total: number;
}

export interface SaveDiffResult {
  events: TimelineEvent[];
  summary: SaveDiffSummary;
}

const AGE_RANK: Record<number, number> = {
  1: 0, // Baby
  128: 1, // Infant
  2: 2, // Toddler
  4: 3, // Child
  8: 4, // Teen
  16: 5, // Young Adult
  32: 6, // Adult
  64: 7, // Elder
};

function isDeceasedLike(sim: ExtractedSim): boolean {
  return (
    sim.death !== null ||
    sim.status === "deceased_archived" ||
    sim.status === "ghost_playable"
  );
}

function makeEventId(prefix: string, key: string, ts: number): string {
  return `diff:${prefix}:${key}:${ts}`;
}

function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function diffSaves(
  prevSave: ExtractedSave,
  prevEdges: RelationshipEdge[],
  nextSave: ExtractedSave,
  nextEdges: RelationshipEdge[],
  nowIso: string = new Date().toISOString(),
): SaveDiffResult {
  const events: TimelineEvent[] = [];
  const ts = Date.parse(nowIso) || Date.now();
  const inGameDate = nextSave.timestamp ?? null;

  const summary: SaveDiffSummary = {
    births: 0,
    deaths: 0,
    marriages: 0,
    moves: 0,
    occultChanges: 0,
    ageUps: 0,
    culledArchived: 0,
    total: 0,
  };

  // Index parent->child edges in nextSave for richer birth descriptions
  const parentsOfChild = new Map<string, string[]>();
  for (const edge of nextEdges) {
    if (
      edge.type === "biological_parent" ||
      edge.type === "adoptive_parent" ||
      edge.type === "surrogate" ||
      edge.type === "alien_abduction"
    ) {
      const list = parentsOfChild.get(edge.targetSimId) ?? [];
      if (!list.includes(edge.sourceSimId)) list.push(edge.sourceSimId);
      parentsOfChild.set(edge.targetSimId, list);
    }
  }

  // 1. Detect births / new Sims
  for (const [simId, nextSim] of Object.entries(nextSave.sims)) {
    if (prevSave.sims[simId]) continue;
    // Skip placeholder culled stubs that didn't exist before
    if (nextSim.status === "purged_from_save" || nextSim.status === "offscreen_ancestor") {
      continue;
    }

    const parentIds = parentsOfChild.get(simId) ?? [];
    const parentNames = parentIds
      .map((pid) => nextSave.sims[pid]?.name)
      .filter((n): n is string => Boolean(n));

    const isYoung =
      nextSim.age !== null && (nextSim.age === 1 || nextSim.age === 128 || nextSim.age === 2);

    const title = isYoung
      ? `${nextSim.name} was born`
      : `${nextSim.name} joined the lineage`;

    const descParts: string[] = [];
    if (parentNames.length > 0) {
      descParts.push(`Parents: ${parentNames.join(" & ")}.`);
    }
    if (nextSim.householdName) {
      descParts.push(`Household: ${nextSim.householdName}.`);
    }
    if (nextSim.occult) {
      descParts.push(`Occult: ${nextSim.occult}.`);
    }

    summary.births++;
    events.push({
      id: makeEventId("birth", simId, ts),
      title,
      description: descParts.join(" ") || "Appeared in the latest save snapshot.",
      inGameDate,
      generationNumber: null,
      taggedSimIds: [simId, ...parentIds],
      kind: "birth",
      createdAt: nowIso,
    });
  }

  // 2. Detect EA culling (Sim existed before, vanished or became a placeholder stub in nextSave)
  for (const [simId, prevSim] of Object.entries(prevSave.sims)) {
    const nextSim = nextSave.sims[simId];
    if (nextSim && !isCulledPlaceholderStub(nextSim)) continue;
    if (
      prevSim.status === "purged_from_save" ||
      prevSim.status === "offscreen_ancestor" ||
      isCulledPlaceholderStub(prevSim) ||
      simId.startsWith("manual:")
    ) {
      continue; // already archived earlier or manually authored
    }

    summary.culledArchived++;
    events.push({
      id: makeEventId("cull", simId, ts),
      title: `${prevSim.name} archived (EA culling)`,
      description:
        "This Sim disappeared from the .save file (likely culled by the game). Plumbob Lineage preserved their card and family links in your archive.",
      inGameDate,
      generationNumber: null,
      taggedSimIds: [simId],
      kind: "culling",
      createdAt: nowIso,
    });
  }

  // 3. Per-Sim transitions: deaths, age-ups, household moves, occult changes
  for (const [simId, prevSim] of Object.entries(prevSave.sims)) {
    const nextSim = nextSave.sims[simId];
    if (!nextSim || isCulledPlaceholderStub(nextSim)) continue;

    // 3a. Death
    if (!isDeceasedLike(prevSim) && isDeceasedLike(nextSim)) {
      summary.deaths++;
      const statusNote =
        nextSim.status === "ghost_playable"
          ? "Now a playable ghost."
          : "Archived as deceased in the family tree.";
      events.push({
        id: makeEventId("death", simId, ts),
        title: `${nextSim.name} passed away`,
        description: statusNote,
        inGameDate,
        generationNumber: null,
        taggedSimIds: [simId],
        kind: "death",
        createdAt: nowIso,
      });
    }

    // 3b. Age-up
    if (
      prevSim.age !== null &&
      nextSim.age !== null &&
      prevSim.age !== nextSim.age
    ) {
      const prevRank = AGE_RANK[prevSim.age];
      const nextRank = AGE_RANK[nextSim.age];
      if (prevRank !== undefined && nextRank !== undefined && nextRank > prevRank) {
        summary.ageUps++;
        events.push({
          id: makeEventId("age", simId, ts),
          title: `${nextSim.name} aged up to ${formatAgeLabel(nextSim.age)}`,
          description: `Transitioned from ${formatAgeLabel(prevSim.age)} to ${formatAgeLabel(nextSim.age)}.`,
          inGameDate,
          generationNumber: null,
          taggedSimIds: [simId],
          kind: "milestone",
          createdAt: nowIso,
        });
      }
    }

    // 3c. Household / world move (only when both prev and next have a real household)
    if (
      prevSim.householdId &&
      nextSim.householdId &&
      prevSim.householdId !== nextSim.householdId
    ) {
      summary.moves++;
      const fromName = prevSim.householdName ?? "previous household";
      const toName = nextSim.householdName ?? "new household";
      const worldNote =
        nextSim.worldName && nextSim.worldName !== prevSim.worldName
          ? ` (${nextSim.worldName})`
          : "";
      events.push({
        id: makeEventId("move", simId, ts),
        title: `${nextSim.name} moved to ${toName}`,
        description: `Moved from ${fromName} to ${toName}${worldNote}.`,
        inGameDate,
        generationNumber: null,
        taggedSimIds: [simId],
        kind: "move",
        createdAt: nowIso,
      });
    }

    // 3d. Occult transformation
    if (prevSim.occult !== nextSim.occult && nextSim.occult) {
      summary.occultChanges++;
      const fromLabel = prevSim.occult ?? "Human";
      events.push({
        id: makeEventId("occult", simId, ts),
        title: `${nextSim.name} became a ${nextSim.occult}`,
        description: `Occult status changed from ${fromLabel} to ${nextSim.occult}.`,
        inGameDate,
        generationNumber: null,
        taggedSimIds: [simId],
        kind: "occult",
        createdAt: nowIso,
      });
    }
  }

  // 4. New marriages / partnerships
  const prevPartnerTypes = new Map<string, Set<string>>();
  for (const e of prevEdges) {
    if (!isPartnerEdgeType(e.type)) continue;
    const key = pairKey(e.sourceSimId, e.targetSimId);
    const set = prevPartnerTypes.get(key) ?? new Set<string>();
    set.add(e.type);
    prevPartnerTypes.set(key, set);
  }

  const seenNewPairs = new Set<string>();
  for (const e of nextEdges) {
    if (e.type !== "spouse" && e.type !== "partner" && e.type !== "affair") continue;
    const key = pairKey(e.sourceSimId, e.targetSimId);
    if (seenNewPairs.has(key)) continue;

    const prevTypes = prevPartnerTypes.get(key);
    if (prevTypes?.has(e.type)) continue;
    // Don't double-report if they were already spouses and now also tagged partner
    if (e.type === "partner" && prevTypes?.has("spouse")) continue;

    seenNewPairs.add(key);
    const simA = nextSave.sims[e.sourceSimId];
    const simB = nextSave.sims[e.targetSimId];
    if (!simA || !simB) continue;

    summary.marriages++;
    const isMarriage = e.type === "spouse";
    const isAffair = e.type === "affair";
    events.push({
      id: makeEventId(e.type, key, ts),
      title: isMarriage
        ? `${simA.name} & ${simB.name} got married`
        : isAffair
          ? `New affair: ${simA.name} & ${simB.name}`
          : `${simA.name} & ${simB.name} became partners`,
      description: isMarriage
        ? "Detected a new spouse link in the latest save."
        : isAffair
          ? "Recorded a new affair relationship."
          : "Detected a new romantic partnership in the latest save.",
      inGameDate,
      generationNumber: null,
      taggedSimIds: [e.sourceSimId, e.targetSimId],
      kind: isAffair ? "affair" : "marriage",
      createdAt: nowIso,
    });
  }

  summary.total = events.length;
  return { events, summary };
}

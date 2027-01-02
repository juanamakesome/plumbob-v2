import { describe, expect, it } from "vitest";
import { createDefaultChallengeProgress } from "@/companion/challenges";
import { extractSlotIdFromFileName, slotIdsMatch } from "@/companion/folderWatch";
import { extractSaveSlotId } from "@/parser/extract";
import { pickRandomHeir, rollChaosPrompt, rollRandomTraits } from "@/companion/rng";
import { createDemoWorkspace } from "@/data/demo-dynasty";
import { diffSaves } from "@/diff/diffSaves";
import type { ExtractedSave, ExtractedSim, RelationshipEdge } from "@/model/types";
import { parseWorkspaceJson, serializeWorkspaceJson } from "@/storage/export";

function makeSim(overrides: Partial<ExtractedSim> & { simId: string; name: string }): ExtractedSim {
  const [firstName = overrides.name, ...rest] = overrides.name.split(" ");
  return {
    firstName,
    lastName: rest.join(" "),
    age: 16,
    gender: 4096,
    householdId: "hh_1",
    householdName: "Goth",
    householdClassification: "active",
    worldId: 1,
    worldName: "Willow Creek",
    genealogy: [],
    relationships: [],
    traits: [],
    skills: [],
    career: null,
    aspiration: null,
    death: null,
    occult: null,
    species: "Human",
    status: "active",
    branchSource: "played_household",
    lineageBadges: [],
    rebirthPrevSimId: null,
    rebirthNextSimId: null,
    customTraits: [],
    ...overrides,
  };
}

function makeSave(sims: ExtractedSim[]): ExtractedSave {
  const map: Record<string, ExtractedSim> = {};
  for (const s of sims) map[s.simId] = s;
  return {
    saveFile: "Slot_00000002.save",
    saveSlotId: "2",
    slotName: "Test Legacy",
    timestamp: "2026-12-28T20:00:00Z",
    simCount: sims.length,
    totalSimCount: sims.length,
    householdCount: 1,
    playedHouseholdCount: 1,
    neighborhoodCount: 1,
    zoneCount: 1,
    simsWithGenealogy: sims.length,
    totalRelations: 0,
    familyGroupCount: 1,
    filtered: false,
    sims: map,
    households: {},
    familyGroups: [sims.map((s) => s.simId)],
    worlds: {},
  };
}

describe("Slice 3: Save-to-save diff engine", () => {
  it("detects births, deaths, marriages, moves, occult changes, age-ups, and EA culling", () => {
    const prevSave = makeSave([
      makeSim({ simId: "s1", name: "Bella Goth", age: 16, householdId: "hh_1", householdName: "Goth" }),
      makeSim({ simId: "s2", name: "Mortimer Goth", age: 32, householdId: "hh_1", householdName: "Goth" }),
      makeSim({ simId: "s3", name: "Cassandra Goth", age: 8, householdId: "hh_1", householdName: "Goth" }),
      makeSim({ simId: "s4", name: "Culled Cousin", age: 16, householdId: "hh_2", householdName: "Cousins" }),
    ]);
    const prevEdges: RelationshipEdge[] = [];

    const nextSave = makeSave([
      makeSim({ simId: "s1", name: "Bella Goth", age: 16, occult: "vampire", householdId: "hh_1", householdName: "Goth" }),
      makeSim({
        simId: "s2",
        name: "Mortimer Goth",
        age: 32,
        status: "deceased_archived",
        death: { deathType: 1, deathTime: "12345" },
        householdId: "hh_1",
        householdName: "Goth",
      }),
      makeSim({
        simId: "s3",
        name: "Cassandra Goth",
        age: 16, // aged up Teen -> Young Adult
        householdId: "hh_3", // moved household
        householdName: "San Myshuno Loft",
        worldName: "San Myshuno",
      }),
      makeSim({
        simId: "s5",
        name: "Alexander Goth",
        age: 1, // Baby -> born!
        householdId: "hh_1",
        householdName: "Goth",
      }),
    ]);

    const nextEdges: RelationshipEdge[] = [
      {
        id: "e1",
        sourceSimId: "s1",
        targetSimId: "s2",
        type: "spouse",
        pairingGroupId: "pair:s1+s2",
        isLocked: false,
        visibility: "public",
        isExtracted: true,
      },
      {
        id: "e2",
        sourceSimId: "s1",
        targetSimId: "s5",
        type: "biological_parent",
        pairingGroupId: "pair:s1+s2",
        isLocked: false,
        visibility: "public",
        isExtracted: true,
      },
    ];

    const diff = diffSaves(prevSave, prevEdges, nextSave, nextEdges, "2026-12-28T21:00:00Z");

    expect(diff.summary.births).toBe(1);
    expect(diff.summary.deaths).toBe(1);
    expect(diff.summary.marriages).toBe(1);
    expect(diff.summary.moves).toBe(1);
    expect(diff.summary.occultChanges).toBe(1);
    expect(diff.summary.ageUps).toBe(1);
    expect(diff.summary.culledArchived).toBe(1);
    expect(diff.summary.total).toBe(7);

    const birthEvent = diff.events.find((e) => e.kind === "birth");
    expect(birthEvent?.title).toBe("Alexander Goth was born");
    expect(birthEvent?.description).toContain("Bella Goth");

    const cullEvent = diff.events.find((e) => e.kind === "culling");
    expect(cullEvent?.title).toContain("Culled Cousin");
  });
});

describe("Slice 3: Companion RNG & Folder Watch helpers", () => {
  it("never rolls conflicting traits", () => {
    for (let i = 0; i < 100; i++) {
      const rolled = rollRandomTraits(3);
      expect(rolled).toHaveLength(3);
      const groups = rolled.map((t) => t.conflictGroup).filter(Boolean);
      expect(new Set(groups).size).toBe(groups.length);
    }
  });

  it("picks living human heirs and respects household filter", () => {
    const sims = [
      makeSim({ simId: "pet", name: "Smokey", species: "Dog", householdId: "hh_1" }),
      makeSim({ simId: "dead", name: "Ghost", status: "deceased_archived", householdId: "hh_1" }),
      makeSim({ simId: "a", name: "Alice", householdId: "hh_1" }),
      makeSim({ simId: "b", name: "Bob", householdId: "hh_2" }),
    ];

    const heirHh1 = pickRandomHeir(sims, { householdId: "hh_1" });
    expect(heirHh1?.simId).toBe("a");

    const chaos = rollChaosPrompt();
    expect(chaos.length).toBeGreaterThan(10);
  });

  it("parses Slot_*.save filenames cleanly and matches extractSaveSlotId", () => {
    expect(extractSlotIdFromFileName("Slot_00000015.save")).toBe("00000015");
    expect(extractSlotIdFromFileName("Slot_00000015.save")).toBe(
      extractSaveSlotId("Slot_00000015.save"),
    );
    expect(slotIdsMatch("00000015", "21")).toBe(true);
    expect(slotIdsMatch("00000015", "00000015")).toBe(true);
    expect(extractSlotIdFromFileName("Slot_00000015.save.ver0")).toBeNull();
    expect(extractSlotIdFromFileName("random.txt")).toBeNull();
  });

  it("preserves challengeProgress in JSON backup round-trip", () => {
    const demo = createDemoWorkspace();
    demo.challengeProgress = {
      ...createDefaultChallengeProgress("not-so-berry"),
      completedGoalIds: ["nsb-1", "nsb-2"],
      customGoals: [{ id: "cg-1", label: "Build a crypt", completed: true }],
    };

    const json = serializeWorkspaceJson(demo);
    const restored = parseWorkspaceJson(json);
    expect(restored.challengeProgress?.rulesetId).toBe("not-so-berry");
    expect(restored.challengeProgress?.completedGoalIds).toEqual(["nsb-1", "nsb-2"]);
    expect(restored.challengeProgress?.customGoals).toHaveLength(1);
  });
});

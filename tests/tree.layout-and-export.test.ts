import { describe, expect, it } from "vitest";
import { deriveEdgesFromSave } from "@/canvas/graph";
import { computeTreeLayout, type LayoutFilters } from "@/canvas/layout";
import { createDemoWorkspace } from "@/data/demo-dynasty";
import { createBlankWorkspaceData } from "@/model/helpers";
import { useLineageStore } from "@/model/store";
import {
  exportWorkspaceGedcom,
  parseWorkspaceJson,
  serializeWorkspaceJson,
} from "@/storage/export";
import { sniffImageMime } from "@/storage/portraits";

const BASE_FILTERS: LayoutFilters = {
  familyGroupIndex: 0,
  hideMcccAutonomous: false,
  hideNpc: false,
  hideSpoilers: false,
  showSecretLore: true,
  focusSimId: null,
  collapsedSimIds: new Set(),
};

describe("Pairing-group layout engine", () => {
  it("separates multi-partner children into distinct pairing hubs", () => {
    const demo = createDemoWorkspace();
    const layout = computeTreeLayout(demo.save, demo.edges, BASE_FILTERS);

    expect(layout.totalVisibleSims).toBe(11);
    expect(layout.generationCount).toBe(4);

    // Rowan has two distinct pairing hubs: Nalani (Kaia, Lyra) and Morgyn (Vesper)
    const rowanHubs = layout.hubs.filter((h) => h.parentIds.includes("demo_rowan"));
    expect(rowanHubs).toHaveLength(2);

    const nalaniHub = rowanHubs.find((h) => h.parentIds.includes("demo_nalani"));
    const morgynHub = rowanHubs.find((h) => h.parentIds.includes("demo_morgyn"));
    expect(nalaniHub?.childIds.sort()).toEqual(["demo_kaia", "demo_lyra"]);
    expect(morgynHub?.childIds).toEqual(["demo_vesper"]);
    expect(nalaniHub!.x).not.toBe(morgynHub!.x);
  });

  it("renders Life & Death rebirth arcs", () => {
    const demo = createDemoWorkspace();
    const layout = computeTreeLayout(demo.save, demo.edges, BASE_FILTERS);
    expect(layout.rebirthArcs).toHaveLength(1);
    expect(layout.rebirthArcs[0]?.fromSimId).toBe("demo_elara");
    expect(layout.rebirthArcs[0]?.toSimId).toBe("demo_lyra");
  });

  it("filters to each played household's members when householdId is selected", () => {
    const demo = createDemoWorkspace();

    const ravencroft = computeTreeLayout(demo.save, demo.edges, {
      ...BASE_FILTERS,
      householdId: "hh_ravencroft",
    });
    expect(ravencroft.nodes.map((n) => n.simId).sort()).toEqual([
      "demo_caleb",
      "demo_elara",
      "demo_kaia",
      "demo_lyra",
      "demo_nalani",
      "demo_rowan",
    ]);

    const sages = computeTreeLayout(demo.save, demo.edges, {
      ...BASE_FILTERS,
      householdId: "hh_sages",
    });
    expect(sages.nodes.map((n) => n.simId).sort()).toEqual(["demo_morgyn", "demo_vesper"]);

    const silas = computeTreeLayout(demo.save, demo.edges, {
      ...BASE_FILTERS,
      householdId: "hh_silas",
    });
    expect(silas.nodes.map((n) => n.simId).sort()).toEqual(["demo_milo", "demo_silas"]);
  });

  it("filters out MCCC autonomous branches when toggled", () => {
    const demo = createDemoWorkspace();
    const layout = computeTreeLayout(demo.save, demo.edges, {
      ...BASE_FILTERS,
      hideMcccAutonomous: true,
    });
    expect(layout.nodeMap.has("demo_silas")).toBe(false);
    expect(layout.nodeMap.has("demo_milo")).toBe(false);
    expect(layout.nodeMap.has("demo_rowan")).toBe(true);
  });

  it("hides descendants and tracks count when collapsing a Sim", () => {
    const demo = createDemoWorkspace();
    const layout = computeTreeLayout(demo.save, demo.edges, {
      ...BASE_FILTERS,
      collapsedSimIds: new Set(["demo_rowan"]),
    });
    const rowan = layout.nodeMap.get("demo_rowan");
    expect(rowan?.isCollapsed).toBe(true);
    expect(rowan?.hiddenDescendantCount).toBe(3);
    expect(layout.nodeMap.has("demo_kaia")).toBe(false);
    expect(layout.nodeMap.has("demo_lyra")).toBe(false);
    expect(layout.nodeMap.has("demo_vesper")).toBe(false);
  });
});

describe("Edge derivation & lock preservation", () => {
  it("preserves user-locked edges when re-deriving from save", () => {
    const demo = createDemoWorkspace();
    const lockedAffair = demo.edges.find((e) => e.type === "affair")!;
    const rederived = deriveEdgesFromSave(demo.save, [lockedAffair]);
    expect(rederived.some((e) => e.id === lockedAffair.id && e.isLocked)).toBe(true);
  });
});

describe("Workspace JSON & GEDCOM export", () => {
  it("round-trips workspace JSON and strips __proto__ keys", () => {
    const demo = createDemoWorkspace();
    const json = serializeWorkspaceJson(demo);
    const poisoned = json.replace("{", '{"__proto__":{"polluted":true},');
    const restored = parseWorkspaceJson(poisoned);

    expect(restored.profile.id).toBe(demo.profile.id);
    expect(Object.keys(restored.save.sims)).toHaveLength(11);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("exports valid GEDCOM 5.5.1 with INDI and FAM records", () => {
    const demo = createDemoWorkspace();
    const ged = exportWorkspaceGedcom(demo);

    expect(ged).toContain("0 HEAD");
    expect(ged).toContain("2 VERS 5.5.1");
    expect(ged).toContain("1 NAME Elara /Ravencroft/");
    expect(ged).toContain("1 DEAT Y");
    expect(ged).toContain("1 MARR Y");
    expect(ged).toContain("0 TRLR");
  });

  it("rejects SVG data URLs in imported JSON backups and sniffs portrait magic bytes", () => {
    const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const jpgHeader = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const webpHeader = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    const svgBytes = new TextEncoder().encode("<svg onload=alert(1)></svg>");

    expect(sniffImageMime(pngHeader)).toBe("image/png");
    expect(sniffImageMime(jpgHeader)).toBe("image/jpeg");
    expect(sniffImageMime(webpHeader)).toBe("image/webp");
    expect(sniffImageMime(svgBytes)).toBeNull();

    const demo = createDemoWorkspace();
    demo.portraits = { demo_rowan: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=" };
    expect(() => parseWorkspaceJson(serializeWorkspaceJson(demo))).toThrow(/Invalid Plumbob v2 backup/);

    demo.portraits = { demo_rowan: "data:image/webp;base64,UklGRh4AAABXRUJQVlA4" };
    const restored = parseWorkspaceJson(serializeWorkspaceJson(demo));
    expect(restored.portraits?.demo_rowan).toBe("data:image/webp;base64,UklGRh4AAABXRUJQVlA4");
  });
});

describe("Blank canvas & manual tree builder", () => {
  it("round-trips a blank workspace through JSON, GEDCOM, and layout cleanly", () => {
    const blank = createBlankWorkspaceData("Goth Legacy");
    const layout = computeTreeLayout(blank.save, blank.edges, {
      ...BASE_FILTERS,
      familyGroupIndex: "all",
    });
    expect(layout.totalVisibleSims).toBe(0);
    expect(layout.nodes).toHaveLength(0);

    const restored = parseWorkspaceJson(serializeWorkspaceJson(blank));
    expect(restored.profile.name).toBe("Goth Legacy");
    expect(restored.profile.saveSlotId).toBe("MANUAL");
    expect(Object.keys(restored.save.sims)).toHaveLength(0);

    const ged = exportWorkspaceGedcom(blank);
    expect(ged).toContain("0 HEAD");
    expect(ged).toContain("0 TRLR");
  });

  it("wires partner, shared-hub child, second parent merge, and clean deletion", () => {
    const blank = createBlankWorkspaceData("Manual Test");
    useLineageStore.setState({
      workspace: blank,
      selectedSimId: null,
      focusSimId: null,
      filters: {
        familyGroupIndex: "all",
        householdId: null,
        hideMcccAutonomous: false,
        hideNpc: false,
        hidePets: true,
        hideCulledStubs: false,
        hideSpoilers: false,
        showSecretLore: true,
      },
    });

    const store = useLineageStore.getState();
    const bellaId = store.addSim({ name: "Bella Goth", age: 16, worldName: "Willow Creek" })!;
    expect(bellaId).toBeTruthy();

    // Add partner Mortimer
    const mortimerId = useLineageStore.getState().addRelativeSim({
      anchorSimId: bellaId,
      relation: "partner",
      name: "Mortimer Goth",
      edgeType: "spouse",
    })!;

    // Add child Cassandra with both parents -> shared Pairing Hub
    const cassandraId = useLineageStore.getState().addRelativeSim({
      anchorSimId: bellaId,
      relation: "child",
      name: "Cassandra Goth",
      parentSimIds: [bellaId, mortimerId],
    })!;

    // Add 2 parents to Bella -> second parent merges into same Pairing Hub & links spouses
    const jocastaId = useLineageStore.getState().addRelativeSim({
      anchorSimId: bellaId,
      relation: "parent",
      name: "Jocasta Bachelor",
    })!;
    const simisId = useLineageStore.getState().addRelativeSim({
      anchorSimId: bellaId,
      relation: "parent",
      name: "Simis Bachelor",
      linkParentsAsSpouses: true,
    })!;

    const ws = useLineageStore.getState().workspace!;
    expect(Object.keys(ws.save.sims)).toHaveLength(5);

    const layout = computeTreeLayout(ws.save, ws.edges, {
      ...BASE_FILTERS,
      familyGroupIndex: "all",
    });
    expect(layout.totalVisibleSims).toBe(5);
    expect(layout.generationCount).toBe(3);

    // Cassandra's hub has both Bella & Mortimer
    const cassHub = layout.hubs.find((h) => h.childIds.includes(cassandraId));
    expect(cassHub?.parentIds.sort()).toEqual([bellaId, mortimerId].sort());

    // Bella's hub merged both Jocasta & Simis
    const bellaHub = layout.hubs.find((h) => h.childIds.includes(bellaId));
    expect(bellaHub?.parentIds.sort()).toEqual([jocastaId, simisId].sort());

    // Rename workspace & delete Mortimer -> cleans up edges without dangling refs
    useLineageStore.getState().renameWorkspace("Goth Chronicle");
    useLineageStore.getState().updateSimNote(mortimerId, "Temp note");
    useLineageStore.getState().deleteSim(mortimerId);

    const after = useLineageStore.getState().workspace!;
    expect(after.profile.name).toBe("Goth Chronicle");
    expect(after.save.sims[mortimerId]).toBeUndefined();
    expect(after.notes[mortimerId]).toBeUndefined();
    expect(after.edges.some((e) => e.sourceSimId === mortimerId || e.targetSimId === mortimerId)).toBe(false);

    // Undo restores Mortimer, his note, and his edges; Redo removes him again
    expect(useLineageStore.getState().canUndo).toBe(true);
    useLineageStore.getState().undo();
    expect(useLineageStore.getState().workspace!.save.sims[mortimerId]?.name).toBe("Mortimer Goth");
    expect(useLineageStore.getState().canRedo).toBe(true);

    useLineageStore.getState().redo();
    expect(useLineageStore.getState().workspace!.save.sims[mortimerId]).toBeUndefined();
  });

  it("populates demo dynasty with skills, careers/aspirations, and household funds", () => {
    const demo = createDemoWorkspace();
    expect(demo.save.sims["demo_rowan"]?.skills.length).toBeGreaterThanOrEqual(3);
    expect(demo.save.sims["demo_elara"]?.career?.careerName).toBe("Author");
    expect(demo.save.households["hh_ravencroft"]?.funds).toBe("84250");
  });
});

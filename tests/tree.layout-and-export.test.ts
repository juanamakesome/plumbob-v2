import { describe, expect, it } from "vitest";
import { deriveEdgesFromSave } from "@/canvas/graph";
import { computeTreeLayout, type LayoutFilters } from "@/canvas/layout";
import { createDemoWorkspace } from "@/data/demo-dynasty";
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

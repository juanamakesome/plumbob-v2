import { describe, expect, it } from "vitest";
import { computeTreeLayout, type LayoutFilters } from "@/canvas/layout";
import { createDemoWorkspace } from "@/data/demo-dynasty";
import { sanitizeWorkspaceForPublicShare } from "@/shared/shareSanitizer";
import {
  exportWorkspaceGedcom,
  parseWorkspaceJson,
  serializeWorkspaceJson,
} from "@/storage/export";
import { sniffImageMime } from "@/storage/portraits";
import {
  isValidSlug,
  isValidWorkspaceId,
  sha256Hex,
  verifyCsrfOrigin,
} from "../functions/_lib/security";

const BASE_FILTERS: LayoutFilters = {
  familyGroupIndex: "all",
  householdId: null,
  hideMcccAutonomous: false,
  hideNpc: false,
  hidePets: true,
  hideCulledStubs: false,
  hideSpoilers: false,
  showSecretLore: true,
  focusSimId: null,
  collapsedSimIds: new Set(),
};

describe("JSON workspace import security", () => {
  it("round-trips a valid workspace cleanly", () => {
    const demo = createDemoWorkspace();
    const parsed = parseWorkspaceJson(serializeWorkspaceJson(demo));
    expect(parsed.profile.id).toBe(demo.profile.id);
    expect(Object.keys(parsed.save.sims).length).toBe(Object.keys(demo.save.sims).length);
  });

  it("strips __proto__, constructor, and prototype without polluting Object.prototype", () => {
    const demo = createDemoWorkspace();
    const raw = serializeWorkspaceJson(demo);
    const poisoned = raw.replace(
      '"notes": {',
      '"__proto__": {"polluted": true}, "constructor": {"x": 1}, "notes": {',
    );
    const parsed = parseWorkspaceJson(poisoned);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(parsed, "constructor")).toBe(false);
  });

  it("rejects deeply nested JSON DoS payloads (> 32 levels)", () => {
    const deep = `${'{"a":'.repeat(40)}1${"}".repeat(40)}`;
    expect(() => parseWorkspaceJson(deep)).toThrow(/nesting depth/);
  });

  it("rejects SVG, HTML, and malformed base64 portrait data URLs", () => {
    const demo = createDemoWorkspace();
    const withSvg = {
      ...demo,
      portraits: { demo_rowan: "data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+" },
    };
    expect(() => parseWorkspaceJson(JSON.stringify(withSvg))).toThrow(/Portrait/);

    const withBadBase64 = {
      ...demo,
      portraits: { demo_rowan: "data:image/webp;base64,<script>alert(1)</script>" },
    };
    expect(() => parseWorkspaceJson(JSON.stringify(withBadBase64))).toThrow(/Portrait/);
  });

  it("rejects malformed Sim records inside save.sims", () => {
    const demo = createDemoWorkspace();
    const broken = {
      ...demo,
      save: {
        ...demo.save,
        sims: { bad: { simId: 12345 } },
      },
    };
    expect(() => parseWorkspaceJson(JSON.stringify(broken))).toThrow(/Invalid Plumbob v2 backup/);
  });
});

describe("Portrait magic-byte sniffer", () => {
  it("blocks SVG, HTML, and truncated buffers", () => {
    expect(sniffImageMime(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(sniffImageMime(new TextEncoder().encode("<!DOCTYPE html><html>"))).toBeNull();
    expect(sniffImageMime(new Uint8Array([0x89, 0x50, 0x4e]))).toBeNull();
  });

  it("accepts valid PNG, JPEG, and WebP headers", () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const webp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
    ]);
    expect(sniffImageMime(png)).toBe("image/png");
    expect(sniffImageMime(jpg)).toBe("image/jpeg");
    expect(sniffImageMime(webp)).toBe("image/webp");
  });
});

describe("Spoiler-free public share sanitizer", () => {
  it("strips hidden_spoiler and secret_in_lore edges, raw relationships, notes, and secret affair events", () => {
    const demo = createDemoWorkspace();
    demo.save.saveFile = "C:\\Users\\Jenn\\Documents\\Electronic Arts\\The Sims 4\\saves\\Slot_00000021.save";
    demo.notes["demo_rowan"] = "Private plot twist note";
    demo.save.sims["demo_vesper"]!.genealogy.push({
      relatedSimId: "demo_rowan",
      relationType: "RELATIONSHIP_FATHER",
      relationTypeValue: 1,
    });
    demo.edges.push(
      {
        id: "edge_secret_affair",
        sourceSimId: "demo_rowan",
        targetSimId: "demo_elena",
        type: "affair",
        pairingGroupId: null,
        isLocked: true,
        visibility: "secret_in_lore",
        isExtracted: false,
      },
      {
        id: "edge_hidden_spoiler",
        sourceSimId: "demo_rowan",
        targetSimId: "demo_soren",
        type: "partner",
        pairingGroupId: null,
        isLocked: true,
        visibility: "hidden_spoiler",
        isExtracted: false,
      },
      {
        id: "edge_hidden_parent",
        sourceSimId: "demo_rowan",
        targetSimId: "demo_vesper",
        type: "biological_parent",
        pairingGroupId: null,
        isLocked: true,
        visibility: "hidden_spoiler",
        isExtracted: false,
      },
    );
    demo.events.unshift(
      {
        id: "ev_secret_affair",
        title: "Secret midnight affair",
        description: "Should not leak",
        inGameDate: null,
        generationNumber: 2,
        taggedSimIds: ["demo_rowan", "demo_elena"],
        kind: "affair",
        createdAt: new Date().toISOString(),
      },
      {
        id: "ev_secret_birth",
        title: "Vesper was born",
        description: "Parents: Rowan & Morgyn",
        inGameDate: null,
        generationNumber: 3,
        taggedSimIds: ["demo_vesper", "demo_rowan"],
        kind: "birth",
        createdAt: new Date().toISOString(),
      },
    );

    const sanitized = sanitizeWorkspaceForPublicShare(demo);

    expect(sanitized.save.saveFile).toBe("Slot_00000021.save");
    expect(
      sanitized.edges.some(
        (e) => e.visibility === "hidden_spoiler" || e.visibility === "secret_in_lore",
      ),
    ).toBe(false);
    expect(sanitized.notes).toEqual({});
    expect(sanitized.events.some((e) => e.id === "ev_secret_affair")).toBe(false);
    expect(sanitized.events.some((e) => e.id === "ev_secret_birth")).toBe(false);
    expect(
      sanitized.save.sims["demo_vesper"]!.genealogy.some(
        (g) => g.relatedSimId === "demo_rowan",
      ),
    ).toBe(false);
    for (const sim of Object.values(sanitized.save.sims)) {
      expect(sim.relationships).toEqual([]);
    }
    // Original workspace must remain untouched
    expect(demo.notes["demo_rowan"]).toBe("Private plot twist note");
    expect(demo.edges.some((e) => e.id === "edge_secret_affair")).toBe(true);
  });
});

describe("Layout engine edge cases", () => {
  it("handles empty workspaces without crashing", () => {
    const demo = createDemoWorkspace();
    demo.save.sims = {};
    demo.save.familyGroups = [];
    demo.edges = [];
    const layout = computeTreeLayout(demo.save, demo.edges, BASE_FILTERS);
    expect(layout.nodes).toHaveLength(0);
    expect(layout.totalVisibleSims).toBe(0);
  });

  it("handles parent-child cycles, self-loops, rebirth self-loops, and missing focus IDs safely", () => {
    const demo = createDemoWorkspace();
    const ids = Object.keys(demo.save.sims);
    const a = ids[0]!;
    const b = ids[1]!;

    // Inject self-loop + 2-cycle + self-rebirth
    demo.edges.push(
      {
        id: "self_parent",
        sourceSimId: a,
        targetSimId: a,
        type: "biological_parent",
        pairingGroupId: null,
        isLocked: true,
        visibility: "public",
        isExtracted: false,
      },
      {
        id: "cycle_ab",
        sourceSimId: a,
        targetSimId: b,
        type: "biological_parent",
        pairingGroupId: null,
        isLocked: true,
        visibility: "public",
        isExtracted: false,
      },
      {
        id: "cycle_ba",
        sourceSimId: b,
        targetSimId: a,
        type: "biological_parent",
        pairingGroupId: null,
        isLocked: true,
        visibility: "public",
        isExtracted: false,
      },
    );
    demo.save.sims[a]!.rebirthNextSimId = a;

    const layout = computeTreeLayout(demo.save, demo.edges, {
      ...BASE_FILTERS,
      focusSimId: "nonexistent_sim_id",
      collapsedSimIds: new Set(["nonexistent_sim_id"]),
    });

    for (const node of layout.nodes) {
      expect(Number.isFinite(node.x)).toBe(true);
      expect(Number.isFinite(node.y)).toBe(true);
    }
    expect(layout.rebirthArcs.some((r) => r.fromSimId === a && r.toSimId === a)).toBe(false);
  });
});

describe("GEDCOM injection hygiene", () => {
  it("strips newlines and control characters from Sim names and notes", () => {
    const demo = createDemoWorkspace();
    const firstId = Object.keys(demo.save.sims)[0]!;
    demo.save.sims[firstId]!.firstName = "Alice\n0 @I999@ INDI\r\n1 NAME Injected";
    demo.notes[firstId] = "Line 1\n0 TRLR\x00\x07Line 2";

    const ged = exportWorkspaceGedcom(demo);
    expect(ged).not.toContain("\n0 @I999@ INDI");
    expect(ged.match(/^0 TRLR$/gm)).toHaveLength(1);
  });
});

describe("Cloud backend security helpers", () => {
  it("hashes session tokens with SHA-256 hex", async () => {
    const h1 = await sha256Hex("secret-token-1");
    const h2 = await sha256Hex("secret-token-2");
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
    expect(h1).not.toBe(h2);
  });

  it("enforces same-origin CSRF checks on mutating requests", () => {
    const env = { APP_ORIGIN: "https://plumboblineage.com" };
    const goodReq = new Request("https://plumboblineage.com/api/shares", {
      method: "POST",
      headers: { origin: "https://plumboblineage.com" },
    });
    const evilReq = new Request("https://plumboblineage.com/api/shares", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    });
    const missingReq = new Request("https://plumboblineage.com/api/shares", {
      method: "POST",
    });

    expect(verifyCsrfOrigin(goodReq, env)).toBe(true);
    expect(verifyCsrfOrigin(evilReq, env)).toBe(false);
    expect(verifyCsrfOrigin(missingReq, env)).toBe(false);
  });

  it("validates share slugs and workspace IDs strictly", () => {
    expect(isValidSlug("Ab12_cd34-EF")).toBe(true);
    expect(isValidSlug("../etc")).toBe(false);
    expect(isValidSlug("short")).toBe(false);
    expect(isValidWorkspaceId("slot-00000021")).toBe(true);
    expect(isValidWorkspaceId("slot/../../x")).toBe(false);
  });
});

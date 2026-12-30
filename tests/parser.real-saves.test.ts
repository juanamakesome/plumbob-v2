import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { deriveEdgesFromSave } from "@/canvas/graph";
import { CARD_HEIGHT, CARD_WIDTH, computeTreeLayout, type LayoutNode } from "@/canvas/layout";
import { parseSaveFile } from "@/parser/extract";

const EA_SAVES_DIR = process.env.SIMS4_SAVES_DIR ?? "";

function findLocalSaves(dir: string): string[] {
  if (!dir || !fs.existsSync(dir)) return [];
  const found: string[] = [];
  const walk = (d: string) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name.endsWith(".save") && !entry.name.includes(".ver")) {
        found.push(full);
      }
    }
  };
  walk(dir);
  return found.sort();
}

function countOverlaps(nodes: LayoutNode[]): number {
  let overlaps = 0;
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i]!;
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j]!;
      const overlapX = a.x < b.x + CARD_WIDTH && a.x + CARD_WIDTH > b.x;
      const overlapY = a.y < b.y + CARD_HEIGHT && a.y + CARD_HEIGHT > b.y;
      if (overlapX && overlapY) overlaps++;
    }
  }
  return overlaps;
}

const localSaves = findLocalSaves(EA_SAVES_DIR);

describe.skipIf(localSaves.length === 0)("Real Sims 4 .save files parsing & layout stress test", () => {
  for (const savePath of localSaves) {
    const fileName = path.basename(savePath);
    it(`parses, derives edges, and lays out ${fileName} with zero card overlaps`, () => {
      const bytes = new Uint8Array(fs.readFileSync(savePath));
      const t0 = performance.now();
      const result = parseSaveFile(bytes, { fileName, importDepth: 2 });
      const parseMs = Math.round(performance.now() - t0);

      expect(result.totalSimCount).toBeGreaterThan(0);
      expect(result.simCount).toBeGreaterThan(0);
      expect(result.householdCount).toBeGreaterThan(0);
      expect(Object.keys(result.worlds).length).toBeGreaterThan(0);

      const t1 = performance.now();
      const edges = deriveEdgesFromSave(result);
      const deriveMs = Math.round(performance.now() - t1);

      const t2 = performance.now();
      const layoutAll = computeTreeLayout(result, edges, {
        familyGroupIndex: "all",
        hideMcccAutonomous: false,
        hideNpc: false,
        hideSpoilers: false,
        showSecretLore: true,
        focusSimId: null,
        collapsedSimIds: new Set(),
      });
      const layoutAllMs = Math.round(performance.now() - t2);

      const overlapsAll = countOverlaps(layoutAll.nodes);
      expect(overlapsAll).toBe(0);

      let groupSummary = "none";
      if (result.familyGroups.length > 0) {
        const layoutG0 = computeTreeLayout(result, edges, {
          familyGroupIndex: 0,
          hideMcccAutonomous: false,
          hideNpc: false,
          hideSpoilers: false,
          showSecretLore: true,
          focusSimId: null,
          collapsedSimIds: new Set(),
        });
        expect(countOverlaps(layoutG0.nodes)).toBe(0);
        groupSummary = `${layoutG0.totalVisibleSims} sims, ${layoutG0.generationCount} gens, ${layoutG0.hubs.length} hubs, ${Math.round(layoutG0.width)}x${Math.round(layoutG0.height)}px`;
      }

      const sims = Object.values(result.sims);
      const withNames = sims.filter((s) => s.name !== "Unknown Sim");
      expect(withNames.length).toBeGreaterThan(0);

      const withTraits = sims.filter((s) => s.traits.length > 0).length;
      const withSkills = sims.filter((s) => s.skills.length > 0).length;
      const withCareer = sims.filter((s) => s.career !== null).length;
      const withOccult = sims.filter((s) => s.occult !== null).length;
      const deceased = sims.filter((s) => s.death !== null).length;
      const spouseEdges = edges.filter((e) => e.type === "spouse" || e.type === "partner").length;
      const parentEdges = edges.filter(
        (e) => e.type === "biological_parent" || e.type === "adoptive_parent",
      ).length;

      // Multi-partner detection
      const partnersPerSim = new Map<string, Set<string>>();
      for (const h of layoutAll.hubs) {
        if (h.parentIds.length === 2) {
          const [a, b] = h.parentIds as [string, string];
          if (!partnersPerSim.has(a)) partnersPerSim.set(a, new Set());
          if (!partnersPerSim.has(b)) partnersPerSim.set(b, new Set());
          partnersPerSim.get(a)!.add(b);
          partnersPerSim.get(b)!.add(a);
        }
      }
      const multiPartnerSims = Array.from(partnersPerSim.values()).filter((s) => s.size > 1).length;

      console.log(
        [
          `[STRESS] ${fileName} (${(bytes.byteLength / (1024 * 1024)).toFixed(1)} MB)`,
          `  parse=${parseMs}ms | derive=${deriveMs}ms | layout(all)=${layoutAllMs}ms`,
          `  sims=${result.simCount}/${result.totalSimCount} (traits=${withTraits}, skills=${withSkills}, career=${withCareer}, occult=${withOccult}, dead=${deceased})`,
          `  edges=${edges.length} (parent=${parentEdges}, partner/spouse=${spouseEdges}, hubs=${layoutAll.hubs.length}, multi-partner=${multiPartnerSims})`,
          `  all-canvas=${Math.round(layoutAll.width)}x${Math.round(layoutAll.height)}px (${layoutAll.generationCount} gens, overlaps=${overlapsAll}) | top-group=[${groupSummary}]`,
        ].join("\n"),
      );
    });
  }
});

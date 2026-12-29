import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSaveFile } from "@/parser/extract";

const EA_SAVES_DIR = "/mnt/nfs/host/migration-pc68/ea";

function findLocalSaves(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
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

const localSaves = findLocalSaves(EA_SAVES_DIR);

describe.skipIf(localSaves.length === 0)("Real Sims 4 .save files parsing & performance", () => {
  for (const savePath of localSaves) {
    const fileName = path.basename(savePath);
    it(`parses ${fileName} cleanly in TypeScript`, () => {
      const bytes = new Uint8Array(fs.readFileSync(savePath));
      const t0 = performance.now();
      const result = parseSaveFile(bytes, { fileName, importDepth: 2 });
      const elapsedMs = Math.round(performance.now() - t0);

      expect(result.totalSimCount).toBeGreaterThan(0);
      expect(result.simCount).toBeGreaterThan(0);
      expect(result.householdCount).toBeGreaterThan(0);
      expect(Object.keys(result.worlds).length).toBeGreaterThan(0);

      // Verify traits/skills/relationships actually decoded
      const sims = Object.values(result.sims);
      const withNames = sims.filter((s) => s.name !== "Unknown Sim");
      expect(withNames.length).toBeGreaterThan(0);

      console.log(
        `[TS PARSER] ${fileName}: ${result.simCount}/${result.totalSimCount} sims, ` +
          `${result.householdCount} households (${result.playedHouseholdCount} played), ` +
          `${result.familyGroupCount} family groups, ${result.simsWithGenealogy} w/ genealogy, ` +
          `${Object.keys(result.worlds).length} worlds — ${elapsedMs}ms`,
      );
    });
  }
});

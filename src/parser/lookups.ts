// Sims 4 tuning instance ID -> human-readable metadata lookups.

import aspirationsRaw from "@/data/aspirations.json";
import careersRaw from "@/data/careers.json";
import relBitsRaw from "@/data/rel_bits.json";
import skillsRaw from "@/data/skills.json";
import traitsRaw from "@/data/traits.json";
import worldsRaw from "@/data/worlds.json";

export interface LookupEntry {
  name?: string;
  category?: string;
}

function buildLookupMap(raw: Record<string, unknown>): Map<bigint, LookupEntry> {
  const map = new Map<bigint, LookupEntry>();
  for (const [key, value] of Object.entries(raw)) {
    if (key.startsWith("_")) continue;
    try {
      const id = key.startsWith("0x") || key.startsWith("0X") ? BigInt(key) : BigInt(key);
      if (typeof value === "string") {
        map.set(id, { name: value });
      } else if (value && typeof value === "object") {
        const obj = value as Record<string, unknown>;
        map.set(id, {
          name: typeof obj.name === "string" ? obj.name : undefined,
          category: typeof obj.category === "string" ? obj.category : undefined,
        });
      }
    } catch {
      // Skip malformed keys
    }
  }
  return map;
}

export interface SimsLookups {
  traits: Map<bigint, LookupEntry>;
  skills: Map<bigint, LookupEntry>;
  careers: Map<bigint, LookupEntry>;
  aspirations: Map<bigint, LookupEntry>;
  relBits: Map<bigint, LookupEntry>;
  worlds: Map<bigint, LookupEntry>;
}

let cachedLookups: SimsLookups | null = null;

export function getSimsLookups(): SimsLookups {
  if (!cachedLookups) {
    cachedLookups = {
      traits: buildLookupMap(traitsRaw as Record<string, unknown>),
      skills: buildLookupMap(skillsRaw as Record<string, unknown>),
      careers: buildLookupMap(careersRaw as Record<string, unknown>),
      aspirations: buildLookupMap(aspirationsRaw as Record<string, unknown>),
      relBits: buildLookupMap(relBitsRaw as Record<string, unknown>),
      worlds: buildLookupMap(worldsRaw as Record<string, unknown>),
    };
  }
  return cachedLookups;
}

export function resolveId(id: bigint | null | undefined, table: Map<bigint, LookupEntry>): string | null {
  if (id === null || id === undefined) return null;
  const entry = table.get(id);
  return entry?.name ?? null;
}

export function decodeRelBits(bits: readonly bigint[], relBitsTable: Map<bigint, LookupEntry>): string[] {
  const labels: string[] = [];
  for (const bitId of bits) {
    const entry = relBitsTable.get(bitId);
    if (entry?.name) {
      labels.push(entry.name);
    }
  }
  return labels;
}

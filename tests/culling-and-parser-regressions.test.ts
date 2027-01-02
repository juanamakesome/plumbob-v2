import { deflateSync, zlibSync } from "fflate";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OCCULT_STYLE } from "@/model/helpers";
import { useLineageStore } from "@/model/store";
import { COMP_TYPE_ZLIB, TYPE_SAVE_GAME_DATA } from "@/parser/constants";
import { parseSaveFile } from "@/parser/extract";
import { ProtoReader } from "@/parser/proto";
import { DecompressionError, safeInflateBounded } from "@/parser/refpack";
import * as db from "@/storage/db";

// Minimal protobuf wire encoder for synthetic Sims 4 SaveGameData fixtures
function encodeVarint(value: bigint): number[] {
  let v = value < 0n ? (1n << 64n) + value : value;
  const out: number[] = [];
  do {
    let byte = Number(v & 0x7fn);
    v >>= 7n;
    if (v > 0n) byte |= 0x80;
    out.push(byte);
  } while (v > 0n);
  return out;
}

function encodeTag(fieldNumber: number, wireType: number): number[] {
  return encodeVarint(BigInt((fieldNumber << 3) | wireType));
}

function encodeFixed64(value: bigint): number[] {
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  view.setUint32(0, Number(value & 0xffff_ffffn), true);
  view.setUint32(4, Number((value >> 32n) & 0xffff_ffffn), true);
  return Array.from(new Uint8Array(buf));
}

function encodeBytesField(fieldNumber: number, bytes: number[]): number[] {
  return [...encodeTag(fieldNumber, 2), ...encodeVarint(BigInt(bytes.length)), ...bytes];
}

function encodeStringField(fieldNumber: number, text: string): number[] {
  return encodeBytesField(fieldNumber, Array.from(new TextEncoder().encode(text)));
}

function encodeVarintField(fieldNumber: number, value: bigint): number[] {
  return [...encodeTag(fieldNumber, 0), ...encodeVarint(value)];
}

function encodeFixed64Field(fieldNumber: number, value: bigint): number[] {
  return [...encodeTag(fieldNumber, 1), ...encodeFixed64(value)];
}

interface SyntheticSimSpec {
  simId: bigint;
  firstName: string;
  lastName: string;
  householdId: bigint;
  age?: number;
  occultTypes?: number;
  traitIds?: bigint[];
  deathType?: number;
  familyRelations?: Array<{ relationType: number; simId: bigint }>;
}

interface SyntheticHouseholdSpec {
  householdId: bigint;
  name: string;
  simIds: bigint[];
  isNpc?: boolean;
  hidden?: boolean;
}

function buildSyntheticSaveBytes(spec: {
  slotId: bigint;
  slotName: string;
  activeHouseholdId: bigint;
  households: SyntheticHouseholdSpec[];
  sims: SyntheticSimSpec[];
}): Uint8Array {
  const saveSlot = [
    ...encodeFixed64Field(1, spec.slotId),
    ...encodeStringField(9, spec.slotName),
    ...encodeVarintField(10, 1_700_000_000n),
    ...encodeVarintField(11, spec.activeHouseholdId),
  ];

  const payload: number[] = [...encodeBytesField(2, saveSlot)];

  for (const hh of spec.households) {
    const idList: number[] = [];
    for (const sid of hh.simIds) idList.push(...encodeFixed64Field(1, sid));
    const hhBytes = [
      ...encodeFixed64Field(2, hh.householdId),
      ...encodeStringField(3, hh.name),
      ...encodeBytesField(11, idList),
      ...(hh.isNpc ? encodeVarintField(14, 1n) : []),
      ...(hh.hidden ? encodeVarintField(26, 1n) : []),
    ];
    payload.push(...encodeBytesField(5, hhBytes));
  }

  for (const sim of spec.sims) {
    const attrs: number[] = [];
    if (sim.deathType && sim.deathType !== 0) {
      const death = [
        ...encodeVarintField(1, BigInt(sim.deathType)),
        ...encodeVarintField(2, 123456n),
      ];
      attrs.push(...encodeBytesField(7, death));
    }
    if (sim.traitIds && sim.traitIds.length > 0) {
      const traits: number[] = [];
      for (const tid of sim.traitIds) traits.push(...encodeVarintField(1, tid));
      attrs.push(...encodeBytesField(10, traits));
    }
    if (sim.familyRelations && sim.familyRelations.length > 0) {
      const geno: number[] = [];
      for (const rel of sim.familyRelations) {
        const fr = [
          ...encodeVarintField(1, BigInt(rel.relationType)),
          ...encodeVarintField(2, rel.simId),
        ];
        geno.push(...encodeBytesField(1, fr));
      }
      attrs.push(...encodeBytesField(14, geno));
    }
    if (sim.occultTypes && sim.occultTypes !== 0) {
      attrs.push(...encodeBytesField(17, encodeVarintField(1, BigInt(sim.occultTypes))));
    }

    const simBytes = [
      ...encodeFixed64Field(1, sim.simId),
      ...encodeFixed64Field(4, sim.householdId),
      ...encodeStringField(5, sim.firstName),
      ...encodeStringField(6, sim.lastName),
      ...encodeVarintField(8, BigInt(sim.age ?? 16)),
      ...(attrs.length > 0 ? encodeBytesField(30, attrs) : []),
    ];
    payload.push(...encodeBytesField(6, simBytes));
  }

  const rawProto = new Uint8Array(payload);
  const compressed = zlibSync(rawProto);

  // Wrap in valid DBPF v2.1 container: 96-byte header + compressed blob + index table
  const dataOffset = 96;
  const indexOffset = dataOffset + compressed.byteLength;
  const indexSize = 4 + 32; // flags (4) + 1 entry (type+group+instHi+instLo+offset+sizeC+sizeR+comp+commit = 32)
  const out = new Uint8Array(indexOffset + indexSize);
  const view = new DataView(out.buffer);

  out.set([0x44, 0x42, 0x50, 0x46], 0); // "DBPF"
  view.setUint32(4, 2, true); // major
  view.setUint32(8, 1, true); // minor
  view.setUint32(36, 1, true); // indexCount = 1
  view.setUint32(64, indexOffset, true);

  out.set(compressed, dataOffset);

  let pos = indexOffset;
  view.setUint32(pos, 0, true); // flags = 0 (no shared fields)
  pos += 4;
  view.setUint32(pos, TYPE_SAVE_GAME_DATA, true);
  view.setUint32(pos + 4, 0, true);
  view.setUint32(pos + 8, 0, true);
  view.setUint32(pos + 12, 1, true);
  view.setUint32(pos + 16, dataOffset, true);
  view.setUint32(pos + 20, compressed.byteLength | 0x8000_0000, true);
  view.setUint32(pos + 24, rawProto.byteLength, true);
  view.setUint16(pos + 28, COMP_TYPE_ZLIB, true);
  view.setUint16(pos + 30, 1, true);

  return out;
}

describe("Wave 1 & 2 regressions: Protobuf, Deflate, Occults, Slot IDs, EA Culling", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("decodes 10-byte sign-extended negative int32 and 5-byte uint32 varints without bit corruption", () => {
    const cases: Array<{ encoded: number[]; expected: number }> = [
      { encoded: encodeVarint(-1n), expected: 0xffff_ffff },
      { encoded: encodeVarint(-100n), expected: (-100) >>> 0 },
      { encoded: encodeVarint(-123456n), expected: (-123456) >>> 0 },
      { encoded: encodeVarint(0xffff_ffffn), expected: 0xffff_ffff },
    ];
    for (const c of cases) {
      const reader = new ProtoReader(new Uint8Array(c.encoded));
      expect(reader.readUint32Varint()).toBe(c.expected);
    }
  });

  it("aborts streaming deflate bombs mid-stream before full allocation", () => {
    const bomb = deflateSync(new Uint8Array(5 * 1024 * 1024));
    expect(bomb.byteLength).toBeLessThan(20_000);
    expect(() => safeInflateBounded(bomb, 64 * 1024)).toThrow(DecompressionError);
  });

  it("classifies playable ghosts, NPC deceased ghosts, Servos, PlantSims, and Fairies accurately", () => {
    const TRAIT_GHOST = 0x000279cbn;
    const TRAIT_SERVO = 0x000279c7n;
    const TRAIT_PLANTSIM = 0x000279can;

    const bytes = buildSyntheticSaveBytes({
      slotId: 0x12n,
      slotName: "Occult Manor",
      activeHouseholdId: 100n,
      households: [
        { householdId: 100n, name: "Active Household", simIds: [1n, 2n, 3n, 4n] },
        { householdId: 200n, name: "Hidden Ghosts", simIds: [5n], isNpc: true, hidden: true },
      ],
      sims: [
        { simId: 1n, firstName: "Casper", lastName: "Goth", householdId: 100n, deathType: 1, traitIds: [TRAIT_GHOST] },
        { simId: 2n, firstName: "Beep", lastName: "Boop", householdId: 100n, traitIds: [TRAIT_SERVO] },
        { simId: 3n, firstName: "Fern", lastName: "Leaf", householdId: 100n, traitIds: [TRAIT_PLANTSIM] },
        { simId: 4n, firstName: "Fae", lastName: "Bloom", householdId: 100n, occultTypes: 64 },
        { simId: 5n, firstName: "Old", lastName: "Spirit", householdId: 200n, deathType: 2, traitIds: [TRAIT_GHOST] },
      ],
    });

    const parsed = parseSaveFile(bytes, { fileName: "RenamedCopy (1).save", importDepth: 4 });

    // Binary protobuf slotId (0x12) wins over renamed filename
    expect(parsed.saveSlotId).toBe("00000012");

    expect(parsed.sims["1"]?.occult).toBe("ghost");
    expect(parsed.sims["1"]?.status).toBe("ghost_playable");
    expect(parsed.sims["2"]?.occult).toBe("servo");
    expect(parsed.sims["3"]?.occult).toBe("plantsim");
    expect(parsed.sims["4"]?.occult).toBe("fairy");
    expect(OCCULT_STYLE["fairy"]?.label).toBe("Fairy");
    expect(parsed.sims["5"]?.status).toBe("deceased_archived");
  });

  it("preserves full ancestor identity, edges, and familyGroups across EA culling re-imports even when stubbed", async () => {
    const TRAIT_CREATIVE = 0x00006d0cn;

    // Save 1: Grandma Rose (10) -> Child Bella (20) -> Grandchild Cassandra (30)
    const save1Bytes = buildSyntheticSaveBytes({
      slotId: 0x02n,
      slotName: "Goth Dynasty",
      activeHouseholdId: 100n,
      households: [{ householdId: 100n, name: "Goth", simIds: [10n, 20n, 30n] }],
      sims: [
        { simId: 10n, firstName: "Rose", lastName: "Goth", householdId: 100n, age: 64, occultTypes: 16, traitIds: [TRAIT_CREATIVE] },
        {
          simId: 20n,
          firstName: "Bella",
          lastName: "Goth",
          householdId: 100n,
          age: 32,
          familyRelations: [{ relationType: 0, simId: 10n }], // MOTHER = 10
        },
        {
          simId: 30n,
          firstName: "Cassandra",
          lastName: "Goth",
          householdId: 100n,
          age: 8,
          familyRelations: [{ relationType: 0, simId: 20n }], // MOTHER = 20
        },
      ],
    });

    // Save 2 (renamed file!): EA culled Rose (10), while Bella (20) still points to 10 in genealogy
    const save2Bytes = buildSyntheticSaveBytes({
      slotId: 0x02n,
      slotName: "Goth Dynasty",
      activeHouseholdId: 100n,
      households: [{ householdId: 100n, name: "Goth", simIds: [20n, 30n] }],
      sims: [
        {
          simId: 20n,
          firstName: "Bella",
          lastName: "Goth",
          householdId: 100n,
          age: 32,
          familyRelations: [{ relationType: 0, simId: 10n }], // triggers addMissingReferenceStubs("10")!
        },
        {
          simId: 30n,
          firstName: "Cassandra",
          lastName: "Goth",
          householdId: 100n,
          age: 16,
          familyRelations: [{ relationType: 0, simId: 20n }],
        },
      ],
    });

    const save1 = parseSaveFile(save1Bytes, { fileName: "Slot_00000002.save" });
    const save2 = parseSaveFile(save2Bytes, { fileName: "Slot_00000002 (backup).save" });

    // Confirm Save 2 raw parse produced a synthetic stub for Sim 10
    expect(save2.sims["10"]?.name).toBe("Culled Ancestor");
    expect(save2.saveSlotId).toBe("00000002");

    // Mock IndexedDB store in memory for loadExtractedSave
    const memDb = new Map<string, ReturnType<typeof useLineageStore.getState>["workspace"]>();
    vi.spyOn(db, "saveWorkspaceToDb").mockImplementation(async (ws) => {
      memDb.set(ws.profile.id, structuredClone(ws));
    });
    vi.spyOn(db, "loadWorkspaceFromDb").mockImplementation(async (id) => {
      const hit = memDb.get(id);
      return hit ? structuredClone(hit) : null;
    });
    vi.spyOn(db, "listWorkspaceProfiles").mockImplementation(async () =>
      Array.from(memDb.values())
        .filter((w): w is NonNullable<typeof w> => Boolean(w))
        .map((w) => w.profile),
    );

    await useLineageStore.getState().loadExtractedSave(save1);
    const diffSummary = await useLineageStore.getState().loadExtractedSave(save2);

    expect(diffSummary?.culledArchived).toBe(1);
    const ws = useLineageStore.getState().workspace!;
    expect(ws.profile.id).toBe("slot-00000002");

    // Grandma Rose MUST NOT be overwritten by "Culled Ancestor"!
    const rose = ws.save.sims["10"]!;
    expect(rose.name).toBe("Rose Goth");
    expect(rose.occult).toBe("spellcaster");
    expect(rose.traits.some((t) => t.name === "Creative")).toBe(true);
    expect(rose.status).toBe("purged_from_save");

    // Parent edge 10 -> 20 and familyGroups membership must remain intact
    expect(ws.edges.some((e) => e.sourceSimId === "10" && e.targetSimId === "20")).toBe(true);
    expect(ws.save.familyGroups[0]).toContain("10");
  });
});

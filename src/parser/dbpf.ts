// Hardened DBPF v2.1 binary index reader for Sims 4 .save files.

import { DBPF_SIZE_MASK, MAX_DBPF_ENTRIES, MAX_SAVE_FILE_BYTES } from "./constants";

export interface DbpfEntry {
  typeId: number;
  groupId: number;
  instance: bigint;
  offset: number;
  sizeCompressed: number;
  sizeReal: number;
  compType: number;
}

export interface DbpfArchive {
  major: number;
  minor: number;
  entries: DbpfEntry[];
}

export class DbpfError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DbpfError";
  }
}

export function readDbpf(data: Uint8Array): DbpfArchive {
  if (data.byteLength > MAX_SAVE_FILE_BYTES) {
    throw new DbpfError(
      `Save file size (${data.byteLength} bytes) exceeds maximum allowed (${MAX_SAVE_FILE_BYTES} bytes)`,
    );
  }
  if (data.byteLength < 68) {
    throw new DbpfError(`DBPF file too small: ${data.byteLength} bytes (minimum 68)`);
  }

  // Magic "DBPF" = 0x44 0x42 0x50 0x46
  if (data[0] !== 0x44 || data[1] !== 0x42 || data[2] !== 0x50 || data[3] !== 0x46) {
    throw new DbpfError("Not a valid DBPF file (invalid magic header)");
  }

  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const major = view.getUint32(4, true);
  const minor = view.getUint32(8, true);
  const indexCount = view.getUint32(36, true);
  const indexOffset = view.getUint32(64, true);

  if (indexCount > MAX_DBPF_ENTRIES) {
    throw new DbpfError(`DBPF index entry count (${indexCount}) exceeds limit (${MAX_DBPF_ENTRIES})`);
  }
  if (indexOffset === 0) {
    throw new DbpfError("Index offset is 0 — file may be truncated or corrupted");
  }
  if (indexOffset >= data.byteLength) {
    throw new DbpfError(`Index offset 0x${indexOffset.toString(16)} exceeds file size ${data.byteLength}`);
  }

  let pos = indexOffset;
  if (pos + 4 > data.byteLength) {
    throw new DbpfError(`Unexpected EOF reading index flags at ${pos}`);
  }
  const flags = view.getUint32(pos, true);
  pos += 4;

  let sharedType: number | null = null;
  let sharedGroup: number | null = null;
  let sharedInstHi: number | null = null;

  if (flags & 0x01) {
    if (pos + 4 > data.byteLength) throw new DbpfError("Unexpected EOF reading shared type");
    sharedType = view.getUint32(pos, true);
    pos += 4;
  }
  if (flags & 0x02) {
    if (pos + 4 > data.byteLength) throw new DbpfError("Unexpected EOF reading shared group");
    sharedGroup = view.getUint32(pos, true);
    pos += 4;
  }
  if (flags & 0x04) {
    if (pos + 4 > data.byteLength) throw new DbpfError("Unexpected EOF reading shared instance hi");
    sharedInstHi = view.getUint32(pos, true);
    pos += 4;
  }

  const entries: DbpfEntry[] = [];
  for (let i = 0; i < indexCount; i++) {
    let typeId: number;
    if (sharedType === null) {
      if (pos + 4 > data.byteLength) throw new DbpfError(`Unexpected EOF reading typeId for entry ${i}`);
      typeId = view.getUint32(pos, true);
      pos += 4;
    } else {
      typeId = sharedType;
    }

    let groupId: number;
    if (sharedGroup === null) {
      if (pos + 4 > data.byteLength) throw new DbpfError(`Unexpected EOF reading groupId for entry ${i}`);
      groupId = view.getUint32(pos, true);
      pos += 4;
    } else {
      groupId = sharedGroup;
    }

    let instHi: number;
    if (sharedInstHi === null) {
      if (pos + 4 > data.byteLength) throw new DbpfError(`Unexpected EOF reading instHi for entry ${i}`);
      instHi = view.getUint32(pos, true);
      pos += 4;
    } else {
      instHi = sharedInstHi;
    }

    if (pos + 20 > data.byteLength) {
      throw new DbpfError(`Unexpected EOF reading entry ${i} payload (pos=${pos})`);
    }
    const instLo = view.getUint32(pos, true);
    const offset = view.getUint32(pos + 4, true);
    const sizeC = view.getUint32(pos + 8, true);
    const sizeR = view.getUint32(pos + 12, true);
    const compType = view.getUint16(pos + 16, true);
    // pos + 18 is uint16 committed (unused)
    pos += 20;

    entries.push({
      typeId,
      groupId,
      instance: (BigInt(instHi) << 32n) | BigInt(instLo),
      offset,
      sizeCompressed: sizeC & DBPF_SIZE_MASK,
      sizeReal: sizeR,
      compType,
    });
  }

  return { major, minor, entries };
}

export function getEntriesByType(entries: readonly DbpfEntry[], typeId: number): DbpfEntry[] {
  return entries.filter((e) => e.typeId === typeId);
}

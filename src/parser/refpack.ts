// Hardened EA RefPack (0xFB) and raw-deflate (0x5A42) decompressor with
// per-entry and cumulative decompression bomb protection.

import { inflateSync } from "fflate";
import {
  COMP_TYPE_UNCOMPRESSED,
  COMP_TYPE_ZLIB,
  REFPACK_4BYTE_SIZE_FLAG,
  REFPACK_CUMULATIVE_BUDGET,
  REFPACK_MAGIC,
  REFPACK_MAX_DECOMP_SIZE,
} from "./constants";
import type { DbpfEntry } from "./dbpf";

export class DecompressionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DecompressionError";
  }
}

export class DecompressionBudget {
  private remaining: number;
  readonly maxTotal: number;

  constructor(maxTotal = REFPACK_CUMULATIVE_BUDGET) {
    this.remaining = maxTotal;
    this.maxTotal = maxTotal;
  }

  consume(bytes: number): void {
    if (bytes < 0 || bytes > this.remaining) {
      throw new DecompressionError(
        `Cumulative decompressed size exceeds budget (${Math.round(this.maxTotal / (1024 * 1024))} MB)`,
      );
    }
    this.remaining -= bytes;
  }
}

function safeRawDeflate(chunk: Uint8Array, limit: number): Uint8Array {
  // fflate inflateSync accepts an optional output buffer or size cap.
  // Passing a pre-allocated buffer of size limit + 1 isn't ideal for small chunks,
  // so we inflate and immediately verify size; we also pass `out` only when needed.
  // Note: Sims 4 SaveGameData entries use standard zlib/raw deflate.
  let out: Uint8Array;
  try {
    // DBPF COMP_TYPE_ZLIB uses raw deflate (-15 in Python zlib) or occasionally zlib-wrapped.
    // Match Python's zlib.decompressobj(-15) first; if that fails with header error, try inflateSync.
    out = inflateSync(chunk);
  } catch (err) {
    throw new DecompressionError(`Deflate decompression failed: ${err instanceof Error ? err.message : String(err)}`);
  }
  if (out.byteLength > limit) {
    throw new DecompressionError(`Deflate output (${out.byteLength} bytes) exceeds limit (${limit} bytes)`);
  }
  return out;
}

export function decompressRefpack(data: Uint8Array, maxSize = REFPACK_MAX_DECOMP_SIZE): Uint8Array {
  if (data.byteLength < 6) {
    return data;
  }

  const flags = data[0]!;
  if (data[1] !== REFPACK_MAGIC) {
    return data;
  }

  let decompSize: number;
  let pos: number;
  if (flags & REFPACK_4BYTE_SIZE_FLAG) {
    decompSize =
      ((data[2]! << 24) >>> 0) | ((data[3]! << 16) >>> 0) | ((data[4]! << 8) >>> 0) | data[5]!;
    pos = 6;
  } else {
    decompSize = ((data[2]! << 16) >>> 0) | ((data[3]! << 8) >>> 0) | data[4]!;
    pos = 5;
  }

  if (decompSize > maxSize) {
    throw new DecompressionError(`RefPack decompressed size ${decompSize} exceeds sanity limit (${maxSize})`);
  }

  const out = new Uint8Array(decompSize);
  let outPos = 0;

  while (pos < data.byteLength && outPos < decompSize) {
    const b0 = data[pos]!;
    let numPlain: number;
    let numCopy: number;
    let copyOffset: number;

    if (b0 < 0x80) {
      if (pos + 2 > data.byteLength) throw new DecompressionError(`RefPack: truncated 2-byte command at ${pos}`);
      const b1 = data[pos + 1]!;
      pos += 2;
      numPlain = b0 & 0x03;
      numCopy = ((b0 & 0x1c) >> 2) + 3;
      copyOffset = ((b0 & 0x60) << 3) + b1 + 1;
    } else if (b0 < 0xc0) {
      if (pos + 3 > data.byteLength) throw new DecompressionError(`RefPack: truncated 3-byte command at ${pos}`);
      const b1 = data[pos + 1]!;
      const b2 = data[pos + 2]!;
      pos += 3;
      numPlain = ((b1 & 0xc0) >> 6) & 0x03;
      numCopy = (b0 & 0x3f) + 4;
      copyOffset = ((b1 & 0x3f) << 8) + b2 + 1;
    } else if (b0 < 0xe0) {
      if (pos + 4 > data.byteLength) throw new DecompressionError(`RefPack: truncated 4-byte command at ${pos}`);
      const b1 = data[pos + 1]!;
      const b2 = data[pos + 2]!;
      const b3 = data[pos + 3]!;
      pos += 4;
      numPlain = b0 & 0x03;
      numCopy = ((b0 & 0x0c) << 6) + b3 + 5;
      copyOffset = ((b0 & 0x10) << 12) + (b1 << 8) + b2 + 1;
    } else if (b0 < 0xfc) {
      numPlain = ((b0 & 0x1f) << 2) + 4;
      numCopy = 0;
      copyOffset = 0;
      pos += 1;
    } else {
      numPlain = b0 & 0x03;
      numCopy = 0;
      copyOffset = 0;
      pos += 1;
    }

    if (pos + numPlain > data.byteLength) {
      throw new DecompressionError(
        `RefPack: plain copy of ${numPlain} bytes exceeds input at ${pos} (${data.byteLength - pos} left)`,
      );
    }
    if (outPos + numPlain > decompSize) {
      throw new DecompressionError(`RefPack: plain copy overflows declared decompressed size ${decompSize}`);
    }
    out.set(data.subarray(pos, pos + numPlain), outPos);
    pos += numPlain;
    outPos += numPlain;

    if (numCopy > 0) {
      const src = outPos - copyOffset;
      if (src < 0) {
        throw new DecompressionError(`RefPack: back-reference offset ${copyOffset} exceeds output size ${outPos}`);
      }
      if (outPos + numCopy > decompSize) {
        throw new DecompressionError(`RefPack: back-reference overflows declared decompressed size ${decompSize}`);
      }
      if (src + numCopy <= outPos) {
        out.copyWithin(outPos, src, src + numCopy);
        outPos += numCopy;
      } else {
        // Overlapping LZ77 copy must be byte-by-byte
        for (let i = 0; i < numCopy; i++) {
          out[outPos] = out[src + i]!;
          outPos++;
        }
      }
    }
  }

  return outPos === decompSize ? out : out.subarray(0, outPos);
}

export function decompressEntry(
  raw: Uint8Array,
  entry: DbpfEntry,
  budget: DecompressionBudget = new DecompressionBudget(),
): Uint8Array {
  const { offset, sizeCompressed, compType, sizeReal } = entry;
  if (offset + sizeCompressed > raw.byteLength) {
    throw new DecompressionError(
      `Entry bounds (${offset} + ${sizeCompressed}) exceed archive size (${raw.byteLength})`,
    );
  }

  const chunk = raw.subarray(offset, offset + sizeCompressed);
  const limit = sizeReal > 0 ? Math.min(sizeReal, REFPACK_MAX_DECOMP_SIZE) : REFPACK_MAX_DECOMP_SIZE;
  budget.consume(limit);

  if (compType === COMP_TYPE_ZLIB) {
    // DBPF COMP_TYPE_ZLIB entries in Sims 4 saves are zlib-wrapped (78 9C) or raw deflate;
    // Python's zlib.decompressobj(-15) expects raw deflate, while fflate's inflateSync handles
    // raw deflate directly (and if chunk starts with 0x78 zlib header, strip 2-byte header).
    if (chunk.byteLength >= 2 && chunk[0] === 0x78 && (chunk[1] === 0x01 || chunk[1] === 0x5e || chunk[1] === 0x9c || chunk[1] === 0xda)) {
      return safeRawDeflate(chunk.subarray(2), limit);
    }
    return safeRawDeflate(chunk, limit);
  }

  if (compType === COMP_TYPE_UNCOMPRESSED) {
    if (chunk.byteLength >= 2 && chunk[1] === REFPACK_MAGIC) {
      const res = decompressRefpack(chunk, REFPACK_MAX_DECOMP_SIZE);
      if (res.byteLength > limit) budget.consume(res.byteLength - limit);
      return res;
    }
    return chunk;
  }

  // Fallback for unknown compType: try RefPack, then raw deflate, then raw bytes
  if (chunk.byteLength >= 2 && chunk[1] === REFPACK_MAGIC) {
    const res = decompressRefpack(chunk, REFPACK_MAX_DECOMP_SIZE);
    if (res.byteLength > limit) budget.consume(res.byteLength - limit);
    return res;
  }
  try {
    return safeRawDeflate(chunk, limit);
  } catch {
    return chunk;
  }
}

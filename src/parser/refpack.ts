// Hardened EA RefPack (0xFB) and raw-deflate (0x5A42) decompressor with
// per-entry and cumulative decompression bomb protection.

import { Decompress } from "fflate";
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
  private remainingBytes: number;
  readonly maxTotal: number;

  constructor(maxTotal = REFPACK_CUMULATIVE_BUDGET) {
    this.remainingBytes = maxTotal;
    this.maxTotal = maxTotal;
  }

  get remaining(): number {
    return this.remainingBytes;
  }

  consume(bytes: number): void {
    if (bytes < 0 || bytes > this.remainingBytes) {
      throw new DecompressionError(
        `Cumulative decompressed size exceeds budget (${Math.round(this.maxTotal / (1024 * 1024))} MB)`,
      );
    }
    this.remainingBytes -= bytes;
  }
}

const STREAM_SLICE_BYTES = 16 * 1024;

export function safeInflateBounded(chunk: Uint8Array, limit: number): Uint8Array {
  const parts: Uint8Array[] = [];
  let total = 0;
  try {
    const decomp = new Decompress((piece) => {
      total += piece.byteLength;
      if (total > limit) {
        throw new DecompressionError(
          `Deflate output (${total} bytes) exceeds limit (${limit} bytes)`,
        );
      }
      if (piece.byteLength > 0) {
        parts.push(piece.slice());
      }
    });
    for (let offset = 0; offset < chunk.byteLength; offset += STREAM_SLICE_BYTES) {
      const end = Math.min(offset + STREAM_SLICE_BYTES, chunk.byteLength);
      decomp.push(chunk.subarray(offset, end), end === chunk.byteLength);
    }
  } catch (err) {
    if (err instanceof DecompressionError) throw err;
    throw new DecompressionError(
      `Deflate decompression failed: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
  if (parts.length === 0) return new Uint8Array(0);
  if (parts.length === 1) return parts[0]!;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.byteLength;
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
  const maxAllowed = Math.min(REFPACK_MAX_DECOMP_SIZE, budget.remaining);
  if (maxAllowed <= 0) {
    budget.consume(1); // Throws standardized budget exceeded DecompressionError
  }
  const entryLimit = sizeReal > 0 ? Math.min(sizeReal, maxAllowed) : maxAllowed;

  if (compType === COMP_TYPE_ZLIB) {
    const out = safeInflateBounded(chunk, entryLimit);
    budget.consume(out.byteLength);
    return out;
  }

  if (compType === COMP_TYPE_UNCOMPRESSED) {
    if (chunk.byteLength >= 2 && chunk[1] === REFPACK_MAGIC) {
      const out = decompressRefpack(chunk, maxAllowed);
      budget.consume(out.byteLength);
      return out;
    }
    budget.consume(chunk.byteLength);
    return chunk;
  }

  // Fallback for unknown compType: try RefPack, then streaming inflate/zlib, then raw bytes
  if (chunk.byteLength >= 2 && chunk[1] === REFPACK_MAGIC) {
    const out = decompressRefpack(chunk, maxAllowed);
    budget.consume(out.byteLength);
    return out;
  }
  try {
    const out = safeInflateBounded(chunk, entryLimit);
    budget.consume(out.byteLength);
    return out;
  } catch (err) {
    if (err instanceof DecompressionError && err.message.includes("exceeds limit")) {
      throw err;
    }
    budget.consume(chunk.byteLength);
    return chunk;
  }
}

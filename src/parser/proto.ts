// Zero-eval, bounds-checked protobuf wire-format reader.
// Works under strict CSP (script-src 'self', no 'unsafe-eval').

import { MAX_PROTO_DEPTH } from "./constants";

const textDecoder = new TextDecoder("utf-8", { fatal: false });

export class ProtoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProtoError";
  }
}

export class ProtoReader {
  private pos: number;
  private readonly end: number;
  private readonly view: DataView;
  readonly depth: number;

  constructor(
    private readonly buf: Uint8Array,
    start = 0,
    end = buf.byteLength,
    depth = 0,
  ) {
    if (depth > MAX_PROTO_DEPTH) {
      throw new ProtoError(`Protobuf nesting depth exceeded (${MAX_PROTO_DEPTH})`);
    }
    this.pos = start;
    this.end = end;
    this.view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    this.depth = depth;
  }

  hasMore(): boolean {
    return this.pos < this.end;
  }

  readTag(): { fieldNumber: number; wireType: number } {
    const tag = this.readUint32Varint();
    return { fieldNumber: tag >>> 3, wireType: tag & 0x07 };
  }

  readUint32Varint(): number {
    let val = 0;
    let shift = 0;
    while (this.pos < this.end) {
      const b = this.buf[this.pos++]!;
      val |= (b & 0x7f) << shift;
      if ((b & 0x80) === 0) return val >>> 0;
      shift += 7;
      if (shift > 35) {
        // Consume remaining bytes of 64-bit varint if negative int32 was sign-extended
        return Number(this.readRestOfVarint(BigInt(val >>> 0), BigInt(shift))) >>> 0;
      }
    }
    throw new ProtoError("Unexpected EOF reading uint32 varint");
  }

  private readRestOfVarint(acc: bigint, shift: bigint): bigint {
    let val = acc;
    let s = shift;
    while (this.pos < this.end) {
      const b = this.buf[this.pos++]!;
      val |= BigInt(b & 0x7f) << s;
      if ((b & 0x80) === 0) return val;
      s += 7n;
      if (s > 70n) throw new ProtoError("Malformed varint (>10 bytes)");
    }
    throw new ProtoError("Unexpected EOF reading varint");
  }

  readUint64Varint(): bigint {
    let val = 0n;
    let shift = 0n;
    while (this.pos < this.end) {
      const b = this.buf[this.pos++]!;
      val |= BigInt(b & 0x7f) << shift;
      if ((b & 0x80) === 0) return val;
      shift += 7n;
      if (shift > 70n) throw new ProtoError("Malformed uint64 varint (>10 bytes)");
    }
    throw new ProtoError("Unexpected EOF reading uint64 varint");
  }

  readInt64Varint(): bigint {
    const u = this.readUint64Varint();
    return u >= 1n << 63n ? u - (1n << 64n) : u;
  }

  readBool(): boolean {
    return this.readUint64Varint() !== 0n;
  }

  readFixed64(): bigint {
    if (this.pos + 8 > this.end) throw new ProtoError("Unexpected EOF reading fixed64");
    const lo = BigInt(this.view.getUint32(this.pos, true));
    const hi = BigInt(this.view.getUint32(this.pos + 4, true));
    this.pos += 8;
    return (hi << 32n) | lo;
  }

  readFloat32(): number {
    if (this.pos + 4 > this.end) throw new ProtoError("Unexpected EOF reading float32");
    const val = this.view.getFloat32(this.pos, true);
    this.pos += 4;
    return val;
  }

  readBytesSlice(): { start: number; end: number } {
    const len = this.readUint32Varint();
    if (this.pos + len > this.end) {
      throw new ProtoError(`Length-delimited field (${len} bytes) exceeds message boundary`);
    }
    const start = this.pos;
    this.pos += len;
    return { start, end: this.pos };
  }

  readSubReader(): ProtoReader {
    const { start, end } = this.readBytesSlice();
    return new ProtoReader(this.buf, start, end, this.depth + 1);
  }

  readString(): string {
    const { start, end } = this.readBytesSlice();
    return textDecoder.decode(this.buf.subarray(start, end));
  }

  readPackedUint64(out: bigint[]): void {
    const sub = this.readSubReader();
    while (sub.hasMore()) {
      out.push(sub.readUint64Varint());
    }
  }

  readPackedFixed64(out: bigint[]): void {
    const sub = this.readSubReader();
    while (sub.hasMore()) {
      out.push(sub.readFixed64());
    }
  }

  skipField(wireType: number): void {
    switch (wireType) {
      case 0:
        this.readUint64Varint();
        return;
      case 1:
        if (this.pos + 8 > this.end) throw new ProtoError("Unexpected EOF skipping 64-bit field");
        this.pos += 8;
        return;
      case 2:
        this.readBytesSlice();
        return;
      case 5:
        if (this.pos + 4 > this.end) throw new ProtoError("Unexpected EOF skipping 32-bit field");
        this.pos += 4;
        return;
      default:
        throw new ProtoError(`Unsupported protobuf wire type: ${wireType}`);
    }
  }
}

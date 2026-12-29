import { describe, expect, it } from "vitest";
import { DbpfError, readDbpf } from "@/parser/dbpf";
import { ProtoError, ProtoReader } from "@/parser/proto";
import { DecompressionBudget, DecompressionError, decompressRefpack } from "@/parser/refpack";

describe("DBPF reader security & bounds", () => {
  it("rejects files smaller than 68 bytes", () => {
    expect(() => readDbpf(new Uint8Array(10))).toThrow(DbpfError);
  });

  it("rejects invalid magic bytes", () => {
    const buf = new Uint8Array(68);
    buf.set([0x50, 0x4b, 0x03, 0x04], 0); // ZIP magic
    expect(() => readDbpf(buf)).toThrow(DbpfError);
  });

  it("rejects absurd index entry counts", () => {
    const buf = new Uint8Array(128);
    buf.set([0x44, 0x42, 0x50, 0x46], 0); // "DBPF"
    const view = new DataView(buf.buffer);
    view.setUint32(4, 2, true);
    view.setUint32(8, 1, true);
    view.setUint32(36, 999_999, true); // > MAX_DBPF_ENTRIES
    view.setUint32(64, 96, true);
    expect(() => readDbpf(buf)).toThrow(/exceeds limit/);
  });

  it("rejects index offset past EOF", () => {
    const buf = new Uint8Array(128);
    buf.set([0x44, 0x42, 0x50, 0x46], 0);
    const view = new DataView(buf.buffer);
    view.setUint32(4, 2, true);
    view.setUint32(8, 1, true);
    view.setUint32(36, 1, true);
    view.setUint32(64, 512, true);
    expect(() => readDbpf(buf)).toThrow(/exceeds file size/);
  });
});

describe("RefPack security & decompression", () => {
  it("rejects RefPack bombs claiming > maxSize decompressed bytes", () => {
    // flags=0x80 (4-byte size), magic=0xFB, size=0x20000000 (512 MB)
    const bomb = new Uint8Array([0x80, 0xfb, 0x20, 0x00, 0x00, 0x00, 0xfc]);
    expect(() => decompressRefpack(bomb)).toThrow(DecompressionError);
  });

  it("rejects back-reference before output start", () => {
    // flags=0x10 (3-byte size), magic=0xFB, size=10, 2-byte cmd with 0 plain + back-ref offset 5
    const bad = new Uint8Array([0x10, 0xfb, 0x00, 0x00, 0x0a, 0x00, 0x04]);
    expect(() => decompressRefpack(bad)).toThrow(/back-reference/);
  });

  it("decompresses valid RefPack with literal + overlapping RLE back-reference", () => {
    // flags=0x10 (3-byte size=6), magic=0xFB
    // cmd 0x01, 0x00 -> numPlain=1 ('A'), numCopy=3, copyOffset=1 (repeats 'A' 3 times -> "AAAA")
    // cmd 0xFE -> final 2 plain bytes ('B', 'C') -> "AAAABC"
    const valid = new Uint8Array([0x10, 0xfb, 0x00, 0x00, 0x06, 0x01, 0x00, 0x41, 0xfe, 0x42, 0x43]);
    const out = decompressRefpack(valid);
    expect(new TextDecoder().decode(out)).toBe("AAAABC");
  });

  it("enforces cumulative decompression budget", () => {
    const budget = new DecompressionBudget(1000);
    budget.consume(600);
    expect(() => budget.consume(500)).toThrow(DecompressionError);
  });
});

describe("Protobuf wire reader security", () => {
  it("rejects malformed >10-byte varints", () => {
    const bad = new Uint8Array(12).fill(0x80);
    const reader = new ProtoReader(bad);
    expect(() => reader.readUint64Varint()).toThrow(ProtoError);
  });

  it("rejects nesting depth beyond MAX_PROTO_DEPTH", () => {
    expect(() => new ProtoReader(new Uint8Array(0), 0, 0, 33)).toThrow(/nesting depth/);
  });

  it("rejects length-delimited field exceeding buffer boundary", () => {
    // len=100, only 2 bytes available
    const bad = new Uint8Array([100, 0x41, 0x42]);
    const reader = new ProtoReader(bad);
    expect(() => reader.readString()).toThrow(/exceeds message boundary/);
  });
});

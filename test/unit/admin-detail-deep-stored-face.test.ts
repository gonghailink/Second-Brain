import { describe, it, expect } from "vitest";
import { parseStoredAdminDetail } from "../../src/routes/admin";

describe("admin audit detail deep stored face (brain198)", () => {
  it("clean producer shape kept: nested, astral, tab/newline text, __proto__ as data", () => {
    const detail = parseStoredAdminDetail(
      '{"actor":"😀","note":"a\\tb\\nc","counts":[1,2.5,null,true],"nested":{"ok":1},"__proto__":{"x":1}}',
    );
    expect(detail.actor).toBe("\u{1F600}");
    expect(detail.note).toBe("a\tb\nc");
    expect(detail.counts).toEqual([1, 2.5, null, true]);
    expect(detail.nested).toEqual({ ok: 1 });
    expect(JSON.stringify(detail)).toContain('"__proto__":{"x":1}');
    expect(({} as Record<string, unknown>).x).toBeUndefined();
    expect(JSON.stringify(detail)).not.toContain("\uFFFD");
  });

  it("deep nesting and node flood read absent, never throw on stringify", () => {
    let deep = '{"leaf":1}';
    for (let i = 0; i < 200; i++) deep = `{"a":${deep}}`;
    expect(parseStoredAdminDetail(deep)).toEqual({});
    const flood = JSON.stringify({ rows: Array.from({ length: 5000 }, () => 1) });
    expect(flood.length).toBeLessThanOrEqual(16_384);
    expect(parseStoredAdminDetail(flood)).toEqual({});
    expect(() => JSON.stringify(parseStoredAdminDetail(deep))).not.toThrow();
  });

  it("dirty keys/values and non-finite numbers read absent, zero U+FFFD", () => {
    expect(parseStoredAdminDetail('{"a":"\\ud800"}')).toEqual({});
    expect(parseStoredAdminDetail('{"\\ud800":1}')).toEqual({});
    expect(parseStoredAdminDetail('{"a":"\\ufffd"}')).toEqual({});
    expect(parseStoredAdminDetail('{"a":1e999}')).toEqual({});
    expect(parseStoredAdminDetail('{"a":"bad\\u0001char"}')).toEqual({});
    expect(parseStoredAdminDetail(JSON.stringify({ ["k".repeat(513)]: 1 }))).toEqual({});
    expect(parseStoredAdminDetail(JSON.stringify({ a: "y".repeat(4097) }))).toEqual({});
    for (const raw of ['{"a":"\\ud800"}', '{"a":1e999}']) {
      expect(JSON.stringify(parseStoredAdminDetail(raw))).not.toContain("\uFFFD");
    }
  });
});

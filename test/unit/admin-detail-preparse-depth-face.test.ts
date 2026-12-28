import { describe, it, expect } from "vitest";
import { parseStoredAdminDetail } from "../../src/routes/admin";

describe("admin audit detail pre-parse depth face (brain230)", () => {
  it("clean producer shape kept; brackets in strings/escapes not counted", () => {
    const detail = parseStoredAdminDetail(
      '{"actor":"ops","note":"[[[[{{{{ \\" ]]]]}}}}","counts":[1,2],"nested":{"ok":true}}',
    );
    expect(detail.actor).toBe("ops");
    expect(detail.note).toBe('[[[[{{{{ " ]]]]}}}}');
    expect(detail.counts).toEqual([1, 2]);
    expect(detail.nested).toEqual({ ok: true });
  });

  it("at-cap depth 32 kept, 33 and depth bombs read absent", () => {
    const nest = (levels: number) => {
      let inner = "1";
      for (let i = 0; i < levels - 1; i++) inner = `{"a":${inner}}`;
      return inner;
    };
    // nest(n) wraps the leaf in n-1 objects: 32 brackets kept, 33 refused.
    expect(parseStoredAdminDetail(nest(33))).not.toEqual({});
    expect(parseStoredAdminDetail(nest(34))).toEqual({});
    const bomb = `{"a":${"[".repeat(7000)}1${"]".repeat(7000)}}`;
    expect(bomb.length).toBeLessThanOrEqual(16_384);
    expect(parseStoredAdminDetail(bomb)).toEqual({});
    expect(() => JSON.stringify(parseStoredAdminDetail(bomb))).not.toThrow();
  });
});

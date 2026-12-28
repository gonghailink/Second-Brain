import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parseStoredAdminDetail } from "../../src/routes/admin";
import { parseStoredTags, parseStoredTagsStrict } from "../../src/quarantine/tags";

describe("admin route stored faces (brain184)", () => {
  it("detail: clean object + astral intact, planted shapes read absent", () => {
    expect(parseStoredAdminDetail('{"a":"\u{1F600}"}')).toEqual({ a: "\u{1F600}" });
    expect(parseStoredAdminDetail('{"x":"' + "y".repeat(20000) + '"}')).toEqual({});
    expect(parseStoredAdminDetail('"str"')).toEqual({});
    expect(parseStoredAdminDetail("[1,2]")).toEqual({});
    expect(parseStoredAdminDetail("{corrupt")).toEqual({});
    expect(JSON.stringify(parseStoredAdminDetail('{"a":"\u{1F600}"}'))).not.toContain("\uFFFD");
  });
  it("tags faces: corrupt/string-form unverifiable, clean astral kept", () => {
    expect(parseStoredTags("{corrupt") ?? []).toEqual([]);
    expect(parseStoredTagsStrict('"auto-insight"')).toBeNull();
    expect(parseStoredTagsStrict('["auto-insight","\u{1F600}"]')).toEqual(["auto-insight", "\u{1F600}"]);
    expect(parseStoredTagsStrict('["ok","\\ud800"]')).toBeNull();
  });
  it("admin route has no bare tags JSON.parse left", () => {
    const src = readFileSync(decodeURIComponent(new URL("../../src/routes/admin.ts", import.meta.url).pathname), "utf8");
    expect(src).not.toContain("JSON.parse((r.tags");
    expect(src).not.toContain("JSON.parse(found[0].tags");
    expect(src).not.toContain("JSON.parse(readTags)");
    expect(src).toContain("parseStoredTagsStrict(readTags)");
  });
});

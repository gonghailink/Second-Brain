import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { storedTagsMayInclude } from "../../src/quarantine/tags";

// Brain159: standing-cache touch gates read unverifiable tags as
// not-standing, so a deleted/moved/validity-changed/purged standing row
// kept firing from cache for up to 24h.
describe("storedTagsMayInclude (brain159)", () => {
  it("unverifiable columns may include; verifiable ones answer exactly", () => {
    const tag = "standing:active";
    // Clean producer shape.
    expect(storedTagsMayInclude(JSON.stringify([tag, "kind:fact"]), tag)).toBe(true);
    expect(storedTagsMayInclude(JSON.stringify(["kind:fact", "🔥hot"]), tag)).toBe(false);
    expect(storedTagsMayInclude("[]", tag)).toBe(false);
    expect(storedTagsMayInclude(null, tag)).toBe(false);
    expect(storedTagsMayInclude(undefined, tag)).toBe(false);
    // Unverifiable: string-form, padded element, corrupt, object/number
    // form, non-string element, lone surrogate, oversized column.
    expect(storedTagsMayInclude(JSON.stringify(tag), tag)).toBe(true);
    expect(storedTagsMayInclude(JSON.stringify([tag, "x".repeat(600)]), tag)).toBe(true);
    expect(storedTagsMayInclude("{corrupt", tag)).toBe(true);
    expect(storedTagsMayInclude(JSON.stringify({ [tag]: true }), tag)).toBe(true);
    expect(storedTagsMayInclude("42", tag)).toBe(true);
    expect(storedTagsMayInclude(JSON.stringify([tag, 7]), tag)).toBe(true);
    expect(storedTagsMayInclude(JSON.stringify(["\ud800"]), tag)).toBe(true);
    expect(storedTagsMayInclude(" ".repeat(256 * 1024 + 1), tag)).toBe(true);
    expect(storedTagsMayInclude(42, tag)).toBe(true);
  });

  it("all four touch gates use the may-include read, none the lenient fallback", () => {
    const root = join(__dirname, "..", "..");
    for (const file of [
      "src/capture/lifecycle.ts",
      "src/capture/share.ts",
      "src/memory/validity.ts",
      "src/memory/trash.ts",
    ]) {
      const src = readFileSync(join(root, file), "utf8");
      expect(src, file).toContain('storedTagsMayInclude(');
      expect(src, file).not.toMatch(/parseStoredTags\([^)]*\) \?\? \[\]\)\.includes\("standing:active"\)/);
    }
    const validity = readFileSync(join(root, "src/memory/validity.ts"), "utf8");
    expect(validity).not.toContain("an unparsable tags column touches nothing");
  });
});

import { describe, expect, it } from "vitest";
import { parseConfigDeleteKey } from "../../src/routes/config";
import { DEFAULTS } from "../../src/config";

describe("brain188 config delete key face", () => {
  it("accepts a real own setting key, plain and encoded", () => {
    const k = Object.keys(DEFAULTS)[0];
    expect(parseConfigDeleteKey(`/config/${k}`)).toBe(k);
    expect(parseConfigDeleteKey(`/config/${encodeURIComponent(k)}`)).toBe(k);
  });
  it("rejects prototype, malformed, oversized and dirty keys without throwing", () => {
    for (const bad of ["constructor", "toString", "__proto__", "hasOwnProperty", "%E0%A4%A", "%", "", "a/b", "x".repeat(200), "%20", "a%00b", "%ED%A0%80"]) {
      expect(parseConfigDeleteKey(`/config/${bad}`)).toBeNull();
    }
    expect(parseConfigDeleteKey("/config/")).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { parseStoredEpochMs } from "../../src/constants";
import { MAX_FAILED_RUNS, parseStoredAttempts } from "../../src/oauth/no-expiry-migration";

// Brain167: stored epoch/attempt KV scalars were bare Number() reads — a
// planted future versions:since faked history's start, a planted negative
// attempts count disabled the give-up bound forever.
describe("stored scalar markers face (brain167)", () => {
  const now = 1_798_000_000_000;

  it("epoch markers: producer shape passes, planted forms read absent", () => {
    expect(parseStoredEpochMs(String(now - 86_400_000), now)).toBe(now - 86_400_000);
    expect(parseStoredEpochMs(String(now + 30_000), now)).toBe(now + 30_000); // clock skew
    for (const bad of [
      null, "", "0", "-1", String(now + 3_600_000), "9000000000000000",
      "1e999", "1.5e12", " 1798000000000", "1798000000000 ", "+1798000000000",
      "0x1a2b", "1798000000000.5", "１２３", "99999999999999999",
    ]) {
      expect(parseStoredEpochMs(bad, now)).toBeNull();
    }
  });

  it("attempts: only producer counts survive, bound cannot be planted away", () => {
    expect(parseStoredAttempts(null)).toBe(0);
    expect(parseStoredAttempts("1")).toBe(1);
    expect(parseStoredAttempts(String(MAX_FAILED_RUNS))).toBe(MAX_FAILED_RUNS);
    for (const bad of ["-999", "999", "6", "2.5", "1e2", " 3", "3 ", "+3", "", "abc"]) {
      expect(parseStoredAttempts(bad)).toBe(0);
    }
  });
});

/**
 * Brain157: the announce broadcast mask was a bare JSON.parse — a
 * string-form, padded-hold, or corrupt tags column read as not held
 * and leaked the held entry's title to the mesh; a planted '"smoke"'
 * substring in a corrupt column suppressed a real announcement; the
 * 42-char title cut split astral pairs. Strict producer-shape parse
 * now: unverifiable masks, only real tag lists mark test traffic.
 */
import { describe, it, expect } from "vitest";
import { titleOf, isTestEntry } from "../../src/routes/announce";

describe("announce held title face", () => {
  it("masks held and unverifiable columns, clean astral title intact", () => {
    const secret = "# Secret \u{1F389} plan";
    expect(titleOf(secret, JSON.stringify(["quarantine:instruction"]))).toBe("（已搁置条目）");
    // String-form column: bare parse iterated/read as not held before.
    expect(titleOf(secret, JSON.stringify(" quarantine:instruction "))).toBe("（已搁置条目）");
    // Hold tag padded past producer shape: unverifiable, masked.
    expect(titleOf(secret, JSON.stringify([`quarantine:instruction${" ".repeat(600)}`]))).toBe("（已搁置条目）");
    expect(titleOf(secret, "not json")).toBe("（已搁置条目）");
    expect(titleOf(secret, JSON.stringify({ quarantine: "held" }))).toBe("（已搁置条目）");
    expect(titleOf(secret, JSON.stringify([42]))).toBe("（已搁置条目）");
    // Clean producer shape announces, astral pair whole, no U+FFFD.
    const clean = titleOf(secret, JSON.stringify(["kind:fact"]));
    expect(clean).toBe("Secret \u{1F389} plan");
    expect(clean).not.toContain("\uFFFD");
    // Deleted row (no content, no tags) keeps its label.
    expect(titleOf(null, null)).toBe("（已删除条目）");
    // Astral pair straddling the 42-char cut is pulled back whole.
    const cut = titleOf(`${"a".repeat(41)}\u{1F389}tail`, "[]");
    expect(cut).toBe("a".repeat(41));
    // Stored lone surrogate is stripped, pair kept.
    expect(titleOf("hi \uD800there \u{1F389}", "[]")).toBe("hi there \u{1F389}");
  });

  it("only strict tag lists mark test traffic", () => {
    expect(isTestEntry(JSON.stringify(["smoke"]))).toBe(true);
    expect(isTestEntry(JSON.stringify(["kind:fact", "test"]))).toBe(true);
    // Planted substring in a corrupt/string-form column no longer suppresses.
    expect(isTestEntry('garbage "smoke" garbage')).toBe(false);
    expect(isTestEntry(JSON.stringify("smoke"))).toBe(false);
    expect(isTestEntry(JSON.stringify(["smoke-test"]))).toBe(false);
    expect(isTestEntry(null)).toBe(false);
  });
});

import { describe, it, expect } from "vitest";
import { appendScoreContext, APPEND_SCORE_CONTEXT_CHARS } from "../../src/capture/store";
import { formatDbError } from "../../src/entries/import";

// Brain blueprint body120: the append quarantine context tail cut
// (slice(-2000)) split an astral character straddling the window
// start, leaving a lone low surrogate the scorer judged as U+FFFD;
// import formatDbError (200) and the Notion error message (500) were
// raw head slices with the same split. Whole-char cuts + stored
// half-character stripping; pairs wholly inside are kept intact.
const lone = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

describe("body120 append context and error faces never split or pass lone surrogates", () => {
  it("append context drops a straddling astral char whole at the window start", () => {
    const content = `head\u{1F600}${"b".repeat(APPEND_SCORE_CONTEXT_CHARS - 1)}`;
    const ctx = appendScoreContext(content);
    expect(ctx).toBe("b".repeat(APPEND_SCORE_CONTEXT_CHARS - 1));
    expect(ctx).not.toMatch(lone);
  });

  it("append context keeps an in-window pair and strips stored half-chars", () => {
    const content = `${"a".repeat(APPEND_SCORE_CONTEXT_CHARS)}x\uD800y\u{1F600}z`;
    const ctx = appendScoreContext(content);
    expect(ctx).toContain("\u{1F600}z");
    expect(ctx).not.toMatch(lone);
    expect(appendScoreContext("short \u{1F600} text")).toBe("short \u{1F600} text");
  });

  it("formatDbError drops a straddling astral char whole and strips stored half-chars", () => {
    expect(formatDbError(new Error(`${"a".repeat(199)}\u{1F600}tail`))).toBe("a".repeat(199));
    expect(formatDbError(new Error("kept \uD800gone \u{1F600} kept"))).toBe("kept gone \u{1F600} kept");
    expect(formatDbError("x".repeat(300)).length).toBe(200);
  });
});

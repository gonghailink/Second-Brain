import { describe, it, expect } from "vitest";
import { previewOf } from "../../src/memory/history-view";
import { collapsePreview } from "../../src/memory/trash-list";
import { conflictPreviewOf } from "../../src/capture/entry";

// Brain blueprint body119: history before_preview (160), trash preview
// (160) and the supersede conflictPreview (60) were raw slices — an
// astral character straddling the cut left a lone high surrogate that
// UTF-8 encoding silently rewrites to U+FFFD, and stored lone
// surrogates passed raw to the dashboard/receipt.
const lone = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

describe("body119 memory previews never split or pass lone surrogates", () => {
  it("history preview drops a straddling astral char whole, strips stored half-chars, keeps in-bounds pairs", () => {
    expect(previewOf(`${"a".repeat(159)}\u{1F600}tail`, 160)).toBe("a".repeat(159));
    expect(previewOf("kept \uD800gone \u{1F600} kept", 160)).toBe("kept gone \u{1F600} kept");
    expect(previewOf(`  a\n\n b ${"c".repeat(200)}`, 160)).not.toMatch(lone);
  });

  it("trash preview drops a straddling astral char whole and strips stored half-chars", () => {
    expect(collapsePreview(`${"a".repeat(159)}\u{1F600}tail`)).toBe("a".repeat(159));
    expect(collapsePreview("kept \uDC00gone \u{1F600} kept")).toBe("kept gone \u{1F600} kept");
  });

  it("conflict preview drops a straddling astral char whole, strips stored half-chars, tolerates null", () => {
    expect(conflictPreviewOf(`${"a".repeat(59)}\u{1F600}tail`)).toBe("a".repeat(59));
    expect(conflictPreviewOf("kept \uD800gone \u{1F600} kept")).toBe("kept gone \u{1F600} kept");
    expect(conflictPreviewOf(null)).toBe("");
    expect(conflictPreviewOf(undefined)).toBe("");
  });
});

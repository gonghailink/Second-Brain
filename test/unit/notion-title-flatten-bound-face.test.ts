/**
 * Brain214: extractPageTitle iterated every property key in the 8MiB
 * reply and flattenBlocks recursed/scanned crafted _children trees
 * without limit (brain209/212 already bounded reply depth, the no-body
 * path, and the block-children listing).
 */
import { describe, it, expect } from "vitest";
import { extractPageTitle, flattenBlocks } from "../../src/integrations/notion";

describe("notion title/flatten bound face (brain214)", () => {
  it("bounds the title property scan to the first 1024 keys", () => {
    const flood: Record<string, unknown> = {};
    for (let i = 0; i < 2000; i++) flood[`p${i}`] = { type: "number" };
    flood.title = { type: "title", title: [{ plain_text: "late" }] };
    expect(extractPageTitle({ properties: flood })).toBe("Untitled");
    const early: Record<string, unknown> = {
      title: { type: "title", title: [{ plain_text: "early \u{1F389}" }] },
    };
    for (let i = 0; i < 2000; i++) early[`p${i}`] = { type: "number" };
    expect(extractPageTitle({ properties: early })).toBe("early \u{1F389}");
  });

  it("truncates crafted _children recursion instead of overflowing", () => {
    let block: any = { type: "paragraph", paragraph: { rich_text: [{ plain_text: "leaf" }] } };
    for (let i = 0; i < 60; i++) {
      block = { type: "paragraph", paragraph: { rich_text: [{ plain_text: `lvl${i}` }] }, _children: [block] };
    }
    const out = flattenBlocks([block]);
    expect(out).toContain("lvl59");
    expect(out).not.toContain("leaf");
    const clean = flattenBlocks([{
      type: "bulleted_list_item", bulleted_list_item: { rich_text: [{ plain_text: "parent" }] },
      _children: [{ type: "bulleted_list_item", bulleted_list_item: { rich_text: [{ plain_text: "child" }] } }],
    }]);
    expect(clean).toBe("- parent\n  - child");
  });

  it("caps the block scan at 1000 entries", () => {
    const blocks = Array.from({ length: 5000 }, (_, i) => ({
      type: "paragraph", paragraph: { rich_text: [{ plain_text: `x${i}` }] },
    }));
    const out = flattenBlocks(blocks);
    expect(out).toContain("x999");
    expect(out).not.toContain("x1000");
  });
});

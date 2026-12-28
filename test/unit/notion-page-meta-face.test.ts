import { describe, it, expect, vi, afterEach } from "vitest";
import { extractPageTitle, buildPageContent, flattenBlocks } from "../../src/integrations/notion";
import { notionListPages } from "../../src/integrations/notion";

afterEach(() => vi.unstubAllGlobals());

describe("brain147 notion page meta face", () => {
  it("caps title/url in content and strips lone surrogates, astral kept", () => {
    const out = buildPageContent("T".repeat(5000) + "\uD800", "https://x/" + "u".repeat(5000), "body 😀");
    expect(out.length).toBeLessThan(3200);
    expect(out).not.toContain("\uFFFD");
    expect(out).toContain("body 😀");
    expect(extractPageTitle({ properties: { Name: { type: "title", title: [{ plain_text: 42 }, { plain_text: "Hi 😀\uD800" }] } } })).toBe("Hi 😀");
    expect(flattenBlocks([{ type: "paragraph", paragraph: { rich_text: [{ plain_text: { x: 1 } }, { plain_text: "ok" }] } }])).toBe("ok");
  });

  it("listing skips malformed/duplicate ids, bounds fields, bad cursor stays incomplete", async () => {
    const page = (id: unknown, extra: Record<string, unknown> = {}) => ({
      object: "page", id, last_edited_time: "2026-12-28T00:00:00.000Z",
      url: "https://notion.so/x", properties: { title: { type: "title", title: [{ plain_text: "P" }] } }, ...extra,
    });
    const bodies = [
      { results: [page("good-1"), page("good-1"), page("bad id"), page(123), page("x".repeat(200)),
        page("good-2", { url: "u".repeat(9000), last_edited_time: "t".repeat(9000) })],
        has_more: true, next_cursor: 42 },
    ];
    let i = 0;
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(bodies[i++]), { status: 200 })));
    const { pages, complete } = await notionListPages("tok");
    expect(pages.map(p => p.id)).toEqual(["good-1", "good-2"]);
    expect(pages[1].url.length).toBe(2048);
    expect(pages[1].lastEdited.length).toBe(64);
    expect(complete).toBe(false);
  });

  it("non-array results does not crash the listing", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ results: "nope", has_more: false }), { status: 200 })));
    const { pages, complete } = await notionListPages("tok");
    expect(pages).toEqual([]);
    expect(complete).toBe(true);
  });
});

/**
 * Brain212: a body-less Notion response bypassed the byte/depth caps
 * via res.json(), and the block listing
 * spread `results` whole (non-array threw; millions of tiny entries
 * inside the cap blew the spread/flatten walk) with an unvalidated
 * cursor. Search listing already sliced/validated; blocks now match.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { readNotionJsonCapped, notionFetchPageText } from "../../src/integrations/notion";

afterEach(() => vi.unstubAllGlobals());

const para = (text: string) => ({
  type: "paragraph",
  paragraph: { rich_text: [{ plain_text: text }] },
});

describe("brain212 notion block list face", () => {
  it("keeps clean astral text, rejects a body-less response", async () => {
    await expect(
      readNotionJsonCapped(new Response(JSON.stringify({ name: "页{[(😀)]}" }), { status: 200 })),
    ).resolves.toEqual({ name: "页{[(😀)]}" });

    await expect(readNotionJsonCapped(new Response(null, { status: 200 })))
      .rejects.toThrow(/no body/);
  });

  it("bounds block results to page_size and survives non-array results", async () => {
    const flood = {
      results: Array.from({ length: 5000 }, (_, i) => para(`line-${i}`)),
      has_more: false,
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(flood), { status: 200 })));
    const text = await notionFetchPageText("tok", "page-1");
    const lines = text.split("\n");
    expect(lines).toHaveLength(100);
    expect(lines[0]).toBe("line-0");
    expect(lines[99]).toBe("line-99");

    vi.stubGlobal("fetch", vi.fn(async () =>
      new Response(JSON.stringify({ results: { nope: true }, has_more: false }), { status: 200 })));
    await expect(notionFetchPageText("tok", "page-1")).resolves.toBe("");
  });

  it("bad cursor stops the block listing; a valid cursor continues it", async () => {
    const bodies = [
      { results: [para("a"), para("b")], has_more: true, next_cursor: 42 },
      { results: [para("c")], has_more: false },
    ];
    let i = 0;
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(bodies[i++]), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(notionFetchPageText("tok", "page-1")).resolves.toBe("a\nb");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const bodies2 = [
      { results: [para("a")], has_more: true, next_cursor: "cur-1" },
      { results: [para("b")], has_more: false },
    ];
    let j = 0;
    const urls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      urls.push(String(url));
      return new Response(JSON.stringify(bodies2[j++]), { status: 200 });
    }));
    await expect(notionFetchPageText("tok", "page-1")).resolves.toBe("a\nb");
    expect(urls).toHaveLength(2);
    expect(urls[1]).toContain("start_cursor=cur-1");
  });
});

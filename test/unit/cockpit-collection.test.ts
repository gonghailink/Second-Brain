import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error plain JS client, no types
import client from "../../public/js/cockpit-collection.js";

const catalogue = (over: Record<string, unknown> = {}) => ({
  sources: [
    { source: "unctad", entries: 12, latest_at: 1766534400000 },
    { source: "bls", entries: 3, latest_at: null },
  ],
  source_count: 2,
  total_entries: 15,
  ignition: "commander_order_only",
  scope: "session_workspaces",
  ...over,
});
const fake = (result: unknown, seen: any[] = []) => async (_u: string, init: any) => {
  seen.push(JSON.parse(init.body));
  return { ok: true, json: async () => ({ ok: true, result }) };
};

describe("cockpit collection panel frontend", () => {
  it("callCatalogue posts collection/catalogue and renders sources", async () => {
    const seen: any[] = [];
    const r = await client.callCatalogue(fake(catalogue(), seen));
    expect(seen).toEqual([{ column: "collection", method: "catalogue", args: [] }]);
    const html = client.renderCatalogue(r);
    expect(html).toContain("unctad");
    expect(html).toContain("2 源");
    expect(html).toContain("15");
    expect(html).toContain("点火需指挥官令");
  });

  it("empty catalogue renders honestly", () => {
    const html = client.renderCatalogue(
      catalogue({ sources: [], source_count: 0, total_entries: 0 }),
    );
    expect(html).toContain("暂无采集源");
  });

  it("malformed payloads refused whole (ignition/scope/count/total)", async () => {
    await expect(client.callCatalogue(fake(catalogue({ ignition: "auto" })))).rejects.toThrow("bad_collection_response");
    await expect(client.callCatalogue(fake(catalogue({ scope: "all" })))).rejects.toThrow("bad_collection_response");
    await expect(client.callCatalogue(fake(catalogue({ source_count: 9 })))).rejects.toThrow("bad_collection_response");
    await expect(client.callCatalogue(fake(catalogue({ total_entries: 99 })))).rejects.toThrow("bad_collection_response");
    await expect(
      client.callCatalogue(fake(catalogue({ sources: [{ source: "", entries: 1, latest_at: null }], source_count: 1, total_entries: 1 }))),
    ).rejects.toThrow("bad_collection_response");
  });

  it("source names escaped, no keys in client", () => {
    const html = client.renderCatalogue(
      catalogue({ sources: [{ source: "<script>x</script>", entries: 1, latest_at: null }], source_count: 1, total_entries: 1 }),
    );
    expect(html).not.toContain("<script>x");
    expect(html).toContain("&lt;script&gt;");
    const src = readFileSync("public/js/cockpit-collection.js", "utf8");
    expect(src).not.toMatch(/api[_-]?key|Bearer|secret/i);
  });

  it("index.html wires collection section and script; columns entry scrolls", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-collection-wrap"');
    expect(html).toContain('id="cockpit-collection"');
    expect(html).toContain('src="js/cockpit-collection.js"');
    const cols = readFileSync("public/js/cockpit-columns.js", "utf8");
    expect(cols).toContain("target: 'cockpit-collection-wrap'");
  });
});

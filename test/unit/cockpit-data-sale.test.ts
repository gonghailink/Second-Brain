import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error plain JS client, no types
import client from "../../public/js/cockpit-data-sale.js";

const catalogue = (over: Record<string, unknown> = {}) => ({
  families: [
    { source: "unctad", entries: 12, latest_at: 1766534400000 },
    { source: "bls", entries: 3, latest_at: null },
  ],
  total_entries: 15,
  sellable: 0,
  pricing: null,
  scope: "session_workspaces",
  ...over,
});
const gate = (over: Record<string, unknown> = {}) => ({
  sellable: false,
  sellable_count: 0,
  families: 2,
  blockers: ["PRICING_NULL", "NOT_UPLOADED"],
  pricing: null,
  transactions: 0,
  scope: "session_workspaces",
  ...over,
});
const fake = (result: unknown, seen: any[] = []) => async (_u: string, init: any) => {
  seen.push(JSON.parse(init.body));
  return { ok: true, json: async () => ({ ok: true, result }) };
};

describe("cockpit data-sale panel frontend", () => {
  it("callCatalogue posts data-sale/catalogue and renders families unsold", async () => {
    const seen: any[] = [];
    const r = await client.callCatalogue(fake(catalogue(), seen));
    expect(seen).toEqual([{ column: "data-sale", method: "catalogue", args: [] }]);
    const html = client.renderCatalogue(r);
    expect(html).toContain("unctad");
    expect(html).toContain("15");
    expect(html).toContain("暂未开放售卖");
    expect(html).toContain("价格待定");
  });

  it("callGate posts sellable_gate, blockers shown in Chinese", async () => {
    const seen: any[] = [];
    const r = await client.callGate(fake(gate(), seen));
    expect(seen[0].method).toBe("sellable_gate");
    const html = client.renderGate(r);
    expect(html).toContain("定价未定");
    expect(html).toContain("未上架");
    expect(html).toContain("交易 0");
  });

  it("malformed payloads refused whole (sellable/pricing/total mismatch)", async () => {
    await expect(client.callCatalogue(fake(catalogue({ sellable: 1 })))).rejects.toThrow("bad_data_sale_response");
    await expect(client.callCatalogue(fake(catalogue({ pricing: 9 })))).rejects.toThrow("bad_data_sale_response");
    await expect(client.callCatalogue(fake(catalogue({ total_entries: 99 })))).rejects.toThrow("bad_data_sale_response");
    await expect(client.callGate(fake(gate({ sellable: true })))).rejects.toThrow("bad_data_sale_response");
    await expect(client.callGate(fake(gate({ transactions: 1 })))).rejects.toThrow("bad_data_sale_response");
  });

  it("empty catalogue renders honest empty, source names escaped", () => {
    const html = client.renderCatalogue(catalogue({ families: [], total_entries: 0 }));
    expect(html).toContain("暂无数据族");
    const evil = client.renderCatalogue(
      catalogue({ families: [{ source: "<script>x</script>", entries: 1, latest_at: null }], total_entries: 1 }),
    );
    expect(evil).not.toContain("<script>");
    expect(evil).toContain("&lt;script&gt;");
  });

  it("html wires section, script and column target; no keys/polling", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-data-sale-wrap"');
    expect(html).toContain('id="cockpit-data-sale"');
    expect(html).toContain('src="js/cockpit-data-sale.js"');
    const cols = readFileSync("public/js/cockpit-columns.js", "utf8");
    expect(cols).toContain("target: 'cockpit-data-sale-wrap'");
    const src = readFileSync("public/js/cockpit-data-sale.js", "utf8");
    expect(src).not.toMatch(/setInterval|api[_-]?key/i);
  });
});

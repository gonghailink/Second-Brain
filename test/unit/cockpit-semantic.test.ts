import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error plain JS client, no types
import client from "../../public/js/cockpit-semantic.js";

const result = (over: Record<string, unknown> = {}) => ({
  query: "测试词",
  degraded: "embedding_degraded_keyword_fallback",
  model_hops: 0,
  hits: [
    { id: "e1", title: "标题一", source: "src-a", created_at: 1700000000000 },
    { id: "e2", title: "标题二", source: null, created_at: 1700000001000 },
  ],
  count: 2,
  scope: "session_workspaces",
  ...over,
});

describe("cockpit semantic panel frontend", () => {
  it("callSearch posts semantic-column/search trimmed", async () => {
    let body: any;
    const fakeFetch = async (_url: string, init: any) => {
      body = JSON.parse(init.body);
      return { ok: true, json: async () => ({ ok: true, result: result() }) };
    };
    const r = await client.callSearch(fakeFetch, " 测试词 ");
    expect(body).toEqual({ column: "semantic-column", method: "search", args: ["测试词", 20] });
    expect(r.count).toBe(2);
  });
  it("empty/overlong refused locally zero requests", async () => {
    let calls = 0;
    const fakeFetch = async () => { calls += 1; throw new Error("no"); };
    await expect(client.callSearch(fakeFetch, " ")).rejects.toThrow("EMPTY_QUERY");
    await expect(client.callSearch(fakeFetch, "x".repeat(501))).rejects.toThrow("QUERY_TOO_LONG");
    expect(calls).toBe(0);
  });
  it("malformed refused whole (degraded/count/scope/query/hit)", async () => {
    for (const bad of [
      result({ degraded: "semantic_ok" }),
      result({ count: 3 }),
      result({ scope: "all_users" }),
      result({ query: "别人" }),
      result({ model_hops: 1 }),
      result({ hits: [{ id: "", title: "x", source: null, created_at: 1 }], count: 1 }),
    ]) {
      const fakeFetch = async () => ({ ok: true, json: async () => ({ ok: true, result: bad }) });
      await expect(client.callSearch(fakeFetch, "测试词")).rejects.toThrow("bad_semantic_response");
    }
  });
  it("renderSearch degraded honest escaped", () => {
    const html = client.renderSearch(result({ hits: [{ id: "e1", title: "<b>x</b>", source: "s", created_at: 1 }], count: 1 }) as any);
    expect(html).toContain("语义降级");
    expect(html).toContain("关键词");
    expect(html).not.toContain("<b>x</b>");
  });
  it("index mounts semantic + columns target, no keys", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-semantic"');
    expect(html).toContain('id="cockpit-semantic-wrap"');
    expect(html).toContain("js/cockpit-semantic.js");
    expect(readFileSync("public/js/cockpit-columns.js", "utf8")).toContain("cockpit-semantic-wrap");
    expect(readFileSync("public/js/cockpit-semantic.js", "utf8")).not.toMatch(/api[_-]?key|secret|token/i);
  });
});

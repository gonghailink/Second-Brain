import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error plain JS client, no types
import client from "../../public/js/cockpit-junshi.js";

const result = (over: Record<string, unknown> = {}) => ({
  layer: "company",
  engine: "junshi",
  subject: "测试公司",
  verdict: "待补",
  color: "yellow",
  signals: 0,
  red: 0,
  green: 0,
  stale: 0,
  unlabelled: 0,
  reasons: ["NO_SIGNALS_PENDING"],
  helmsman_final: "pending",
  sold: false,
  supply: { entries: 3, events: 1, latest_at: null },
  scope: "session_workspaces",
  ...over,
});

describe("cockpit junshi panel frontend", () => {
  it("callAssess posts junshi/assess with layer+subject+no invented signals", async () => {
    let body: any;
    const fakeFetch = async (_url: string, init: any) => {
      body = JSON.parse(init.body);
      return { ok: true, json: async () => ({ ok: true, result: result() }) };
    };
    const r = await client.callAssess(fakeFetch, "company", " 测试公司 ");
    expect(body).toEqual({
      column: "junshi",
      method: "assess",
      args: ["company", "测试公司", []],
    });
    expect(r.verdict).toBe("待补");
  });

  it("bad layer / empty subject refused locally, zero requests", async () => {
    let calls = 0;
    const fakeFetch = async () => {
      calls += 1;
      throw new Error("should not fetch");
    };
    await expect(client.callAssess(fakeFetch, "nope", "x")).rejects.toThrow(
      "BAD_LAYER",
    );
    await expect(client.callAssess(fakeFetch, "state", "  ")).rejects.toThrow(
      "EMPTY_SUBJECT",
    );
    expect(calls).toBe(0);
  });

  it("malformed payload refused whole (sold / verdict / subject mismatch)", async () => {
    for (const bad of [
      result({ sold: true }),
      result({ verdict: "通过" }),
      result({ subject: "别人" }),
      result({ helmsman_final: "done" }),
    ]) {
      const fakeFetch = async () => ({
        ok: true,
        json: async () => ({ ok: true, result: bad }),
      });
      await expect(
        client.callAssess(fakeFetch, "company", "测试公司"),
      ).rejects.toThrow("bad_junshi_response");
    }
  });

  it("renderAssess: zh layer, verdict colour, 终裁待定不售卖, escaped", () => {
    const html = client.renderAssess(
      result({ subject: "<b>x</b>" }) as any,
    );
    expect(html).toContain("普通公司");
    expect(html).toContain("待补 · 黄");
    expect(html).toContain("掌舵人终裁待定");
    expect(html).toContain("不售卖");
    expect(html).toContain("NO_SIGNALS_PENDING");
    expect(html).not.toContain("<b>x</b>");
  });

  it("index.html mounts junshi section + script, no keys", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-junshi"');
    expect(html).toContain("js/cockpit-junshi.js");
    const js = readFileSync("public/js/cockpit-junshi.js", "utf8");
    expect(js).not.toMatch(/api[_-]?key|secret|token/i);
  });
});

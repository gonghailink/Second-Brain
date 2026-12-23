import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error plain JS client, no types
import client from "../../public/js/cockpit-guanshi.js";

const result = (over: Record<string, unknown> = {}) => ({
  question: "测试问题",
  verdict: "待补",
  screening_only: true,
  helmsman_final: "pending",
  degraded: "embedding_degraded_keyword_fallback",
  model_hops: 0,
  independent_sources: 2,
  sources: [
    { id: "e1", source: "src-a", created_at: 1 },
    { id: "e2", source: "src-b", created_at: 2 },
  ],
  missing_signals: ["independent_sources_2_of_3"],
  reasons: ["screening_face_only_no_final_verdict"],
  scope: "session_workspaces_team_internal",
  ...over,
});

describe("cockpit guanshi panel frontend", () => {
  it("callAsk posts guanshi/ask with trimmed question", async () => {
    let body: any;
    const fakeFetch = async (_url: string, init: any) => {
      body = JSON.parse(init.body);
      return { ok: true, json: async () => ({ ok: true, result: result() }) };
    };
    const r = await client.callAsk(fakeFetch, " 测试问题 ");
    expect(body).toEqual({ column: "guanshi", method: "ask", args: ["测试问题", 20] });
    expect(r.verdict).toBe("待补");
  });

  it("empty / overlong question refused locally, zero requests", async () => {
    let calls = 0;
    const fakeFetch = async () => { calls += 1; throw new Error("no"); };
    await expect(client.callAsk(fakeFetch, "  ")).rejects.toThrow("EMPTY_QUESTION");
    await expect(client.callAsk(fakeFetch, "x".repeat(501))).rejects.toThrow("QUESTION_TOO_LONG");
    expect(calls).toBe(0);
  });

  it("malformed payload refused whole (verdict/scope/source count)", async () => {
    for (const bad of [
      result({ verdict: "过" }),
      result({ screening_only: false }),
      result({ helmsman_final: "done" }),
      result({ independent_sources: 3 }),
      result({ question: "别人" }),
    ]) {
      const fakeFetch = async () => ({ ok: true, json: async () => ({ ok: true, result: bad }) });
      await expect(client.callAsk(fakeFetch, "测试问题")).rejects.toThrow("bad_guanshi_response");
    }
  });

  it("renderAsk: 待补, 独立来源, 终裁待定, escaped, no raw content claim", () => {
    const html = client.renderAsk(result({ question: "<b>x</b>" }) as any);
    expect(html).toContain("待补 · 黄");
    expect(html).toContain("独立来源 2/3");
    expect(html).toContain("掌舵人终裁待定");
    expect(html).toContain("不出原文");
    expect(html).not.toContain("<b>x</b>");
  });

  it("index.html mounts guanshi section + script, columns target wired, no keys", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-guanshi"');
    expect(html).toContain('id="cockpit-guanshi-wrap"');
    expect(html).toContain("js/cockpit-guanshi.js");
    const cols = readFileSync("public/js/cockpit-columns.js", "utf8");
    expect(cols).toContain("cockpit-guanshi-wrap");
    expect(cols).toContain("cockpit-junshi-wrap");
    const js = readFileSync("public/js/cockpit-guanshi.js", "utf8");
    expect(js).not.toMatch(/api[_-]?key|secret|token/i);
  });
});

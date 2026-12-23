import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error plain JS client, no types
import client from "../../public/js/cockpit-brain.js";

const nav = (over: Record<string, unknown> = {}) => ({
  workspaces: [
    { workspace_id: "ws-a", role: "owner", entries: 3 },
    { workspace_id: "ws-b", role: "member", entries: 2 },
  ],
  total_entries: 5,
  scope: "session_workspaces",
  ...over,
});
const entry = (over: Record<string, unknown> = {}) => ({
  ok: true, id: "e1", content: "正文", truncated: false,
  source: "manual", workspace_id: "ws-a", created_at: 1,
  scope: "session_workspaces", price: null, ...over,
});

describe("cockpit brain panel frontend", () => {
  it("callNavigate posts brain-article/navigate, total=sum", async () => {
    let body: any;
    const fakeFetch = async (_u: string, init: any) => {
      body = JSON.parse(init.body);
      return { ok: true, json: async () => ({ ok: true, result: nav() }) };
    };
    const r = await client.callNavigate(fakeFetch);
    expect(body).toEqual({ column: "brain-article", method: "navigate", args: [] });
    expect(r.total_entries).toBe(5);
  });

  it("callRead posts id trimmed; empty/overlong refused zero requests", async () => {
    let body: any; let calls = 0;
    const fakeFetch = async (_u: string, init: any) => {
      calls += 1; body = JSON.parse(init.body);
      return { ok: true, json: async () => ({ ok: true, result: entry() }) };
    };
    await client.callRead(fakeFetch, " e1 ");
    expect(body).toEqual({ column: "brain-article", method: "read", args: ["e1"] });
    await expect(client.callRead(fakeFetch, " ")).rejects.toThrow("EMPTY_ID");
    await expect(client.callRead(fakeFetch, "x".repeat(121))).rejects.toThrow("ID_TOO_LONG");
    expect(calls).toBe(1);
  });

  it("malformed payloads refused whole", async () => {
    for (const bad of [nav({ total_entries: 9 }), nav({ scope: "all" }),
      nav({ workspaces: [{ workspace_id: "ws-a", role: "owner", entries: -1 }] })]) {
      const f = async () => ({ ok: true, json: async () => ({ ok: true, result: bad }) });
      await expect(client.callNavigate(f)).rejects.toThrow("bad_brain_response");
    }
    for (const bad of [entry({ id: "e2" }), entry({ price: 1 }),
      entry({ truncated: true }), entry({ content: "x".repeat(4001) })]) {
      const f = async () => ({ ok: true, json: async () => ({ ok: true, result: bad }) });
      await expect(client.callRead(f, "e1")).rejects.toThrow("bad_brain_response");
    }
  });

  it("render: counts, escaped content, scope note", () => {
    const h = client.renderNavigate(nav() as any);
    expect(h).toContain("条目 5"); expect(h).toContain("ws-a");
    const e = client.renderEntry(entry({ content: "<b>x</b>" }) as any);
    expect(e).not.toContain("<b>x</b>"); expect(e).toContain("本人工作区");
  });

  it("index mounts brain section+script, columns target, no keys", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-brain"');
    expect(html).toContain('id="cockpit-brain-wrap"');
    expect(html).toContain("js/cockpit-brain.js");
    expect(readFileSync("public/js/cockpit-columns.js", "utf8")).toContain("cockpit-brain-wrap");
    expect(readFileSync("public/js/cockpit-brain.js", "utf8")).not.toMatch(/api[_-]?key|secret|token/i);
  });
});

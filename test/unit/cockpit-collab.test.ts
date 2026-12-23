import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error plain JS client, no types
import client from "../../public/js/cockpit-collab.js";

const status = (over: Record<string, unknown> = {}) => ({
  light: "green", members: 3, workspaces: 1, latest_at: 1766534400000,
  realtime: false, poll_interval: "2min_ledger", scope: "session_workspaces", ...over,
});
const poll = (over: Record<string, unknown> = {}) => ({
  events: [{ id: "ev-1", entry_id: "en-1", actor_id: "usr-1", event: "created", created_at: 1766534400000 }],
  cursor: 1766534400000, limit: 50, scope: "session_workspaces", ...over,
});
const okFetch = (result: unknown, capture?: (b: any) => void) =>
  async (_url: string, init: any) => {
    if (capture) capture(JSON.parse(init.body));
    return { ok: true, json: async () => ({ ok: true, result }) };
  };

describe("cockpit collab-chat panel frontend", () => {
  it("callStatus posts collab-chat/status_light and renders honest light", async () => {
    let body: any;
    const r = await client.callStatus(okFetch(status(), (b) => (body = b)));
    expect(body).toEqual({ column: "collab-chat", method: "status_light", args: [] });
    const html = client.renderStatus(r);
    expect(html).toContain("协同活跃");
    expect(html).toContain("成员 3");
    expect(html).toContain("2分钟轮询");
    expect(html).toContain("非实时");
  });
  it("grey/yellow lights render honestly, never fake green", async () => {
    const grey = await client.callStatus(okFetch(status({ light: "grey", latest_at: null })));
    expect(client.renderStatus(grey)).toContain("暂无活动");
    const yellow = await client.callStatus(okFetch(status({ light: "yellow" })));
    expect(client.renderStatus(yellow)).toContain("活动已久");
  });
  it("callPoll posts cursor+clamped limit, renders metadata only", async () => {
    let body: any;
    const r = await client.callPoll(okFetch(poll(), (b) => (body = b)), 100, 9999);
    expect(body).toEqual({ column: "collab-chat", method: "poll", args: [100, 200] });
    const html = client.renderPoll(r);
    expect(html).toContain("created");
    expect(html).toContain("usr-1");
    const empty = await client.callPoll(okFetch(poll({ events: [], cursor: 0 })), 0, 50);
    expect(client.renderPoll(empty)).toContain("暂无协同事件");
  });
  it("garbage cursor refused locally, zero requests", async () => {
    let calls = 0;
    const fake = async () => { calls += 1; throw new Error("should not fetch"); };
    await expect(client.callPoll(fake, -1, 50)).rejects.toThrow("BAD_CURSOR");
    await expect(client.callPoll(fake, "x", 50)).rejects.toThrow("BAD_CURSOR");
    expect(calls).toBe(0);
  });
  it("malformed payloads refused whole (fail-closed)", async () => {
    await expect(client.callStatus(okFetch(status({ realtime: true })))).rejects.toThrow("bad_collab_response");
    await expect(client.callStatus(okFetch(status({ light: "blue" })))).rejects.toThrow("bad_collab_response");
    await expect(client.callStatus(okFetch(status({ scope: "all" })))).rejects.toThrow("bad_collab_response");
    await expect(client.callPoll(okFetch(poll({ events: [{ id: "ev-1" }] })), 0, 50)).rejects.toThrow("bad_collab_response");
    await expect(client.callPoll(okFetch(poll({ cursor: "x" })), 0, 50)).rejects.toThrow("bad_collab_response");
  });
  it("index.html wires collab section+script, columns entry scrolls", () => {
    const html = readFileSync(new URL("../../public/index.html", import.meta.url), "utf8");
    expect(html).toContain('id="cockpit-collab-wrap"');
    expect(html).toContain('id="cockpit-collab"');
    expect(html).toContain("js/cockpit-collab.js");
    const cols = readFileSync(new URL("../../public/js/cockpit-columns.js", import.meta.url), "utf8");
    expect(cols).toContain("target: 'cockpit-collab-wrap'");
    const src = readFileSync(new URL("../../public/js/cockpit-collab.js", import.meta.url), "utf8");
    expect(src).not.toMatch(/api[_-]?key|secret/i);
  });
});

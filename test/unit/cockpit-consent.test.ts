import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error plain JS client, no types
import client from "../../public/js/cockpit-consent.js";

const consent = (over: Record<string, unknown> = {}) => ({
  ok: true, scope: "aggregate_opt_in", consent: true, event_id: "ev-1", price: null, ...over,
});
const aggregate = (over: Record<string, unknown> = {}) => ({
  ok: true, groups: [{ source: "manual", entries: 3 }], total_entries: 3,
  aggregate_shared: false, consent_required: true, min_group: 50,
  scope: "session_workspaces", price: null, ...over,
});
const exp = (over: Record<string, unknown> = {}) => ({
  owner: "usr-1", groups: [{ workspace_id: "ws-1", source: "manual", entries: 3, latest_at: 1766534400000 }],
  total_entries: 3, raw_content_included: false, admin_can_read_others_raw: false,
  scope: "session_workspaces", ...over,
});
const okFetch = (result: unknown, capture?: (b: any) => void) =>
  async (_url: string, init: any) => {
    if (capture) capture(JSON.parse(init.body));
    return { ok: true, json: async () => ({ ok: true, result }) };
  };

describe("cockpit consent panel frontend", () => {
  it("callSetConsent posts sovereignty/set_consent, renders granted/revoked", async () => {
    let body: any;
    const r = await client.callSetConsent(okFetch(consent(), (b) => (body = b)), "aggregate_opt_in", true);
    expect(body).toEqual({ column: "user-data-sovereignty", method: "set_consent", args: ["aggregate_opt_in", true] });
    expect(client.renderConsent(r)).toContain("脱敏聚合");
    expect(client.renderConsent(r)).toContain("已同意");
    const off = await client.callSetConsent(okFetch(consent({ scope: "own_data_export", consent: false })), "own_data_export", false);
    expect(client.renderConsent(off)).toContain("已撤回");
  });
  it("garbage scope/consent refused locally, zero requests", async () => {
    let calls = 0;
    const fake = async () => { calls += 1; throw new Error("should not fetch"); };
    await expect(client.callSetConsent(fake, "all", true)).rejects.toThrow("BAD_CONSENT");
    await expect(client.callSetConsent(fake, "aggregate_opt_in", "yes")).rejects.toThrow("BAD_CONSENT");
    expect(calls).toBe(0);
  });
  it("callAggregate renders groups, shared=false + consent gate honest", async () => {
    let body: any;
    const r = await client.callAggregate(okFetch(aggregate(), (b) => (body = b)));
    expect(body).toEqual({ column: "user-data-sovereignty", method: "aggregate", args: [] });
    const html = client.renderAggregate(r);
    expect(html).toContain("manual");
    expect(html).toContain("未共享");
    expect(html).toContain("50");
  });
  it("callExport renders metadata only, no raw content claim", async () => {
    const r = await client.callExport(okFetch(exp()));
    const html = client.renderExport(r);
    expect(html).toContain("ws-1");
    expect(html).toContain("不含原文");
    expect(html).toContain("管理员不可读他人原文");
  });
  it("malformed payloads refused whole (fail-closed)", async () => {
    await expect(client.callSetConsent(okFetch(consent({ price: 1 })), "aggregate_opt_in", true)).rejects.toThrow("bad_consent_response");
    await expect(client.callSetConsent(okFetch(consent({ consent: false })), "aggregate_opt_in", true)).rejects.toThrow("bad_consent_response");
    await expect(client.callAggregate(okFetch(aggregate({ aggregate_shared: true })))).rejects.toThrow("bad_consent_response");
    await expect(client.callAggregate(okFetch(aggregate({ total_entries: 9 })))).rejects.toThrow("bad_consent_response");
    await expect(client.callExport(okFetch(exp({ raw_content_included: true })))).rejects.toThrow("bad_consent_response");
    await expect(client.callExport(okFetch(exp({ admin_can_read_others_raw: true })))).rejects.toThrow("bad_consent_response");
  });
  it("index.html wires consent section+script, columns entry scrolls, no keys", () => {
    const html = readFileSync(new URL("../../public/index.html", import.meta.url), "utf8");
    expect(html).toContain('id="cockpit-consent-wrap"');
    expect(html).toContain('id="cockpit-consent"');
    expect(html).toContain("js/cockpit-consent.js");
    const cols = readFileSync(new URL("../../public/js/cockpit-columns.js", import.meta.url), "utf8");
    expect(cols).toContain("target: 'cockpit-consent-wrap'");
    const src = readFileSync(new URL("../../public/js/cockpit-consent.js", import.meta.url), "utf8");
    expect(src).not.toMatch(/api[_-]?key|secret/i);
    expect(src).toContain("默认关");
  });
});

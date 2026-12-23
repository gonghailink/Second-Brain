import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error plain JS client, no types
import client from "../../public/js/cockpit-matrix.js";

const group = (over: Record<string, unknown> = {}) => ({
  ok: true, group_id: "grp-abc123def4567", name: "矩阵群", event_id: "ev-1", price: null, ...over,
});
const wrote = (over: Record<string, unknown> = {}) => ({
  ok: true, group_id: "grp-abc123def4567", event_id: "ev-2", price: null, ...over,
});
const audit = (over: Record<string, unknown> = {}) => ({
  switch: "off_default",
  circles: ["platform", "vendor", "user"],
  third_party_ai: "labelled_restricted_auditable_removable",
  key_storage: "user_layer_never_bus",
  events: [{ id: "ev-1", entry_id: "en-1", actor_id: "usr-1", event: "matrix_group_created", created_at: 1766534400000 }],
  limit: 50, scope: "session_workspaces", ...over,
});
const okFetch = (result: unknown, capture?: (b: any) => void) =>
  async (_url: string, init: any) => {
    if (capture) capture(JSON.parse(init.body));
    return { ok: true, json: async () => ({ ok: true, result }) };
  };

describe("cockpit matrix-social panel frontend", () => {
  it("callCreateGroup posts matrix-social/create_group trimmed", async () => {
    let body: any;
    const r = await client.callCreateGroup(okFetch(group(), (b) => (body = b)), " 矩阵群 ");
    expect(body).toEqual({ column: "matrix-social", method: "create_group", args: ["矩阵群"] });
    expect(client.renderGroup(r)).toContain("已建群");
  });
  it("garbage refused locally, zero requests", async () => {
    let calls = 0;
    const fake = async () => { calls += 1; throw new Error("should not fetch"); };
    await expect(client.callCreateGroup(fake, "  ")).rejects.toThrow("EMPTY_NAME");
    await expect(client.callCreateGroup(fake, "x".repeat(81))).rejects.toThrow("NAME_TOO_LONG");
    await expect(client.callMember(fake, "add_member", "!!", "usr-1")).rejects.toThrow("BAD_GROUP_ID");
    await expect(client.callMember(fake, "add_member", "grp-abc123", " ")).rejects.toThrow("EMPTY_TARGET");
    await expect(client.callPost(fake, "grp-abc123", " ")).rejects.toThrow("EMPTY_TEXT");
    await expect(client.callMember(fake, "kick", "grp-abc123", "usr-1")).rejects.toThrow("BAD_ACTION");
    expect(calls).toBe(0);
  });
  it("member/post post correct args and validate group echo", async () => {
    let body: any;
    const r = await client.callMember(okFetch(wrote(), (b) => (body = b)), "add_member", "grp-abc123def4567", "usr-2");
    expect(body).toEqual({ column: "matrix-social", method: "add_member", args: ["grp-abc123def4567", "usr-2"] });
    expect(client.renderWrite(r, "add_member")).toContain("已加成员");
    const p = await client.callPost(okFetch(wrote()), "grp-abc123def4567", "大家好");
    expect(client.renderWrite(p, "post")).toContain("已发帖");
  });
  it("needs_entitlement refusal surfaces, never fake success (switch default off)", async () => {
    const fake = okFetch({ ok: false, reason: "needs_entitlement", feature: "matrix_social", price: null });
    await expect(client.callCreateGroup(fake, "矩阵群")).rejects.toThrow("needs_entitlement");
  });
  it("malformed payloads refused whole (fail-closed)", async () => {
    await expect(client.callCreateGroup(okFetch(group({ price: 100 })), "矩阵群")).rejects.toThrow("bad_matrix_response");
    await expect(client.callPost(okFetch(wrote({ group_id: "grp-other9999999" })), "grp-abc123def4567", "hi")).rejects.toThrow("bad_matrix_response");
    await expect(client.callAudit(okFetch(audit({ switch: "on" })))).rejects.toThrow("bad_matrix_response");
    await expect(client.callAudit(okFetch(audit({ key_storage: "bus" })))).rejects.toThrow("bad_matrix_response");
  });
  it("callAudit renders switch-off guardrails, escaped", async () => {
    let body: any;
    const r = await client.callAudit(okFetch(audit({
      events: [{ id: "ev-2", entry_id: "en-1", actor_id: "<script>", event: "matrix_group_posted", created_at: 1766534400000 }],
    }), (b) => (body = b)));
    expect(body).toEqual({ column: "matrix-social", method: "audit_log", args: [50] });
    const html = client.renderAudit(r);
    expect(html).toContain("开关默认关");
    expect(html).toContain("第三方AI标明身份");
    expect(html).not.toContain("<script>");
  });
  it("index.html wires matrix section + script, columns entry targets it", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-matrix-wrap"');
    expect(html).toContain('id="cockpit-matrix"');
    expect(html).toContain("js/cockpit-matrix.js");
    expect(readFileSync("public/js/cockpit-columns.js", "utf8")).toContain("target: 'cockpit-matrix-wrap'");
  });
});

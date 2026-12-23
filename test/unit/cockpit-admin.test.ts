import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error plain JS client, no types
import client from "../../public/js/cockpit-admin.js";

const superset = (over: Record<string, unknown> = {}) => ({
  ok: true,
  verified: false,
  complete: true,
  columns_total: 20,
  reachable: 20,
  missing: [],
  missing_catalog: [],
  methods_total: 79,
  methods_injected: 79,
  missing_methods: [],
  role: "admin",
  price: null,
  ...over,
});
const audit = (over: Record<string, unknown> = {}) => ({
  events: [
    {
      id: "ev1",
      actor_id: "u1",
      event: "admin_superset_action",
      payload: { action: "review", target: "chart", quota: null, reason: "ok", price: null },
      created_at: 1766534400000,
    },
  ],
  limit: 50,
  scope: "admin_panel",
  price: null,
  ...over,
});
const fake = (result: unknown, seen: any[] = []) => async (_u: string, init: any) => {
  seen.push(JSON.parse(init.body));
  return { ok: true, json: async () => ({ ok: true, result }) };
};

describe("cockpit admin panel frontend", () => {
  it("superset check posts admin-superset/superset_check and renders counts", async () => {
    const seen: any[] = [];
    const r = await client.callSuperset(fake(superset(), seen));
    expect(seen).toEqual([{ column: "admin-superset", method: "superset_check", args: [] }]);
    const html = client.renderSuperset(r);
    expect(html).toContain("20/20");
    expect(html).toContain("79/79");
    expect(html).toContain("管理员超集");
  });

  it("audit log renders events; empty honest; member scope labelled", async () => {
    const seen: any[] = [];
    const r = await client.callAudit(fake(audit(), seen));
    expect(seen).toEqual([{ column: "admin-superset", method: "audit_log", args: [50] }]);
    expect(client.renderAudit(r)).toContain("review");
    expect(client.renderAudit(audit({ events: [] }))).toContain("暂无管理员审计");
    expect(client.renderAudit(audit({ scope: "session_user" }))).toContain("仅本人");
  });

  it("admin_action posts action/target/opts and echoes; admin_only surfaced not faked", async () => {
    const seen: any[] = [];
    const ok = { ok: true, action: "set_quota", target: "u2", quota: 10, event_id: "ev9", audit: "admin_events", price: null };
    const r = await client.callAction("set_quota", "u2", { quota: 10, reason: "cap" }, fake(ok, seen));
    expect(seen).toEqual([
      { column: "admin-superset", method: "admin_action", args: ["set_quota", "u2", { quota: 10, reason: "cap" }] },
    ]);
    expect(client.renderAction(r)).toContain("已记录");
    const denied = await client.callAction(
      "review", "chart", {},
      fake({ ok: false, reason: "admin_only", price: null }),
    );
    expect(client.renderAction(denied)).toContain("admin_only");
  });

  it("garbage action/target/quota refused locally, zero requests", async () => {
    let calls = 0;
    const counting = async () => { calls++; throw new Error("must not call"); };
    await expect(client.callAction("delete_all", "x", {}, counting)).rejects.toThrow("bad_admin_action");
    await expect(client.callAction("review", "  ", {}, counting)).rejects.toThrow("bad_admin_action");
    await expect(client.callAction("set_quota", "u2", {}, counting)).rejects.toThrow("bad_admin_action");
    await expect(client.callAction("set_quota", "u2", { quota: -1 }, counting)).rejects.toThrow("bad_admin_action");
    expect(calls).toBe(0);
  });

  it("malformed payloads refused whole (counts/price/scope/echo)", async () => {
    await expect(client.callSuperset(fake(superset({ reachable: 19 })))).rejects.toThrow("bad_admin_response");
    await expect(client.callSuperset(fake(superset({ price: 1 })))).rejects.toThrow("bad_admin_response");
    await expect(client.callSuperset(fake(superset({ complete: false })))).rejects.toThrow("bad_admin_response");
    await expect(client.callAudit(fake(audit({ scope: "all" })))).rejects.toThrow("bad_admin_response");
    await expect(
      client.callAction("review", "chart", {}, fake({ ok: true, action: "audit", target: "chart", quota: null, event_id: "e", audit: "admin_events", price: null })),
    ).rejects.toThrow("bad_admin_response");
  });

  it("targets escaped, no keys in client; index + columns wired", () => {
    const html = client.renderAudit(
      audit({ events: [{ id: "e", actor_id: "u", event: "admin_superset_action", payload: { action: "review", target: "<script>x</script>", price: null }, created_at: 1 }] }),
    );
    expect(html).not.toContain("<script>x");
    expect(html).toContain("&lt;script&gt;");
    const src = readFileSync("public/js/cockpit-admin.js", "utf8");
    expect(src).not.toMatch(/api[_-]?key|Bearer|secret/i);
    const page = readFileSync("public/index.html", "utf8");
    expect(page).toContain('id="cockpit-admin-wrap"');
    expect(page).toContain('src="js/cockpit-admin.js"');
    const cols = readFileSync("public/js/cockpit-columns.js", "utf8");
    expect(cols).toContain("target: 'cockpit-admin-wrap'");
  });
});

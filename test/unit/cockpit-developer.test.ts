import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import client from "../../public/js/cockpit-developer.js";

const pending = (over: Record<string, unknown> = {}) => ({
  dev_id: "dev-a",
  status: "pending",
  application_id: "app-1",
  scopes: ["mcp_interface", "public_api"],
  ladder: 0,
  size_threshold: null,
  switch: "off_default",
  next: "platform_review",
  interface_only: true,
  workspaces: 1,
  scope: "session_user",
  ...over,
});
const rejected = (over: Record<string, unknown> = {}) => ({
  dev_id: "dev-a",
  status: "rejected",
  reason: "CAPABILITY_GATE",
  capability_ok: false,
  compliance_ok: true,
  switch: "off_default",
  scope: "session_user",
  ...over,
});
const iface = (over: Record<string, unknown> = {}) => ({
  dev_id: "dev-a",
  scope: "public_api",
  allowed: false,
  reason: "NOT_APPROVED",
  application_status: "pending",
  switch: "off_default",
  interface_only: true,
  scope_note: "session_user",
  ...over,
});
const fake = (result: unknown, seen: any[] = []) => async (_u: string, init: any) => {
  seen.push(JSON.parse(init.body));
  return { ok: true, json: async () => ({ ok: true, result }) };
};

describe("cockpit developer-ecosystem panel frontend", () => {
  it("callApply posts developer-ecosystem/apply and renders pending honestly", async () => {
    const seen: any[] = [];
    const r = await client.callApply("dev-a", true, true, ["public_api", "mcp_interface"], fake(pending(), seen));
    expect(seen).toEqual([
      { column: "developer-ecosystem", method: "apply", args: ["dev-a", true, true, ["public_api", "mcp_interface"]] },
    ]);
    const html = client.renderApply(r);
    expect(html).toContain("待平台审核");
    expect(html).toContain("开关默认关");
    expect(html).toContain("只接接口");
  });

  it("rejected apply and call_interface denial render honestly, never allowed", async () => {
    const r = await client.callApply("dev-a", false, true, ["public_api"], fake(rejected()));
    expect(client.renderApply(r)).toContain("未通过能力门");
    const seen: any[] = [];
    const c = await client.callInterface("dev-a", "public_api", fake(iface(), seen));
    expect(seen).toEqual([
      { column: "developer-ecosystem", method: "call_interface", args: ["dev-a", "public_api"] },
    ]);
    const html = client.renderInterface(c);
    expect(html).toContain("接口未开通");
    expect(html).toContain("待审核");
  });

  it("forbidden/unknown scopes and garbage dev id refused locally, zero requests", async () => {
    let calls = 0;
    const counting = async () => { calls++; throw new Error("must_not_call"); };
    await expect(client.callApply("dev-a", true, true, ["gw_bus"], counting)).rejects.toThrow("bad_developer_request");
    await expect(client.callApply("dev-a", true, true, [], counting)).rejects.toThrow("bad_developer_request");
    await expect(client.callInterface("dev-a", "credentials", counting)).rejects.toThrow("bad_developer_request");
    await expect(client.callApply("<script>", true, true, ["public_api"], counting)).rejects.toThrow("bad_developer_request");
    expect(calls).toBe(0);
  });

  it("malformed payloads refused whole (switch/allowed/interface_only/scopes)", async () => {
    await expect(client.callApply("dev-a", true, true, ["public_api"], fake(pending({ switch: "on" })))).rejects.toThrow("bad_developer_response");
    await expect(client.callApply("dev-a", true, true, ["public_api"], fake(pending({ interface_only: false })))).rejects.toThrow("bad_developer_response");
    await expect(client.callApply("dev-a", true, true, ["public_api"], fake(pending({ scopes: ["gw_bus"] })))).rejects.toThrow("bad_developer_response");
    await expect(client.callInterface("dev-a", "public_api", fake(iface({ allowed: true })))).rejects.toThrow("bad_developer_response");
    await expect(client.callInterface("dev-a", "public_api", fake(iface({ application_status: "approved", reason: "SWITCH_OFF", switch: "on" })))).rejects.toThrow("bad_developer_response");
  });

  it("dev id escaped, no keys in client; index wires section+script, columns scroll", () => {
    const html = client.renderApply(pending({ dev_id: "<script>x</script>" }));
    expect(html).not.toContain("<script>x");
    expect(html).toContain("&lt;script&gt;");
    const src = readFileSync("public/js/cockpit-developer.js", "utf8");
    expect(src).not.toMatch(/api[_-]?key|Bearer|secret/i);
    const idx = readFileSync("public/index.html", "utf8");
    expect(idx).toContain('id="cockpit-developer-wrap"');
    expect(idx).toContain('id="cockpit-developer"');
    expect(idx).toContain('src="js/cockpit-developer.js"');
    const cols = readFileSync("public/js/cockpit-columns.js", "utf8");
    expect(cols).toContain("target: 'cockpit-developer-wrap'");
  });
});

describe("developer review frontend", () => {
  it("callApplications/callReview post review face, render approve buttons", async () => {
    const seen: any[] = [];
    const list = { ok: true, switch: "off_default", scope: "admin_panel", price: null,
      applications: [{ application_id: "app-1", applicant_id: "usr-m", dev_id: "dev-a", status: "pending", scopes: ["public_api"], created_at: 100 }] };
    const r = await client.callApplications(fake(list, seen));
    expect(seen[0]).toEqual({ column: "developer-ecosystem", method: "applications", args: [] });
    const html = client.renderApplications(r);
    expect(html).toContain("待审核");
    expect(html).toContain('data-dev-review="approve"');
    const seen2: any[] = [];
    const ok = { ok: true, application_id: "app-1", dev_id: "dev-a", status: "approved", event_id: "e1", switch: "off_default", interface_only: true, price: null };
    await client.callReview("app-1", "approve", fake(ok, seen2));
    expect(seen2[0]).toEqual({ column: "developer-ecosystem", method: "review", args: ["app-1", "approve"] });
    await expect(client.callReview("app-1", "bogus", fake(ok))).rejects.toThrow("bad_developer_request");
    await expect(client.callReview("app-1", "approve", fake({ ok: false, reason: "admin_only", price: null }))).rejects.toThrow("admin_only");
  });
});

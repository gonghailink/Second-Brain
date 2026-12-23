import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error plain JS client, no types
import client from "../../public/js/cockpit-auth.js";

const session = (over: Record<string, unknown> = {}) => ({
  ok: true,
  user_id: "usr-abc123",
  role: "member",
  session_role: "member",
  workspaces: 2,
  session_exp: 1767225600,
  ...over,
});
const authz = (over: Record<string, unknown> = {}) => ({
  ok: true,
  allowed: true,
  column: "chart",
  reason: "basic_free",
  price: null,
  ...over,
});
const fake = (result: unknown, seen: any[] = []) => async (_u: string, init: any) => {
  seen.push(JSON.parse(init.body));
  return { ok: true, json: async () => ({ ok: true, result }) };
};

describe("cockpit auth panel frontend", () => {
  it("callVerify posts auth/verify_session and renders session honestly", async () => {
    const seen: any[] = [];
    const r = await client.callVerify(fake(session(), seen));
    expect(seen).toEqual([{ column: "auth", method: "verify_session", args: [] }]);
    const html = client.renderSession(r);
    expect(html).toContain("usr-abc123");
    expect(html).toContain("成员");
    expect(html).toContain("工作区 2");
    expect(html).toContain("注册/登录走公开面");
  });

  it("callAuthorize posts column, renders verdict; garbage column zero requests", async () => {
    const seen: any[] = [];
    const r = await client.callAuthorize("chart", fake(authz(), seen));
    expect(seen).toEqual([{ column: "auth", method: "authorize", args: ["chart"] }]);
    expect(client.renderAuthorize(r)).toContain("允许");
    const denied = client.renderAuthorize(
      authz({ allowed: false, column: "data-sale", reason: "needs_entitlement" }),
    );
    expect(denied).toContain("未开通");
    let called = 0;
    await expect(
      client.callAuthorize("<script>", async () => {
        called++;
        throw new Error("should not fetch");
      }),
    ).rejects.toThrow("bad_column");
    expect(called).toBe(0);
  });

  it("malformed payloads refused whole (role/workspaces/exp/price/echo)", async () => {
    await expect(client.callVerify(fake(session({ role: "root" })))).rejects.toThrow(
      "bad_auth_response",
    );
    await expect(client.callVerify(fake(session({ workspaces: 0 })))).rejects.toThrow(
      "bad_auth_response",
    );
    await expect(client.callVerify(fake(session({ session_exp: "soon" })))).rejects.toThrow(
      "bad_auth_response",
    );
    await expect(client.callAuthorize("chart", fake(authz({ price: 1 })))).rejects.toThrow(
      "bad_auth_response",
    );
    await expect(
      client.callAuthorize("chart", fake(authz({ column: "erp" }))),
    ).rejects.toThrow("bad_auth_response");
  });

  it("user id escaped, no credential handling in client", () => {
    const html = client.renderSession(session({ user_id: "<script>x</script>" }));
    expect(html).not.toContain("<script>x");
    expect(html).toContain("&lt;script&gt;");
    const src = readFileSync("public/js/cockpit-auth.js", "utf8");
    expect(src).not.toMatch(/password|api[_-]?key|Bearer|secret/i);
  });

  it("index.html wires auth section and script; columns entry scrolls", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-auth-wrap"');
    expect(html).toContain('id="cockpit-auth"');
    expect(html).toContain('src="js/cockpit-auth.js"');
    const cols = readFileSync("public/js/cockpit-columns.js", "utf8");
    expect(cols).toContain("target: 'cockpit-auth-wrap'");
  });
});

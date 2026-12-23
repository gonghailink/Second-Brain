import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error plain JS client, no types
import client from "../../public/js/cockpit-erp.js";

const created = (over: Record<string, unknown> = {}) => ({
  ok: true,
  order_id: "erp-abc123def456",
  state: "erp_order_created",
  event_id: "ev-1",
  price: null,
  ...over,
});
const audit = (over: Record<string, unknown> = {}) => ({
  events: [
    {
      id: "ev-1",
      entry_id: "en-1",
      actor_id: "usr-1",
      event: "erp_order_created",
      created_at: 1766534400000,
    },
  ],
  limit: 50,
  tiers: ["manual", "semi_auto", "full_auto"],
  reserved_never_auto: true,
  self_approve_denied: true,
  scope: "session_workspaces",
  ...over,
});
const okFetch = (result: unknown, capture?: (b: any) => void) =>
  async (_url: string, init: any) => {
    if (capture) capture(JSON.parse(init.body));
    return { ok: true, json: async () => ({ ok: true, result }) };
  };

describe("cockpit erp panel frontend", () => {
  it("callCreate posts erp/create with trimmed title", async () => {
    let body: any;
    const r = await client.callCreate(
      okFetch(created(), (b) => (body = b)),
      " 修驾驶舱 ",
    );
    expect(body).toEqual({ column: "erp", method: "create", args: ["修驾驶舱"] });
    expect(r.order_id).toBe("erp-abc123def456");
    expect(client.renderOrder(r)).toContain("已建单");
  });

  it("empty/overlong title and bad order id refused locally, zero requests", async () => {
    let calls = 0;
    const fake = async () => {
      calls += 1;
      throw new Error("should not fetch");
    };
    await expect(client.callCreate(fake, "  ")).rejects.toThrow("EMPTY_TITLE");
    await expect(client.callCreate(fake, "x".repeat(121))).rejects.toThrow(
      "TITLE_TOO_LONG",
    );
    await expect(client.callTransition(fake, "advance", "!!")).rejects.toThrow(
      "BAD_ORDER_ID",
    );
    await expect(client.callTransition(fake, "delete", "erp-abc123")).rejects.toThrow(
      "BAD_ACTION",
    );
    expect(calls).toBe(0);
  });

  it("callTransition posts action+order id, validates state echo", async () => {
    let body: any;
    const r = await client.callTransition(
      okFetch(
        created({ state: "erp_order_advanced" }),
        (b) => (body = b),
      ),
      "advance",
      "erp-abc123def456",
    );
    expect(body).toEqual({
      column: "erp",
      method: "advance",
      args: ["erp-abc123def456"],
    });
    expect(client.renderOrder(r)).toContain("已推进");
  });

  it("backend refusal (admin_only) surfaces, never fake success", async () => {
    const fake = okFetch({ ok: false, reason: "admin_only", price: null });
    await expect(
      client.callTransition(fake, "approve", "erp-abc123def456"),
    ).rejects.toThrow("admin_only");
  });

  it("malformed payloads refused whole (fail-closed)", async () => {
    await expect(
      client.callCreate(okFetch(created({ price: 100 })), "x"),
    ).rejects.toThrow("bad_erp_response");
    await expect(
      client.callTransition(
        okFetch(created({ order_id: "erp-other99999", state: "erp_order_advanced" })),
        "advance",
        "erp-abc123def456",
      ),
    ).rejects.toThrow("bad_erp_response");
    await expect(
      client.callAudit(okFetch(audit({ reserved_never_auto: false }))),
    ).rejects.toThrow("bad_erp_response");
  });

  it("callAudit renders events with semi-auto guardrails, escaped", async () => {
    let body: any;
    const r = await client.callAudit(
      okFetch(
        audit({
          events: [
            {
              id: "ev-2",
              entry_id: "en-1",
              actor_id: "<script>",
              event: "erp_order_created",
              created_at: 1766534400000,
            },
          ],
        }),
        (b) => (body = b),
      ),
    );
    expect(body).toEqual({ column: "erp", method: "audit_log", args: [50] });
    const html = client.renderAudit(r);
    expect(html).toContain("半自动");
    expect(html).toContain("保留事项永不自动");
    expect(html).not.toContain("<script>");
  });

  it("index.html wires erp section + script, columns entry targets it", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-erp-wrap"');
    expect(html).toContain('id="cockpit-erp"');
    expect(html).toContain("js/cockpit-erp.js");
    const cols = readFileSync("public/js/cockpit-columns.js", "utf8");
    expect(cols).toContain("target: 'cockpit-erp-wrap'");
  });
});

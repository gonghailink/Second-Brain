import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error plain JS client, no types
import client from "../../public/js/cockpit-call.js";

const placeholder = (over: Record<string, unknown> = {}) => ({
  state: "OFF_RESERVED",
  visible: true,
  grey: true,
  enabled: false,
  role: "admin",
  gates_required: ["helmsman_order", "host_price", "full_cost_ledger", "compliance_list"],
  ...over,
});
const fake = (result: unknown, seen: any[] = []) => async (_u: string, init: any) => {
  seen.push(JSON.parse(init.body));
  return { ok: true, json: async () => ({ ok: true, result }) };
};

describe("cockpit call panel frontend (switch off)", () => {
  it("callPlaceholder posts call-placeholder/placeholder and renders grey off", async () => {
    const seen: any[] = [];
    const r = await client.callPlaceholder(fake(placeholder(), seen));
    expect(seen).toEqual([{ column: "call-placeholder", method: "placeholder", args: [] }]);
    const html = client.renderPlaceholder(r);
    expect(html).toContain("通话暂未开放");
    expect(html).toContain("开关关闭");
    expect(html).toContain("含管理员");
    expect(html).toContain("disabled");
  });

  it("enabled=true payload refused whole (never fake open)", async () => {
    await expect(client.callPlaceholder(fake(placeholder({ enabled: true })))).rejects.toThrow();
    expect(() => client.renderPlaceholder(placeholder({ state: "ON" }))).toThrow();
    expect(() => client.renderPlaceholder(placeholder({ grey: false }))).toThrow();
  });

  it("gates list pinned; missing gate refused", () => {
    expect(() =>
      client.renderPlaceholder(placeholder({ gates_required: ["helmsman_order"] })),
    ).toThrow();
    expect(client.renderPlaceholder(placeholder())).toContain("四闸");
  });

  it("index wires call section + script; columns target scrolls", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-call-wrap"');
    expect(html).toContain('src="js/cockpit-call.js"');
    const cols = readFileSync("public/js/cockpit-columns.js", "utf8");
    expect(cols).toContain("target: 'cockpit-call-wrap'");
  });
});

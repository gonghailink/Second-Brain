import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  handleTierConfigAdminRoute,
  TIER_CONFIG_ADMIN_PATH,
} from "../../src/lib/membership-tier-config-admin-core";
import { defaultTierConfig } from "../../src/lib/membership-tier-config-core";

// @ts-ignore frontend client is plain JS
import client from "../../public/js/membership-tier-config-admin-form.js";

const admin = { userId: "owner", role: "admin" as const, exp: 9999999999 };

function harness() {
  let stored: any = defaultTierConfig();
  const deps = {
    loadConfig: async () => stored,
    saveConfig: async (c: any) => { stored = c; },
    now: () => "2026-12-23T20:05:00+08:00",
  };
  // fetchFn bridging the form client to the real admin route core.
  const fetchFn = async (url: string, opts: any = {}) => {
    expect(url).toBe(TIER_CONFIG_ADMIN_PATH);
    return handleTierConfigAdminRoute(
      new Request(`https://mother.example${url}`, {
        method: opts.method || "GET",
        headers: opts.headers || {},
        body: opts.body,
      }),
      admin, deps);
  };
  return { deps, fetchFn, get stored() { return stored; } };
}

describe("tier-config admin form face", () => {
  it("renders editable inputs for all four tiers, fixed fields disabled", async () => {
    const h = harness();
    const face: any = await (await h.fetchFn(TIER_CONFIG_ADMIN_PATH)).json();
    expect(client.validateAdminFace(face)).toBe(true);
    const html = client.renderAdminForm(face);
    for (const tier of ["free", "entry", "medium", "advanced"]) {
      expect(html).toContain(`data-tier-field="${tier}:storage_quota_bytes"`);
      expect(html).toContain(`data-tier-field="${tier}:iot_device_quota"`);
      expect(html).toContain(`data-tier-field="${tier}:group_quota"`);
      expect(html).toContain(`data-tier-field="${tier}:data_source_quota"`);
      expect(html).toContain(`data-tier-field="${tier}:monthly_cents"`);
    }
    // Free monthly price + data source are core-fixed: disabled, zh reason.
    expect(html).toMatch(/data-tier-field="free:monthly_cents"[^>]*disabled/);
    expect(html).toMatch(/data-tier-field="free:data_source_quota"[^>]*disabled/);
    expect(html).toContain("改数值不发版");
    expect(html).toContain("价格未定不开售");
  });

  it("collects only changed values, empty monthly/data-source = null", async () => {
    const h = harness();
    const face: any = await (await h.fetchFn(TIER_CONFIG_ADMIN_PATH)).json();
    const values: Record<string, string> = {};
    for (const t of face.admin_fields)
      for (const f of t.fields)
        values[`${t.tier}:${f.field}`] = f.value === null ? "" : String(f.value);
    expect(client.collectChanges(face, values)).toEqual({ ok: true, changes: [] });
    values["medium:iot_device_quota"] = "8";
    values["entry:monthly_cents"] = "1200";
    values["advanced:data_source_quota"] = "20";
    const got = client.collectChanges(face, values);
    expect(got.ok).toBe(true);
    expect(got.changes).toEqual([
      { field: "entry:monthly_cents", value: 1200 },
      { field: "medium:iot_device_quota", value: 8 },
      { field: "advanced:data_source_quota", value: 20 },
    ]);
    // Garbage / negative / fractional refuse whole, never coerced.
    values["medium:iot_device_quota"] = "8.5";
    expect(client.collectChanges(face, values).ok).toBe(false);
    values["medium:iot_device_quota"] = "-1";
    expect(client.collectChanges(face, values).ok).toBe(false);
    values["medium:iot_device_quota"] = "abc";
    expect(client.collectChanges(face, values).ok).toBe(false);
    // Fixed field tamper refuses.
    values["medium:iot_device_quota"] = "8";
    values["free:monthly_cents"] = "100";
    expect(client.collectChanges(face, values).ok).toBe(false);
  });

  it("save posts batch with expected_version; package values read new config", async () => {
    const h = harness();
    const face: any = await (await h.fetchFn(TIER_CONFIG_ADMIN_PATH)).json();
    const values: Record<string, string> = {};
    for (const t of face.admin_fields)
      for (const f of t.fields)
        values[`${t.tier}:${f.field}`] = f.value === null ? "" : String(f.value);
    values["medium:iot_device_quota"] = "8";
    const res = await client.saveAdminForm(face, values, "生态扩容", h.fetchFn);
    expect(res.ok).toBe(true);
    expect(res.face.config.tiers.medium.iot_device_quota).toBe(8);
    expect(res.face.config.version).toBe(1);
    expect(h.stored.tiers.medium.iot_device_quota).toBe(8);
    expect(res.face.price).toBeNull();
    expect(res.face.sellable).toBe(0);
    // Stale form (old version) conflicts, saves nothing more.
    const stale = await client.saveAdminForm(face, values, "再改", h.fetchFn);
    expect(stale.ok).toBe(false);
    expect(stale.reason).toBe("version_conflict");
    expect(h.stored.version).toBe(1);
    // Empty reason refuses before any request.
    let called = false;
    const noReason = await client.saveAdminForm(
      res.face, values, "  ", async () => { called = true; });
    expect(noReason.ok).toBe(false);
    expect(called).toBe(false);
  });

  it("non-admin GET hides the form, tampered face refuses whole", async () => {
    const el: any = { innerHTML: "x" };
    const msg: any = { textContent: "" };
    const forbidden = async () => new Response(
      JSON.stringify({ ok: false, reason: "admin_only", reason_zh: "只有管理员能修改档位数值" }),
      { status: 403, headers: { "content-type": "application/json" } });
    await client.mount(el, msg, forbidden);
    expect(el.innerHTML).toBe("");
    expect(msg.textContent).toBe("");
    const h = harness();
    const face: any = await (await h.fetchFn(TIER_CONFIG_ADMIN_PATH)).json();
    expect(client.validateAdminFace({ ...face, price: 100 })).toBe(false);
    expect(client.validateAdminFace({ ...face, sellable: 1 })).toBe(false);
    expect(client.validateAdminFace({ ...face, admin_fields: [] })).toBe(false);
  });

  it("cockpit page wires the admin form container + script", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-tier-config-admin-form"');
    expect(html).toContain('src="js/membership-tier-config-admin-form.js"');
  });
});

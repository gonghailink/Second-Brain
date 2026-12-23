import { describe, expect, it } from "vitest";
import {
  handleTierConfigAdminRoute,
  TIER_CONFIG_ADMIN_PATH,
} from "../../src/lib/membership-tier-config-admin-core";
import { defaultTierConfig } from "../../src/lib/membership-tier-config-core";

const admin = { userId: "owner", role: "admin" as const, exp: 9999999999 };
const GB = 1024 * 1024 * 1024;
const MB = 1024 * 1024;

function harness() {
  let stored: any = defaultTierConfig();
  const deps = {
    loadConfig: async () => stored,
    saveConfig: async (c: any) => { stored = c; },
    now: () => "2026-12-23T16:50:00+08:00",
  };
  return { deps, get stored() { return stored; } };
}
const req = (body: unknown) =>
  new Request(`https://mother.example${TIER_CONFIG_ADMIN_PATH}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

describe("tier-config admin capacity zh summaries", () => {
  it("batch preview/applied humanize storage bytes exactly, machine values raw", async () => {
    const h = harness();
    const body = {
      changes: [{ field: "medium:storage_quota_bytes", value: 2 * GB }],
      reason: "中档容量调高",
      expected_version: 0,
    };
    const pv: any = await (await handleTierConfigAdminRoute(
      req({ ...body, preview: true }), admin, h.deps)).json();
    expect(pv.preview.changes[0]).toMatchObject({
      old_value: GB, new_value: 2 * GB, delta: GB,
    });
    expect(pv.preview.changes[0].summary_zh).toBe(
      "第1项 中级档·容量 1 GB 改为 2 GB（调高1 GB，+100.0%）",
    );
    expect(pv.preview.summary_zh).not.toContain("1073741824");

    const b: any = await (await handleTierConfigAdminRoute(
      req(body), admin, h.deps)).json();
    expect(b.applied.changes[0].summary_zh).toBe(
      "第1项 中级档·容量 1 GB 改为 2 GB（调高1 GB，+100.0%）",
    );
    expect(b.audit_latest.summary_zh).toContain("中级档·容量 1 GB 改为 2 GB");
    expect(b.audit_latest.summary_zh).not.toContain("1073741824");
    expect(b.price).toBeNull();
    expect(b.sellable).toBe(0);
  });

  it("non-clean capacity stays exact bytes, never rounded", async () => {
    const h = harness();
    const odd = 300 * MB + 12345;
    const pv: any = await (await handleTierConfigAdminRoute(req({
      changes: [{ field: "entry:storage_quota_bytes", value: odd }],
      reason: "入门容量微调",
      expected_version: 0,
      preview: true,
    }), admin, h.deps)).json();
    expect(pv.preview.changes[0].summary_zh).toContain(
      `入门档·容量 300 MB 改为 ${odd} 字节`,
    );
    expect(pv.preview.changes[0].summary_zh).toContain(
      `调高${12345} 字节`,
    );
  });

  it("single-value apply audit_latest humanizes capacity too", async () => {
    const h = harness();
    const b: any = await (await handleTierConfigAdminRoute(req({
      field: "free:storage_quota_bytes",
      value: 8 * MB,
      reason: "免费容量调高",
      expected_version: 0,
    }), admin, h.deps)).json();
    expect(b.audit_latest.summary_zh).toContain("免费档·容量 4 MB 改为 8 MB");
    expect(b.config.tiers.free.storage_quota_bytes).toBe(8 * MB);
  });
});

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client, CommonJS export
import client from "../../public/js/membership-account-cancel.js";

const req = 1797998400000;
const plan = {
  ok: true, user_id: "usr-m1", trigger: "user_delete_account",
  state: "retention_recoverable", readonly: true, export_available: true,
  retention_days: 30, requested_at: req, delete_after: req + 30 * 86400000,
  recoverable: true, immediate_delete: false, data_deleted: false,
  real_deletion_performed: false, audit_required: true, price: null,
};

function fetchOf(result: unknown, capture?: (body: any) => void) {
  return async (_url: string, init: any) => {
    capture?.(JSON.parse(init.body));
    return { status: 200, json: async () => ({ ok: true, result }) };
  };
}

describe("membership active account cancellation frontend", () => {
  it("calls deletion_lifecycle and renders 30d recoverable honestly", async () => {
    let body: any;
    const r = await client.callCancel(fetchOf(plan, (b) => (body = b)));
    expect(body).toMatchObject({
      column: "membership-switch", method: "deletion_lifecycle",
      args: ["user_delete_account"],
    });
    const html = client.renderCancel(r);
    expect(html).toContain("主动注销账号");
    expect(html).toContain("保留 30 天可恢复");
    expect(html).toContain("释放免费空间");
    expect(html).toContain("注销保留期 · 可恢复");
  });

  it("idle face explains lifecycle, eligible state renders audit pending", () => {
    expect(client.renderIdle()).toContain("申请注销");
    expect(client.renderIdle()).toContain("腾出免费空间");
    const eligible = { ...plan, state: "eligible_for_deletion", recoverable: false };
    expect(client.renderCancel(client.validateCancel(eligible)))
      .toContain("已到期 · 待审计删除");
  });

  it("fake-deleted or malformed payloads refused whole", () => {
    for (const bad of [
      { ...plan, data_deleted: true }, { ...plan, real_deletion_performed: true },
      { ...plan, immediate_delete: true }, { ...plan, price: 100 },
      { ...plan, retention_days: 7 }, { ...plan, delete_after: req },
      { ...plan, recoverable: false }, { ...plan, trigger: "refund" },
      { ...plan, export_available: false }, { ok: false },
    ]) expect(() => client.validateCancel(bad)).toThrow("bad_account_cancel_response");
  });

  it("index wired under membership repo section", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-cancel"');
    expect(html).toContain('src="js/membership-account-cancel.js"');
    expect(html.indexOf('id="cockpit-membership-cancel"'))
      .toBeGreaterThan(html.indexOf('id="cockpit-membership-repo"'));
  });
});

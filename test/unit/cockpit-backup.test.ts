import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error plain JS client, no types
import client from "../../public/js/cockpit-backup.js";

const readback = (over: Record<string, unknown> = {}) => ({
  readback_ok: true,
  workspaces: [
    { workspace_id: "ws-a", entries: 3, versions: 5, latest_at: 1766534400000 },
    { workspace_id: "ws-b", entries: 0, versions: 0, latest_at: null },
  ],
  total_entries: 3,
  total_versions: 5,
  r2_package_verified: false,
  r2_reason: "no_r2_binding_in_ui",
  keep_latest: 2,
  deletion: "reserved_helmsman_approval",
  scope: "session_workspaces",
  ...over,
});
const plan = (over: Record<string, unknown> = {}) => ({
  ok: true,
  keep_latest: 2,
  workspaces: 2,
  entries: 3,
  r2_package_verified: false,
  deletable: [],
  deletion: "reserved_helmsman_approval",
  plan: "keep_latest_2_encrypted_packages_delete_older_only_after_approval",
  scope: "session_workspaces",
  price: null,
  ...over,
});
const fake = (result: unknown, seen: any[] = []) => async (_u: string, init: any) => {
  seen.push(JSON.parse(init.body));
  return { ok: true, json: async () => ({ ok: true, result }) };
};

describe("cockpit backup panel frontend", () => {
  it("callReadback posts backup/verify_readback and renders metadata honestly", async () => {
    const seen: any[] = [];
    const r = await client.callReadback(fake(readback(), seen));
    expect(seen).toEqual([{ column: "backup", method: "verify_readback", args: [] }]);
    const html = client.renderReadback(r);
    expect(html).toContain("条目 3");
    expect(html).toContain("版本 5");
    expect(html).toContain("R2冷包未验证");
    expect(html).toContain("删除保留");
  });

  it("empty workspaces render honestly; keep2 plan renders", async () => {
    expect(
      client.renderReadback(readback({ workspaces: [], total_entries: 0, total_versions: 0 })),
    ).toContain("暂无工作区");
    const seen: any[] = [];
    const r = await client.callPlan(fake(plan(), seen));
    expect(seen).toEqual([{ column: "backup", method: "keep2_plan", args: [] }]);
    const html = client.renderPlan(r);
    expect(html).toContain("保留最新 2 份");
    expect(html).toContain("可删 0");
  });

  it("malformed payloads refused whole (scope/totals/r2/deletable/price)", async () => {
    await expect(client.callReadback(fake(readback({ scope: "all" })))).rejects.toThrow("bad_backup_response");
    await expect(client.callReadback(fake(readback({ total_entries: 99 })))).rejects.toThrow("bad_backup_response");
    await expect(client.callReadback(fake(readback({ r2_package_verified: true })))).rejects.toThrow("bad_backup_response");
    await expect(client.callPlan(fake(plan({ deletable: ["pkg-old"] })))).rejects.toThrow("bad_backup_response");
    await expect(client.callPlan(fake(plan({ price: 1 })))).rejects.toThrow("bad_backup_response");
  });

  it("workspace ids escaped, no keys in client", () => {
    const html = client.renderReadback(
      readback({ workspaces: [{ workspace_id: "<script>x</script>", entries: 3, versions: 5, latest_at: 1 }] }),
    );
    expect(html).not.toContain("<script>x");
    expect(html).toContain("&lt;script&gt;");
    const src = readFileSync("public/js/cockpit-backup.js", "utf8");
    expect(src).not.toMatch(/api[_-]?key|Bearer|secret/i);
  });

  it("index.html wires backup section and script; columns entry scrolls", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-backup-wrap"');
    expect(html).toContain('id="cockpit-backup"');
    expect(html).toContain('src="js/cockpit-backup.js"');
    const cols = readFileSync("public/js/cockpit-columns.js", "utf8");
    expect(cols).toContain("target: 'cockpit-backup-wrap'");
  });
});

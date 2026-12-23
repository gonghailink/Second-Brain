import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error plain JS client, no types
import client from "../../public/js/cockpit-audit.js";

const query = (over: Record<string, unknown> = {}) => ({
  events: [
    { id: "ev1", entry_id: "en1", actor_id: "usr-a", event: "entry_created", created_at: 1766534400000 },
    { id: "ev2", entry_id: "en2", actor_id: "usr-b", event: "entry_updated", created_at: 1766448000000 },
  ],
  limit: 50,
  scope: "session_workspaces",
  ...over,
});
const chain = (over: Record<string, unknown> = {}) => ({
  ok: true,
  checked: 2,
  duplicate_ids: 0,
  monotonic_desc: true,
  hash_chain: false,
  hash_reason: "no_hash_column_in_entry_events",
  scope: "session_workspaces",
  price: null,
  ...over,
});
const fake = (result: unknown, seen: any[] = []) => async (_u: string, init: any) => {
  seen.push(JSON.parse(init.body));
  return { ok: true, json: async () => ({ ok: true, result }) };
};

describe("cockpit audit panel frontend", () => {
  it("callQuery posts audit/query and renders event metadata", async () => {
    const seen: any[] = [];
    const r = await client.callQuery(fake(query(), seen));
    expect(seen).toEqual([{ column: "audit", method: "query", args: [50] }]);
    const html = client.renderQuery(r);
    expect(html).toContain("entry_created");
    expect(html).toContain("2 条");
    expect(html).toContain("不含正文");
  });

  it("empty events render honestly; verify_chain renders verdict", async () => {
    expect(client.renderQuery(query({ events: [] }))).toContain("暂无审计事件");
    const seen: any[] = [];
    const r = await client.callVerify(fake(chain(), seen));
    expect(seen).toEqual([{ column: "audit", method: "verify_chain", args: [] }]);
    const html = client.renderVerify(r);
    expect(html).toContain("校验通过");
    expect(html).toContain("已查 2");
    expect(html).toContain("无哈希链");
  });

  it("malformed payloads refused whole (scope/payload/price/hash/consistency)", async () => {
    await expect(client.callQuery(fake(query({ scope: "all" })))).rejects.toThrow("bad_audit_response");
    await expect(
      client.callQuery(fake(query({ events: [{ id: "e", entry_id: "x", actor_id: "u", event: "ev", created_at: 1, payload: "secret" }] }))),
    ).rejects.toThrow("bad_audit_response");
    await expect(client.callVerify(fake(chain({ price: 1 })))).rejects.toThrow("bad_audit_response");
    await expect(client.callVerify(fake(chain({ hash_chain: true })))).rejects.toThrow("bad_audit_response");
    await expect(client.callVerify(fake(chain({ ok: true, duplicate_ids: 1 })))).rejects.toThrow("bad_audit_response");
  });

  it("event names escaped, no keys in client", () => {
    const html = client.renderQuery(
      query({ events: [{ id: "e", entry_id: "x", actor_id: "u", event: "<script>x</script>", created_at: 1766534400000 }] }),
    );
    expect(html).not.toContain("<script>x");
    expect(html).toContain("&lt;script&gt;");
    const src = readFileSync("public/js/cockpit-audit.js", "utf8");
    expect(src).not.toMatch(/api[_-]?key|Bearer|secret/i);
  });

  it("index.html wires audit section and script; columns entry scrolls", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-audit-wrap"');
    expect(html).toContain('id="cockpit-audit"');
    expect(html).toContain('src="js/cockpit-audit.js"');
    const cols = readFileSync("public/js/cockpit-columns.js", "utf8");
    expect(cols).toContain("target: 'cockpit-audit-wrap'");
  });
});

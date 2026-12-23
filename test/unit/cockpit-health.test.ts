import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error plain JS client, no types
import client from "../../public/js/cockpit-health.js";

const health = (over: Record<string, unknown> = {}) => ({
  ok: true,
  d1: "reachable",
  checked_at: "2026-12-23T04:20:00.000Z",
  ...over,
});
const fake = (result: unknown, seen: any[] = []) => async (_u: string, init: any) => {
  seen.push(JSON.parse(init.body));
  return { ok: true, json: async () => ({ ok: true, result }) };
};

describe("cockpit health panel frontend", () => {
  it("callCheck posts health/check and renders reachable honestly", async () => {
    const seen: any[] = [];
    const r = await client.callCheck(fake(health(), seen));
    expect(seen).toEqual([{ column: "health", method: "check", args: [] }]);
    const html = client.renderHealth(r);
    expect(html).toContain("母体健康");
    expect(html).toContain("数据库可达");
    expect(html).toContain("2026-12-23");
  });

  it("unreachable renders degraded, never fakes healthy", () => {
    const html = client.renderHealth(health({ ok: false, d1: "unreachable" }));
    expect(html).toContain("降级");
    expect(html).toContain("数据库不可达");
    expect(html).not.toContain("母体健康");
  });

  it("inconsistent or malformed payloads refused whole fail-closed", () => {
    expect(() => client.renderHealth(health({ ok: true, d1: "unreachable" }))).toThrow();
    expect(() => client.renderHealth(health({ ok: false, d1: "reachable" }))).toThrow();
    expect(() => client.renderHealth(health({ d1: "fine" }))).toThrow();
    expect(() => client.renderHealth(health({ checked_at: "soon" }))).toThrow();
    expect(() => client.renderHealth(health({ payload: {} }))).toThrow();
    expect(() => client.renderHealth(null)).toThrow();
  });

  it("index wires health section+script and columns target health wrap", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-health-wrap"');
    expect(html).toContain('id="cockpit-health"');
    expect(html).toContain("js/cockpit-health.js");
    const cols = readFileSync("public/js/cockpit-columns.js", "utf8");
    expect(cols).toContain("target: 'cockpit-health-wrap'");
    const src = readFileSync("public/js/cockpit-health.js", "utf8");
    expect(src).not.toMatch(/api[_-]?key|secret|token/i);
  });
});

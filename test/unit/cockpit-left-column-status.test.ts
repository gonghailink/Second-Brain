import { describe, expect, it } from "vitest";
// @ts-ignore plain JS client
import client from "../../public/js/cockpit-left-column.js";
import { planCockpitLeftColumnStatus } from "../../src/lib/cockpit-left-column-status-core";

const NOW = Date.parse("2026-12-23T21:30:00+08:00");
function dbOf(opts: { empty?: boolean } = {}) {
  return {
    prepare: (sql: string) => ({
      bind: () => ({
        all: async () => {
          if (opts.empty) {
            if (sql.includes("COUNT(DISTINCT")) return { results: [{ nodes: 0, fresh_24h: 0, sources: 0, latest_at: null }] };
            if (sql.includes("COUNT(*) AS links")) return { results: [{ links: 0 }] };
            return { results: [] };
          }
          if (sql.includes("COUNT(DISTINCT"))
            return { results: [{ nodes: 128, fresh_24h: 9, sources: 4, latest_at: NOW - 3600000 }] };
          if (sql.includes("COUNT(*) AS links")) return { results: [{ links: 57 }] };
          if (sql.includes("membership_account_record_events")) return { results: [{ n: 6 }] };
          if (sql.includes("user_skill_registered")) return { results: [{ n: 3 }] };
          if (sql.includes("erp_order_created")) throw new Error("no such table: admin_events");
          if (sql.includes("LEFT JOIN edges"))
            return { results: [
              { id: "e1", title: "八维母卷 核心方法", source: "api", created_at: NOW - 1000, degree: 12 },
              { id: "e2", title: "总章法", source: "phone", created_at: NOW - 2000, degree: 6 },
              { id: "e3", title: "驾驶舱图纸", source: "api", created_at: NOW - 3000, degree: 3 },
            ] };
          return { results: [
            { from_id: "e1", to_id: "e2", weight: 0.9 },
            { from_id: "e1", to_id: "e3", weight: 0.5 },
            { from_id: "e1", to_id: "ghost", weight: 1 },
            { from_id: "e2", to_id: "e2", weight: 1 },
          ] };
        },
      }),
    }),
  };
}

describe("cockpit left-column status face", () => {
  it("real metrics + mini graph from entries/edges, center brightest", async () => {
    const r: any = await planCockpitLeftColumnStatus(dbOf() as any,
      { userId: "u1", role: "member" }, undefined, NOW);
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.metrics.map((m: any) => m.value)).toEqual([128, 57, 9, 4, 6, 3, null]);
    expect(r.metrics.map((m: any) => m.data_state)).toEqual(
      ["live", "live", "live", "live", "live", "live", "unavailable"]);
    expect(r.ledger_unavailable).toEqual(["erp_open_signals"]);
    expect(r.latest_activity_age_ms).toBe(3600000);
    expect(r.empty).toBe(false);
    expect(r.nebula_guide).toBe(false);
    expect(r.mini_graph.node_count).toBe(3);
    // ghost + self edges dropped, only real in-map links
    expect(r.mini_graph.edge_count).toBe(2);
    const center = r.mini_graph.nodes[0];
    expect(center.id).toBe("e1");
    expect(center.x).toBe(0.5);
    expect(center.y).toBe(0.5);
    expect(center.brightness).toBeGreaterThan(r.mini_graph.nodes[1].brightness);
    for (const n of r.mini_graph.nodes) {
      expect(n.x).toBeGreaterThanOrEqual(0.15); expect(n.x).toBeLessThanOrEqual(0.85);
      expect(n.y).toBeGreaterThanOrEqual(0.2); expect(n.y).toBeLessThanOrEqual(0.8);
    }
    expect(client.validLeftColumn(r)).toBe(true);
    expect(client.validLeftColumn({ ...r, price: 9 })).toBe(false);
    expect(client.validLeftColumn({
      ...r, mini_graph: { ...r.mini_graph, node_count: 99 },
    })).toBe(false);
    expect(client.validLeftColumn(null)).toBe(false);
  });
  it("empty brain honest zeros + nebula guide, other user refused", async () => {
    const r: any = await planCockpitLeftColumnStatus(dbOf({ empty: true }) as any,
      { userId: "u1", role: "member" }, undefined, NOW);
    expect(r.ok).toBe(true);
    expect(r.metrics.map((m: any) => m.value)).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(r.metrics.every((m: any) => m.data_state === "empty")).toBe(true);
    expect(r.empty).toBe(true);
    expect(r.nebula_guide).toBe(true);
    expect(r.mini_graph.node_count).toBe(0);
    expect(r.latest_activity_at).toBeNull();
    const denied: any = await planCockpitLeftColumnStatus(dbOf() as any,
      { userId: "u1", role: "member" }, "u2", NOW);
    expect(denied.ok).toBe(false);
    expect(denied.reason).toBe("cannot_read_other_user");
    const admin: any = await planCockpitLeftColumnStatus(dbOf() as any,
      { userId: "boss", role: "admin" }, "u1", NOW);
    expect(admin.ok).toBe(true);
    expect(admin.scope).toBe("admin_panel");
  });
});

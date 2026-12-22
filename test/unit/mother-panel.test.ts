import { describe, expect, it } from "vitest";
import { handleCockpitApi, UI_COLUMNS } from "../../src/lib/cockpit-ui-api-core";
import { buildMotherPanelData, PANEL_NODES } from "../../src/lib/mother-panel-core";

const session = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
// 14/20 injected at 2026-12-22 16:35 (batch6 backup/collab-chat landed).
const injected14 = [
  "admin-superset", "audit", "auth", "backup", "brain-article",
  "call-placeholder", "chart", "collab-chat", "collection", "health",
  "membership-switch", "notification", "semantic-column",
  "user-data-sovereignty",
];
const backends = Object.fromEntries(
  injected14.map((c) => [c, { run: async () => ({ ok: true }) }]),
);

describe("mother panel organ graph", () => {
  it("20 nodes match UI columns, A17/B3, routes are gw contract only", () => {
    expect(PANEL_NODES).toHaveLength(20);
    expect(PANEL_NODES.map((n) => n.id).sort()).toEqual([...UI_COLUMNS].sort());
    const d = buildMotherPanelData(backends, "member");
    expect(d.summary).toEqual({
      modules: 20, a_bus: 17, b_isolated: 3,
      ui_injected: 14, ui_503: 6, deployed: 0, gw_production: "0/20",
    });
    for (const n of d.nodes) {
      expect(n.route).toBe(`/engines/${n.id}/run`);
      expect(n.transport).toBe("gw_route_contract");
      expect(n.direct_db).toBe(false);
    }
    expect(d.contract.panel_direct_db).toBe(false);
    expect(d.contract.panel_holds_keys).toBe(false);
    expect(d.contract.parallel_private_path).toBe(false);
    expect(JSON.stringify(d)).not.toMatch(/api_key|secret|token/i);
  });

  it("503 nodes are exactly the 6 uninjected columns", () => {
    const d = buildMotherPanelData(backends, "admin");
    expect(d.nodes.filter((n) => n.ui === "503").map((n) => n.id).sort()).toEqual([
      "data-sale", "developer-ecosystem", "erp", "guanshi", "junshi", "matrix-social",
    ]);
  });

  it("GET /cockpit/api/panel serves the contract through cockpit API", async () => {
    const url = "https://brain.example/cockpit/api/panel";
    const r = await handleCockpitApi(new Request(url), new URL(url), session, backends);
    expect(r!.status).toBe(200);
    const d = (await r!.json()) as { summary: { ui_injected: number }; nodes: unknown[] };
    expect(d.summary.ui_injected).toBe(14);
    expect(d.nodes).toHaveLength(20);
  });
});

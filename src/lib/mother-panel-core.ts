// Mother panel organ-graph contract (ruling 2026-12-22 16:35).
// The panel is the face, gw is the nerve, engine modules are organs.
// Panel data is derived from injected cockpit backends only: it never
// touches a database, never carries keys, and every organ is addressed
// by its gw route contract (/engines/<id>/run). If gw cannot host an
// engine, the same module integrates into the mother system under the
// same route name and execution-ledger format; no parallel private path.
import type { UiBackends } from "./cockpit-ui-api-core";

export type PanelNode = { id: string; kind: string; tier: string; route: string };

export const PANEL_NODES: readonly PanelNode[] = [
  {
    "id": "admin-superset",
    "kind": "builtin",
    "tier": "A_bus",
    "route": "/engines/admin-superset/run"
  },
  {
    "id": "audit",
    "kind": "builtin",
    "tier": "A_bus",
    "route": "/engines/audit/run"
  },
  {
    "id": "auth",
    "kind": "builtin",
    "tier": "A_bus",
    "route": "/engines/auth/run"
  },
  {
    "id": "backup",
    "kind": "workflow",
    "tier": "B_isolated_execution",
    "route": "/engines/backup/run"
  },
  {
    "id": "brain-article",
    "kind": "workflow",
    "tier": "A_bus",
    "route": "/engines/brain-article/run"
  },
  {
    "id": "call-placeholder",
    "kind": "builtin",
    "tier": "A_bus",
    "route": "/engines/call-placeholder/run"
  },
  {
    "id": "chart",
    "kind": "builtin",
    "tier": "A_bus",
    "route": "/engines/chart/run"
  },
  {
    "id": "collab-chat",
    "kind": "builtin",
    "tier": "A_bus",
    "route": "/engines/collab-chat/run"
  },
  {
    "id": "collection",
    "kind": "workflow",
    "tier": "B_isolated_execution",
    "route": "/engines/collection/run"
  },
  {
    "id": "data-sale",
    "kind": "builtin",
    "tier": "A_bus",
    "route": "/engines/data-sale/run"
  },
  {
    "id": "developer-ecosystem",
    "kind": "builtin",
    "tier": "A_bus",
    "route": "/engines/developer-ecosystem/run"
  },
  {
    "id": "erp",
    "kind": "workflow",
    "tier": "A_bus",
    "route": "/engines/erp/run"
  },
  {
    "id": "guanshi",
    "kind": "workflow",
    "tier": "A_bus",
    "route": "/engines/guanshi/run"
  },
  {
    "id": "health",
    "kind": "builtin",
    "tier": "A_bus",
    "route": "/engines/health/run"
  },
  {
    "id": "junshi",
    "kind": "workflow",
    "tier": "A_bus",
    "route": "/engines/junshi/run"
  },
  {
    "id": "matrix-social",
    "kind": "builtin",
    "tier": "A_bus",
    "route": "/engines/matrix-social/run"
  },
  {
    "id": "membership-switch",
    "kind": "builtin",
    "tier": "A_bus",
    "route": "/engines/membership-switch/run"
  },
  {
    "id": "notification",
    "kind": "builtin",
    "tier": "A_bus",
    "route": "/engines/notification/run"
  },
  {
    "id": "semantic-column",
    "kind": "mcp_adapter",
    "tier": "B_isolated_execution",
    "route": "/engines/semantic-column/run"
  },
  {
    "id": "user-data-sovereignty",
    "kind": "builtin",
    "tier": "A_bus",
    "route": "/engines/user-data-sovereignty/run"
  }
];

export function buildMotherPanelData(backends: UiBackends, role: string) {
  const connected = new Set(Object.keys(backends).filter((c) => backends[c] && Object.keys(backends[c] as object).length > 0));
  const nodes = PANEL_NODES.map((n) => ({
    ...n,
    ui: connected.has(n.id) ? "injected" : "503",
    transport: "gw_route_contract",
    direct_db: false,
  }));
  return {
    ok: true,
    role,
    contract: {
      transport: "gw_route_contract",
      panel_direct_db: false,
      panel_holds_keys: false,
      fallback: "mother_system_same_module_same_route",
      parallel_private_path: false,
    },
    summary: {
      modules: nodes.length,
      a_bus: nodes.filter((n) => n.tier === "A_bus").length,
      b_isolated: nodes.filter((n) => n.tier === "B_isolated_execution").length,
      ui_injected: nodes.filter((n) => n.ui === "injected").length,
      ui_503: nodes.filter((n) => n.ui === "503").length,
      deployed: 0,
      gw_production: "0/20",
    },
    columns_total: nodes.length,
    nodes,
  };
}

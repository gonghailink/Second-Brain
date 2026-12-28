// Cockpit FINAL acceptance 驾驶舱最终验收 (骨架→器官→驾驶舱UI+
// 公共会员收尾→部署→开收入, 掌舵人 2026-12-23 顺序不乱):
// ONE verdict cross-checking the cockpit faces that landed
// piecemeal — 20 columns (whitelist vs panel nodes vs actually
// injected backends via the admin-superset reconciliation, never
// a list against itself), twelve-chart switch + shape recommend,
// two chart source kinds, package 定版 acceptance, presence
// true-signal seats, honest weather source, call OFF_RESERVED
// placeholder, panel contract (gw route, no direct DB, no keys).
// Any drift aligned=false. Honest pending: deployment + final
// price + payment opening + call opening stay 掌舵人 reserved —
// price=null, purchasable=false, deployed=false.
import { UI_COLUMNS, UI_WHITELIST, type UiBackends } from "./cockpit-ui-api-core";
import { PANEL_NODES, buildMotherPanelData } from "./mother-panel-core";
import { checkAdminSuperset } from "./admin-superset-core";
import { CHART_TYPES, CHART_SHAPES, CHART_SHAPE_RECOMMEND } from "./chart-pref-core";
import { planPackageFinalAcceptance } from "./package-final-acceptance-core";
import { PRESENCE_SEATS, PRESENCE_SOURCE, PRESENCE_STALE_MS } from "./presence-core";
import { WEATHER_SOURCE, WEATHER_MAX_AGE_MS } from "./weather-core";

export function planCockpitFinalAcceptance(backends: UiBackends) {
  const superset = checkAdminSuperset(backends);
  const panel = buildMotherPanelData(backends, "admin") as any;
  const pkg = planPackageFinalAcceptance();
  const panelIds = PANEL_NODES.map((n) => n.id).sort();
  const recommendValues = [...new Set(Object.values(CHART_SHAPE_RECOMMEND))].sort();
  const checks = [
    { name: "columns_20_whitelist_panel_match", pass: UI_COLUMNS.length === 20 && panelIds.join() === [...UI_COLUMNS].sort().join() },
    { name: "admin_superset_no_inversion_complete", pass: superset.ok && superset.complete && superset.reachable === 20 && superset.missing.length === 0 && superset.missing_methods.length === 0 },
    { name: "panel_nodes_20_gw_route_contract", pass: PANEL_NODES.length === 20 && PANEL_NODES.every((n) => n.route === `/engines/${n.id}/run`) },
    { name: "panel_no_direct_db_no_keys", pass: panel.contract.panel_direct_db === false && panel.contract.panel_holds_keys === false && panel.contract.parallel_private_path === false },
    { name: "chart_twelve_types", pass: CHART_TYPES.length === 12 && new Set(CHART_TYPES).size === 12 },
    { name: "chart_shape_recommend_covers_twelve", pass: CHART_SHAPES.length === 12 && recommendValues.join() === [...CHART_TYPES].sort().join() },
    { name: "chart_two_source_kinds_whitelisted", pass: ["add_source", "fetch_source", "render", "set_pref"].every((m) => UI_WHITELIST["chart"].includes(m)) },
    { name: "package_final_acceptance_aligned", pass: pkg.aligned && pkg.checks.every((c) => c.pass) },
    { name: "membership_switch_package_faces_whitelisted", pass: ["package_area", "package_final_acceptance", "place_order", "my_orders"].every((m) => UI_WHITELIST["membership-switch"].includes(m)) },
    { name: "presence_true_signal_two_seats", pass: PRESENCE_SEATS.length === 2 && PRESENCE_SOURCE === "entry_events" && PRESENCE_STALE_MS === 15 * 60 * 1000 },
    { name: "weather_honest_source_no_fake_temp", pass: WEATHER_SOURCE === "open-meteo" && WEATHER_MAX_AGE_MS === 2 * 60 * 60 * 1000 },
    { name: "call_off_reserved_placeholder_only", pass: UI_WHITELIST["call-placeholder"].join() === "placeholder,audit_log" },
    { name: "price_null_not_purchasable_not_deployed", pass: pkg.price === null && pkg.purchasable === false && panel.summary.deployed === 0 },
  ];
  return {
    ok: true as const,
    aligned: checks.every((c) => c.pass),
    checks,
    summary: {
      columns: UI_COLUMNS.length,
      reachable: superset.reachable,
      methods_total: superset.methods_total,
      methods_injected: superset.methods_injected,
      chart_types: CHART_TYPES.length,
      package_checks: pkg.checks.length,
    },
    pending: ["deployment", "final_price", "payment_opening", "call_opening"] as const,
    price: null,
    sellable: 0 as const,
    purchasable: false,
    deployed: false,
  };
}

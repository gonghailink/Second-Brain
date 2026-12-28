// Membership system + cockpit UI close check 会员系统与驾驶舱UI
// 收尾核查 (掌舵人 2026-12-23: 还有会员系统和驾驶舱UI; 顺序
// 骨架→器官→驾驶舱UI+公共会员收尾→部署→开收入): the prior
// closing faces prove package/copy/deploy honesty, but none
// pinned that the membership OPERATIONAL faces (entitlement /
// order / refund-event / storage / repo / deletion) and the
// cockpit UI faces (20 columns / chart / admin superset) are
// actually whitelist-wired and injected. This check fails loud
// if any named op is missing from whitelist or backends.
// Aligned never claims deployed/purchasable: price=null,
// sellable=0, deployed=false, pending reserved to helmsman.
import { UI_WHITELIST, type UiBackends } from "./cockpit-ui-api-core";
import { planCockpitMembershipFinalAcceptance } from "./cockpit-membership-final-acceptance-core";
import { planMothershipClose } from "./mothership-close-core";

export const MEMBERSHIP_OPS = [
  "can_use",
  "package_area",
  "place_order",
  "cancel_order",
  "expire_stale_pending_orders",
  "my_orders",
  "payment_event",
  "set_entitlement",
  "storage_quota",
  "repo_provision",
  "deletion_lifecycle",
  "package_final_acceptance",
] as const;

export const COCKPIT_UI_OPS: ReadonlyArray<readonly [string, string]> = [
  ["chart", "render"],
  ["chart", "add_source"],
  ["chart", "set_pref"],
  ["admin-superset", "superset_check"],
  ["admin-superset", "cockpit_final_acceptance"],
  ["admin-superset", "cockpit_membership_final_acceptance"],
  ["admin-superset", "mothership_close"],
  ["health", "check"],
  ["auth", "verify_session"],
  ["call-placeholder", "placeholder"],
];

// Own-enumerable descriptor read only: an inherited column/method
// (Object.create(realBackends)) must not impersonate injected ops,
// and accessor getters are never invoked (a flipping getter could
// pass this check and vanish at dispatch). Producer backends are
// plain object literals, so own enumerable data properties are
// exactly the injected shape.
function ownDataValue(obj: unknown, key: string): unknown {
  if (!obj || typeof obj !== "object") return undefined;
  const desc = Object.getOwnPropertyDescriptor(obj, key);
  if (!desc || !desc.enumerable || !("value" in desc)) return undefined;
  return desc.value;
}

function wired(backends: UiBackends, column: string, method: string): boolean {
  return (
    (UI_WHITELIST[column] ?? []).includes(method) &&
    typeof ownDataValue(ownDataValue(backends, column), method) === "function"
  );
}

function hasLoneSurrogate(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = s.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return true;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return true;
  }
  return false;
}

export function planMembershipCockpitCloseCheck(backends: UiBackends, today?: string) {
  if (!backends || typeof backends !== "object" || Array.isArray(backends)) {
    throw new Error("bad_membership_cockpit_close_check_input");
  }
  if (
    today !== undefined &&
    (typeof today !== "string" || today.length > 64 || hasLoneSurrogate(today))
  ) {
    throw new Error("bad_membership_cockpit_close_check_input");
  }
  const fin = planCockpitMembershipFinalAcceptance(backends);
  const mother = planMothershipClose(backends, today);
  const membershipWired = MEMBERSHIP_OPS.filter((m) =>
    wired(backends, "membership-switch", m),
  ).length;
  const cockpitWired = COCKPIT_UI_OPS.filter(([c, m]) => wired(backends, c, m)).length;
  const checks = [
    { name: "cockpit_membership_final_aligned", pass: fin.aligned && fin.checks.every((c) => c.pass) },
    { name: "mothership_close_pass", pass: mother.close_pass && mother.checks.every((c) => c.pass) },
    {
      name: "membership_ops_all_wired",
      pass: membershipWired === MEMBERSHIP_OPS.length,
    },
    { name: "cockpit_ui_ops_all_wired", pass: cockpitWired === COCKPIT_UI_OPS.length },
    {
      name: "columns_20_methods_fully_injected",
      pass:
        fin.summary.columns === 20 &&
        fin.summary.reachable === 20 &&
        fin.summary.methods_injected === fin.summary.methods_total &&
        fin.summary.methods_total > 0,
    },
    { name: "chart_types_12", pass: fin.summary.chart_types === 12 },
    {
      name: "pending_reserved_exact",
      pass:
        fin.pending.join() === "deployment,final_price,payment_opening,call_opening" &&
        mother.pending.join() === "deployment,final_price,payment_opening,call_opening",
    },
    {
      name: "price_null_sellable_zero_not_deployed",
      pass:
        fin.price === null &&
        mother.price === null &&
        mother.sellable === 0 &&
        mother.transactions === 0 &&
        fin.purchasable === false &&
        mother.purchasable === false &&
        fin.deployed === false &&
        mother.deployed === false &&
        fin.can_deploy === false &&
        mother.can_deploy === false &&
        mother.can_open_income === false,
    },
  ];
  return {
    ok: true as const,
    aligned: checks.every((c) => c.pass),
    checks,
    summary: {
      columns: fin.summary.columns,
      reachable: fin.summary.reachable,
      methods_total: fin.summary.methods_total,
      methods_injected: fin.summary.methods_injected,
      chart_types: fin.summary.chart_types,
      membership_ops_total: MEMBERSHIP_OPS.length,
      membership_ops_wired: membershipWired,
      cockpit_ui_total: COCKPIT_UI_OPS.length,
      cockpit_ui_wired: cockpitWired,
    },
    pending: ["deployment", "final_price", "payment_opening", "call_opening"] as const,
    can_deploy: false,
    can_open_income: false,
    sellable: 0,
    transactions: 0,
    price: null,
    purchasable: false,
    deployed: false,
  };
}

// Price-feel scheme (掌舵人 2026-12-23: 设计价格方案让用户觉得
// 买到了最便宜的容量相等的感觉; 基础付费1G池化复用, 混加数据
// 付费再升容量). Mechanism only, RELATIVE units — no real money
// numbers: price stays null, nothing purchasable/sellable (sellable=0) until 掌舵人
// opens payment and team sets amounts from data.
// Feel levers: (1) anchor first — annual anchor = 12 monthly
// units shown before the annual 10 (pay 10 months, get 12);
// (2) capacity-equal cheapest — per-GB relative cost steps down
// annual vs monthly and data_plus vs basic, basic annual carries
// best_value; (3) free 4MiB hook makes 1G feel generous.
const MiB = 1024 * 1024;
const GiB = 1024 * MiB;

export const PRICE_FEEL_ANNUAL = {
  months_paid: 10,
  months_granted: 12,
  anchor_months: 12,
  saving_months: 2,
} as const;

const PLANS = [
  { plan: "free", label_zh: "免费", capacity_bytes: 4 * MiB, monthly_relative_units: 0, best_value: false },
  { plan: "basic", label_zh: "基础付费", capacity_bytes: 1 * GiB, monthly_relative_units: 1, best_value: true },
  { plan: "data_plus", label_zh: "数据叠加", capacity_bytes: 10 * GiB, monthly_relative_units: 1.6, best_value: false },
] as const;

// Capacities are admin-settable tier-config values (数值不写死,
// 掌舵人 2026-12-23 16:29-16:30): the backend face passes the
// persisted free/medium/advanced storage quotas so an admin
// retune relabels this face with no release — the exact label
// rule alone would faithfully render a stale hardcoded number.
// Absent capacities = defaults above (unchanged numbers);
// malformed/non-monotonic capacities throw, never invent.
export interface PriceFeelCapacities {
  free: number;
  basic: number;
  dataPlus: number;
  configSource?: "default" | "stored";
  configVersion?: number;
}

export function planPriceFeel(caps?: PriceFeelCapacities) {
  const capacities = caps
    ? [caps.free, caps.basic, caps.dataPlus]
    : PLANS.map((p) => p.capacity_bytes);
  if (
    (caps?.configSource !== undefined && caps.configSource !== "default" && caps.configSource !== "stored") ||
    (caps?.configVersion !== undefined && (!Number.isSafeInteger(caps.configVersion) || caps.configVersion < 0)) ||
    capacities.some((c) => !Number.isSafeInteger(c) || c <= 0) ||
    capacities[0]! > capacities[1]! ||
    capacities[1]! > capacities[2]!
  ) {
    throw new Error("bad_price_feel_capacities");
  }
  return {
    ok: true as const,
    state: "price_pending" as const,
    anchor_first: true,
    annual: { ...PRICE_FEEL_ANNUAL },
    feel: ["anchor_first", "annual_discount", "cheapest_same_capacity", "capacity_visible"],
    config_source: caps?.configSource ?? "default",
    config_version: caps?.configVersion ?? 0,
    plans: PLANS.map((p, i) => {
      const capacity_bytes = capacities[i]!;
      const gb = capacity_bytes / GiB;
      const annual = p.monthly_relative_units * PRICE_FEEL_ANNUAL.months_paid;
      return {
        ...p,
        capacity_bytes,
        annual_relative_units: annual,
        anchor_annual_relative_units: p.monthly_relative_units * PRICE_FEEL_ANNUAL.anchor_months,
        monthly_units_per_gb: p.monthly_relative_units === 0 ? 0 : p.monthly_relative_units / gb,
        annual_units_per_gb: annual === 0 ? 0 : annual / 12 / gb,
        price: null,
        purchasable: false,
        sellable: 0 as const,
      };
    }),
    price: null,
    purchasable: false,
    sellable: 0 as const,
  };
}

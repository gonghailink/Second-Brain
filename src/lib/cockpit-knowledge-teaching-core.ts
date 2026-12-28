// Cockpit knowledge-teaching reserved slot (CMD20261228017):
// 驾驶舱导航/栏目位预留「知识教学」一格, OFF_RESERVED 式灰显
// 占位 (照通话面开关预留先例 cockpit-call-reserved-core),
// 管理员账号同灰显不走后门; 点开只显「筹备中」+ 具名 blocker,
// 不显假课程/假数据. 供料只走既定链: education 行 -> 总线 gw
// 供给 -> 会员等级判定 (总线只拉线核验 can_use) -> 用户按等级
// 选择. 三类槽位: 教育统计 (UNESCO UIS/P0 补源)、科研文献
// (8 卡)、国家级 EMIS (补到再入不垫数); 每槽带来源/新鲜度/
// geo 标签, gap 具名. 会员对应: free 目录 headline、entry 选
// 教育类 deep、medium/advanced 照 quota/depth, superset 含
// 低档; 价格保留不落价目, 单类加购只留开关位. 硬闸恒定:
// sellable=0, charging=false, price=null, purchasable=false,
// supply_ready=false, 三锁 0/19, 真数 0/118 不翻. 驾驶舱未
// 部署, 本件只预留灰显占位, 不部署、不开卖. Pure logic.
const ALLOWED = [
  "tier", "is_admin", "education_chosen", "education_purchased",
  "switch_state", "greyed", "enabled",
  "sellable", "charging", "price", "purchasable", "supply_ready",
] as const;

const TIERS = ["free", "entry", "medium", "advanced"] as const;
export type KnowledgeTeachingTier = (typeof TIERS)[number];

/** 具名 blocker: 点开灰显格只显这些, 不显假课程/假数据. */
export const KNOWLEDGE_TEACHING_BLOCKERS = [
  "knowledge_teaching_off_reserved",
  "education_supply_not_ready",
  "three_locks_0_of_19",
  "true_numbers_0_of_118",
  "cockpit_not_deployed",
] as const;

/** 供料既定链, 顺序钉死: 不许绕过总线/会员判定直供. */
export const KNOWLEDGE_TEACHING_SUPPLY_CHAIN = [
  "education_row",
  "gw_bus_supply",
  "membership_tier_can_use",
  "user_selects_by_tier",
] as const;

export interface KnowledgeTeachingSlot {
  slot_id: string;
  label_zh: string;
  source_zh: string;
  freshness_zh: string;
  geo_tag: string;
  gap: string;
  supply_ready: false;
}

/** 三类槽位钉死: 每槽来源/新鲜度/geo 标签 + gap 具名,
 *  EMIS 补到再入不垫数, 全部 supply_ready 恒 false. */
export const KNOWLEDGE_TEACHING_SLOTS: readonly KnowledgeTeachingSlot[] = [
  {
    slot_id: "education-statistics",
    label_zh: "教育统计",
    source_zh: "UNESCO UIS（P0 补源中）",
    freshness_zh: "待补",
    geo_tag: "global",
    gap: "unesco_uis_p0_source_gap",
    supply_ready: false,
  },
  {
    slot_id: "research-literature",
    label_zh: "科研文献",
    source_zh: "科研文献 8 卡（待核）",
    freshness_zh: "待补",
    geo_tag: "global",
    gap: "research_literature_8_cards_unverified",
    supply_ready: false,
  },
  {
    slot_id: "national-emis",
    label_zh: "国家级 EMIS",
    source_zh: "国家级 EMIS（补到再入）",
    freshness_zh: "待补",
    geo_tag: "per-country",
    gap: "national_emis_not_yet_supplied_no_padding",
    supply_ready: false,
  },
];

function ownSnapshot(input: unknown): Record<string, unknown> | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return null;
  }
  const proto = Object.getPrototypeOf(input);
  if (proto !== Object.prototype && proto !== null) return null;
  const out: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(input)) {
    if (typeof key !== "string" ||
        !(ALLOWED as readonly string[]).includes(key)) return null;
    const d = Object.getOwnPropertyDescriptor(input, key)!;
    // own-enumerable data property only: getter/不可枚举具名拒,
    // 且绝不调用 getter (零调用).
    if (!d.enumerable || !("value" in d)) return null;
    out[key] = d.value;
  }
  return out;
}

const DEPTH_RANK: Record<string, number> = {
  headline: 0, deep: 1, deep_api: 2,
};

/** 会员对应 (仅权益预览, 灰显期 accessible_now 恒 false):
 *  free 目录 headline; entry 选教育类才 deep; medium 照
 *  quota/depth (购教育类 deep, 否则 headline); advanced
 *  superset 含低档 (购或选教育类 deep_api, 否则 deep). */
function entitlementDepth(
  tier: KnowledgeTeachingTier, chosen: boolean, purchased: boolean,
): string {
  if (tier === "free") return "headline";
  if (tier === "entry") return chosen ? "deep" : "headline";
  if (tier === "medium") return purchased ? "deep" : "headline";
  return purchased || chosen ? "deep_api" : "deep";
}

export function planCockpitKnowledgeTeaching(input: unknown) {
  const fail = (error: string) => ({
    ok: false as const, error,
    greyed: true as const, enabled: false as const,
    switch_state: "off-reserved" as const,
    facade_ready: false as const,
    sellable: 0, charging: false, price: null,
    purchasable: false, supply_ready: false,
  });
  const snap = ownSnapshot(input);
  if (!snap) return fail("invalid_knowledge_teaching_input");
  for (const k of ALLOWED) {
    if (!(k in snap)) return fail(`missing_${k}`);
  }
  // 硬闸恒定, 翻开一律具名拒 (含字符串/null/缺失冒充).
  if (snap.switch_state !== "off-reserved") {
    return fail("knowledge_teaching_switch_must_stay_off_reserved");
  }
  if (snap.greyed !== true) {
    return fail("knowledge_teaching_greyed_must_stay_true");
  }
  if (snap.enabled !== false) {
    return fail("knowledge_teaching_enabled_must_stay_false");
  }
  if (snap.sellable !== 0) return fail("sellable_must_stay_0");
  if (snap.charging !== false) return fail("charging_must_stay_false");
  if (snap.price !== null) return fail("price_must_stay_null");
  if (snap.purchasable !== false) {
    return fail("purchasable_must_stay_false");
  }
  if (snap.supply_ready !== false) {
    return fail("supply_ready_must_stay_false");
  }
  if (typeof snap.tier !== "string" ||
      !(TIERS as readonly string[]).includes(snap.tier)) {
    return fail("invalid_tier");
  }
  if (typeof snap.is_admin !== "boolean") return fail("invalid_is_admin");
  if (typeof snap.education_chosen !== "boolean") {
    return fail("invalid_education_chosen");
  }
  if (typeof snap.education_purchased !== "boolean") {
    return fail("invalid_education_purchased");
  }
  const tier = snap.tier as KnowledgeTeachingTier;
  const chosen = snap.education_chosen as boolean;
  const purchased = snap.education_purchased as boolean;
  const depth = entitlementDepth(tier, chosen, purchased);
  // superset: 本档权益深度不低于任一低档同选择下的深度.
  const tierIdx = TIERS.indexOf(tier);
  const supersetOk = TIERS.slice(0, tierIdx).every((lower) =>
    DEPTH_RANK[depth] >= DEPTH_RANK[entitlementDepth(
      lower, chosen, purchased)]);
  return {
    ok: true as const,
    nav_slot: {
      slot_id: "knowledge-teaching",
      label_zh: "知识教学",
      switch_state: "off-reserved" as const,
      greyed: true as const,
      enabled: false as const,
      // 管理员同灰显不走后门.
      admin_same_greyed: true as const,
      panel_zh: "筹备中",
      blockers: [...KNOWLEDGE_TEACHING_BLOCKERS],
      courses: [] as never[],
    },
    supply_chain: [...KNOWLEDGE_TEACHING_SUPPLY_CHAIN],
    bus_role_zh: "总线只拉线核验 can_use，不判等级",
    slots: KNOWLEDGE_TEACHING_SLOTS.map((s) => ({ ...s })),
    membership: {
      tier,
      depth,
      superset_includes_lower: supersetOk,
      accessible_now: false as const,
      // 单类加购只留开关位, 价格保留不落价目.
      addon_switch: "off-reserved" as const,
      price: null,
    },
    locks_verified: 0, locks_total: 19,
    true_numbers: 0, true_numbers_total: 118,
    summary_zh: "知识教学 · 筹备中 · 灰显预留未开通",
    facade_ready: false as const,
    sellable: 0, charging: false, price: null,
    purchasable: false, supply_ready: false,
  };
}

export function currentKnowledgeTeachingClaim() {
  return {
    tier: "free", is_admin: false,
    education_chosen: false, education_purchased: false,
    switch_state: "off-reserved", greyed: true, enabled: false,
    sellable: 0, charging: false, price: null,
    purchasable: false, supply_ready: false,
  };
}

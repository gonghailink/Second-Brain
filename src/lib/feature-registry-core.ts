// Feature registry — single source of truth (admin-superset gap3,
// 2026-12-24). Every public feature registers exactly once here:
// name x public x advanced x panel column. Membership basic/advanced
// lists, can_use, superset_check and the panel all read this table;
// tier-switch canvas names register here too (member body7), so a
// saved tier switch is a can_use feature, never a second namespace;
// a new public feature not registered here is an inversion (功能倒挂)
// waiting to happen, so registration is the gate. Lists below mirror
// the origin batch10 membership lists as of 2026-12-24 (basic 6,
// advanced 23); adding a feature means adding one row here only.
export type FeatureEntry = {
  name: string;
  public: boolean;
  advanced: boolean;
  column?: string;
};

export const FEATURE_REGISTRY: readonly FeatureEntry[] = [
  { name: "chart_basic", public: true, advanced: false },
  { name: "brain_navigate", public: true, advanced: false },
  { name: "document_creation", public: true, advanced: false },
  { name: "design_creation", public: true, advanced: false },
  { name: "image_creation", public: true, advanced: false },
  { name: "dev_assistant", public: true, advanced: false },
  // Free-tier switches (package-four-tier-core FREE_FEATURES).
  { name: "buy_goods", public: true, advanced: false },
  { name: "single_chat", public: true, advanced: false },
  { name: "data_headline", public: true, advanced: false },
  { name: "matrix_social", public: true, advanced: true, column: "matrix-social" },
  { name: "data_sale", public: true, advanced: true, column: "data-sale" },
  { name: "byo_key_ai", public: true, advanced: true },
  { name: "platform_compute", public: true, advanced: true },
  { name: "advanced_charts", public: true, advanced: true },
  { name: "storage_expanded", public: true, advanced: true },
  { name: "virtual_shop", public: true, advanced: true },
  { name: "virtual_ads", public: true, advanced: true },
  { name: "iot_connect", public: true, advanced: true },
  { name: "data_interface", public: true, advanced: true },
  { name: "task_center", public: true, advanced: true },
  { name: "document_creation_advanced", public: true, advanced: true },
  { name: "marketing_copy", public: true, advanced: true },
  { name: "business_assistant", public: true, advanced: true },
  { name: "design_creation_advanced", public: true, advanced: true },
  { name: "image_creation_advanced", public: true, advanced: true },
  { name: "ai_customer_service", public: true, advanced: true },
  { name: "content_review", public: true, advanced: true },
  { name: "dev_assistant_advanced", public: true, advanced: true },
  { name: "health_center", public: true, advanced: true },
  { name: "learning_center", public: true, advanced: true },
  { name: "finance_center", public: true, advanced: true },
  { name: "theme_skins", public: true, advanced: true },
  // Paid-tier switches (entry/medium/advanced tier features;
  // iot_connect already registered above). matrix_group_chat
  // stays OFF_RESERVED at the can_use gate, admin included.
  { name: "choose_one_data_source", public: true, advanced: true },
  { name: "group_chat", public: true, advanced: true },
  { name: "iot_data", public: true, advanced: true },
  { name: "own_data_source", public: true, advanced: true },
  { name: "all_data_by_category", public: true, advanced: true },
  { name: "data_api", public: true, advanced: true },
  { name: "matrix_group_chat", public: true, advanced: true },
] as const;

export const MEMBERSHIP_BASIC_FEATURES: readonly string[] = FEATURE_REGISTRY
  .filter((f) => f.public && !f.advanced)
  .map((f) => f.name);

export const MEMBERSHIP_ADVANCED_FEATURES: readonly string[] = FEATURE_REGISTRY
  .filter((f) => f.public && f.advanced)
  .map((f) => f.name);

export function featureEntry(name: string): FeatureEntry | null {
  return FEATURE_REGISTRY.find((f) => f.name === name) ?? null;
}

// Panel column -> advanced feature gating that whole column (null = not gated).
export function advancedFeatureForColumn(column: string): string | null {
  const hit = FEATURE_REGISTRY.find((f) => f.advanced && f.column === column);
  return hit ? hit.name : null;
}

export function publicFeatureCatalog(): { name: string; advanced: boolean }[] {
  return FEATURE_REGISTRY.filter((f) => f.public).map((f) => ({
    name: f.name,
    advanced: f.advanced,
  }));
}

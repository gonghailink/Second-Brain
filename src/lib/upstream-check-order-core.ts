// Second-layer upstream count faces pinned exact name/key order
// (2026-12-23): mothership-close and cockpit-membership-final
// verdicts only required upstream checks every-pass, so renamed/
// reordered/filler upstream checks drifted invisibly behind the
// top verdict. Pin exact order fail-closed; price=null.
export const UPSTREAM_ORDERS = {
  cockpit_close: ["final_acceptance_aligned", "finish_record_aligned", "progress_acceptance_pass", "deploy_not_ready_honest", "pending_agree_all_faces", "no_face_claims_deployed_or_purchasable", "price_null_not_deployed"],
  cockpit_final: ["columns_20_whitelist_panel_match", "admin_superset_no_inversion_complete", "panel_nodes_20_gw_route_contract", "panel_no_direct_db_no_keys", "chart_twelve_types", "chart_shape_recommend_covers_twelve", "chart_two_source_kinds_whitelisted", "package_final_acceptance_aligned", "membership_switch_package_faces_whitelisted", "presence_true_signal_two_seats", "weather_honest_source_no_fake_temp", "call_off_reserved_placeholder_only", "price_null_not_purchasable_not_deployed"],
  package_final: ["alignment_face_aligned", "term_face_aligned", "tiers_4m_1g_10g_groups_0_1_10", "terms_1_3_6_12_annual_pay10use12", "details_8_items_devices_0_10_100", "trial_7d_annual_10_12", "cost_never_exposed", "data_source_tiers_present", "vanity_generous_visible", "big_factory_reference_not_final", "rooting_raise_gated", "renewal_lock_protects_old_users", "price_null_everywhere"],
  revenue_ledger: ["cash_identity", "ordinary_zero_revenue", "addon_separate_from_tier", "deferred_fully_reserved", "future_money_not_earned", "survival_audit_pass", "price_null_not_purchasable"],
  copy_final: ["generous_audit_aligned", "first_come_audit_aligned", "old_user_copy_honest", "no_cost_leak_any_face", "no_forever_promise_any_face", "anchors_candidate_not_final", "cta_disabled_price_pending", "price_null_every_face"],
} as const;

// Closing-face second layer (2026-12-23): closing-stage and
// close-total verdicts only required upstream every-pass, so
// renamed/reordered/filler checks in mothership-close,
// cockpit-membership-final, closing-stage, mothership-final
// and package-close drifted behind the total. Pin exact order.
export const UPSTREAM_ORDERS_LAYER2 = {
  mothership_close: ["cockpit_close_pass", "package_final_aligned", "revenue_sample_accepted", "copy_final_aligned", "revenue_same_ledger_monthly", "revenue_same_ledger_rows_reverified", "pending_reserved_only", "deploy_not_ready_honest", "no_face_claims_deployed_or_purchasable", "price_null_sellable_zero"],
  cockpit_membership_final: ["cockpit_final_aligned", "package_final_aligned", "copy_final_aligned_cost_hidden", "columns_20_methods_fully_injected", "tiers_terms_package_shape", "deploy_blockers_honest_not_ready", "pending_reserved_exact", "price_null_not_purchasable_not_deployed"],
  closing_stage: ["mothership_close_pass", "cockpit_membership_final_aligned", "deploy_total_not_ready_honest", "stage_order_closing_before_deploy", "pending_reserved_exact", "no_face_claims_deployed_or_purchasable", "price_null_sellable_zero"],
  mothership_final: ["mothership_close_pass", "income_allocation_accepted", "package_copy_aligned", "progress_record_aligned", "revenue_same_ledger_monthly", "pending_reserved_only", "deploy_not_ready_honest", "no_face_claims_deployed_or_purchasable", "price_null_sellable_zero"],
  package_close: ["package_total_aligned", "term_acceptance_aligned", "revenue_final_face_honest", "income_allocation_face_honest", "generous_decent_copy_aligned", "first_come_care_copy_aligned", "revenue_renewal_ledger_monthly", "pending_consistent_reserved", "price_null_cost_hidden"],
} as const;

export function exactChecks(
  checks: unknown,
  field: "name" | "key",
  order: readonly string[],
): boolean {
  return (
    Array.isArray(checks) &&
    checks.length === order.length &&
    checks.every((c: any, i: number) => c && c[field] === order[i] && c.pass === true)
  );
}

// Second-layer upstream count faces pinned exact name/key order
// (2026-12-23): mothership-close and cockpit-membership-final
// verdicts only required upstream checks every-pass, so renamed/
// reordered/filler upstream checks drifted invisibly behind the
// top verdict. Pin exact order fail-closed; price=null.
export const UPSTREAM_ORDERS = {
  cockpit_close: ["final_acceptance_aligned", "finish_record_aligned", "progress_acceptance_pass", "deploy_not_ready_honest", "pending_agree_all_faces", "no_face_claims_deployed_or_purchasable", "price_null_not_deployed"],
  cockpit_final: ["columns_20_whitelist_panel_match", "admin_superset_no_inversion_complete", "panel_nodes_20_gw_route_contract", "panel_no_direct_db_no_keys", "chart_twelve_types", "chart_shape_recommend_covers_twelve", "chart_two_source_kinds_whitelisted", "package_final_acceptance_aligned", "membership_switch_package_faces_whitelisted", "presence_true_signal_two_seats", "weather_honest_source_no_fake_temp", "call_off_reserved_placeholder_only", "price_null_not_purchasable_not_deployed"],
  package_final: ["alignment_face_aligned", "term_face_aligned", "tiers_4m_300m_1g_10g_groups_0_0_1_10", "terms_1_3_6_12_annual_pay10use12", "details_8_items_devices_0_2_5_100", "trial_7d_annual_10_12", "cost_never_exposed", "data_source_tiers_present", "vanity_generous_visible", "big_factory_reference_not_final", "rooting_raise_gated", "renewal_lock_protects_old_users", "price_null_everywhere"],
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

// Grand-layer upstream faces (2026-12-23): cockpit close-grand
// only required close-total / membership-close /
// all-development / mothership-total checks every-pass, so
// renamed/reordered/filler checks in any of the four drifted
// behind the grand verdict. Pin exact name order fail-closed.
export const UPSTREAM_ORDERS_GRAND = {
  close_total: ["closing_stage_pass", "mothership_final_pass", "package_close_aligned", "pending_cross_face_consistent", "stage_order_before_deploy", "no_face_claims_deployed_or_purchasable", "price_null_sellable_zero_cost_hidden"],
  membership_close: ["package_final_aligned", "copy_final_aligned", "revenue_ledger_accepted", "progress_acceptance_aligned", "pending_agree_all_faces", "no_face_claims_purchasable_or_deployed", "package_close_aligned", "revenue_six_faces_accepted", "newer_faces_pending_honest", "membership_ops_wired", "revenue_monthly_ledgers_accepted", "revenue_monthly_rows_reverified", "revenue_monthly_allocation_from_final_row", "revenue_monthly_allocation_buckets_reverified", "revenue_monthly_allocation_shares_reverified", "revenue_owner_actual_share_reverified", "revenue_all_bucket_actual_shares_reverified", "price_null_sellable_zero"],
  all_development: ["all_development_close_pass", "mothership_final_pass", "progress_alignment_pass", "revenue_total_honest", "membership_cockpit_ops_wired", "membership_close_pass", "revenue_true_close_accepted", "cockpit_close_total_pass", "revenue_same_ledger_monthly", "revenue_renewal_ledger_monthly", "pending_reserved_only", "pending_price_all_faces_honest", "ten_faces_listed", "record_fresh_not_stale", "record_settled_blockers_exact", "record_cross_face_consistent", "stage_order_cross_face_consistent", "stage_table_direct_exact", "stage_table_dates_evidence_exact", "stage_evidence_exposed_exact", "stage_status_exposed_exact", "stage_status_summary_exposed_exact", "revenue_allocation_buckets_direct_only_exact", "deploy_after_all_dev_only", "no_face_claims_deployed_or_purchasable", "price_null_sellable_zero"],
  mothership_total: ["closeout_pass", "all_development_acceptance_pass", "membership_cockpit_wired", "membership_close_pass", "revenue_renewal_ledger_monthly", "revenue_same_ledger_monthly", "revenue_monthly_rows_reverified", "revenue_monthly_rows_exact_phase", "revenue_allocation_buckets_exact", "revenue_allocation_buckets_direct_only_exact", "owner_actual_share_total", "same_ledger_all_bucket_actual_shares_total", "pending_reserved_only", "record_consistent", "deploy_honestly_blocked", "no_face_claims_deployed_or_purchasable", "price_null_sellable_zero"],
} as const;

// Mothership-total upstream faces (2026-12-23): mothership-total
// only required closeout / all-development / membership-cockpit /
// membership-close checks every-pass, so renamed/reordered/filler
// checks drifted behind the total verdict. Pin exact name order
// fail-closed; all-development and membership-close reuse the
// grand orders above so the two pins cannot drift apart.
export const UPSTREAM_ORDERS_MOTHERSHIP_TOTAL = {
  closeout: ["mothership_final_pass", "deploy_total_honest_blocked", "package_total_aligned", "revenue_renewal_ledger_monthly", "revenue_same_ledger_monthly", "pending_reserved_only", "no_face_claims_deployed_or_purchasable", "price_null_sellable_zero"],
  all_development: UPSTREAM_ORDERS_GRAND.all_development,
  membership_cockpit: ["cockpit_membership_final_aligned", "mothership_close_pass", "membership_ops_all_wired", "cockpit_ui_ops_all_wired", "columns_20_methods_fully_injected", "chart_types_12", "pending_reserved_exact", "price_null_sellable_zero_not_deployed"],
  membership_close: UPSTREAM_ORDERS_GRAND.membership_close,
} as const;

// All-development upstream faces (2026-12-23): all-development
// acceptance only required close / mothership-final / progress /
// ops / membership-close / cockpit-total / stage-record checks
// every-pass, so renamed/reordered/filler checks drifted behind
// the verdict. Pin exact name order fail-closed; faces already
// pinned above reuse those orders so pins cannot drift apart.
export const UPSTREAM_ORDERS_ALL_DEV = {
  close: ["mothership_close_pass", "cockpit_membership_final_aligned", "package_total_aligned", "package_close_aligned", "deploy_total_honest_not_ready", "pending_reserved_only", "deploy_after_all_dev_only", "no_face_claims_deployed_or_purchasable", "price_null_sellable_zero"],
  mothership_final: UPSTREAM_ORDERS_LAYER2.mothership_final,
  progress: ["alignment_aligned_fresh", "checklist_honest_blockers", "probe_contract_not_executed", "final_pending_reserved", "stage_transition_criteria_listed", "no_skip_to_deployment_or_income", "price_null_not_deployed"],
  ops: UPSTREAM_ORDERS_MOTHERSHIP_TOTAL.membership_cockpit,
  membership_close: UPSTREAM_ORDERS_GRAND.membership_close,
  cockpit_total: UPSTREAM_ORDERS_GRAND.close_total,
  stage_record: ["five_stages_ordered", "order_never_skips", "finish_record_aligned", "package_record_aligned", "package_four_tiers_current", "every_stage_dated_evidenced", "price_null_not_deployed"],
} as const;

// All-development revenue upstream name lists (2026-12-23): the
// revenue-total / true-close / same-ledger / renewal-ledger
// faces expose checks (and total faces) as bare name strings;
// all-development only required accepted/length, so renamed/
// reordered/filler check names drifted behind the verdict.
// Pin exact name order fail-closed; price=null.
export const UPSTREAM_ORDERS_ALL_DEV_REVENUE = {
  revenue_total_checks: ["identity_shared", "ordinary_zero_addon_separate", "deferred_refunded_not_allocated", "allocation_total_accepted", "survival_first_cashout_zero", "pending_reserved", "six_faces_all_accepted", "price_null_not_purchasable"],
  revenue_total_faces: ["package_revenue_audit", "revenue_ledger_acceptance", "revenue_fuel", "income_allocation_acceptance", "revenue_final_acceptance", "revenue_allocation_total"],
  revenue_true_close: ["ledger_accepted", "final_accepted", "audit_addon_matches_ledger", "allocation_derived_from_ledger", "allocation_buckets_pinned", "income_allocation_accepted", "allocation_total_accepted", "total_acceptance_accepted", "price_null_not_purchasable"],
  revenue_same_ledger: ["cash_identity_every_month", "deferred_never_negative_zero_at_end", "refund_equals_unearned_deferred", "recognized_plus_refunded_equals_cash", "allocation_only_from_recognized", "month1_matches_snapshot_faces", "audit_final_row_identity", "price_null_not_purchasable"],
  revenue_renewal_ledger: ["cash_identity_every_month", "deferred_zero_both_cycle_ends", "renewal_cash_only_from_renewers_locked_price", "churn_stops_recognising", "refund_equals_unearned_deferred", "recognized_plus_refunded_equals_cash", "first12_matches_same_ledger_face", "allocation_only_from_recognized", "price_null_not_purchasable"],
} as const;

export function exactNames(names: unknown, order: readonly string[]): boolean {
  return (
    Array.isArray(names) &&
    names.length === order.length &&
    names.every((n: unknown, i: number) => n === order[i])
  );
}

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

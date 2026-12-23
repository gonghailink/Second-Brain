// Cockpit UI production API core — one face, whitelist-only calls into the
// 20 column skeletons (skeleton-first ruling 2026-12-22: all skeletons
// first, unified UI last, UI only calls interfaces).
// Pure logic, no bindings: session verification and column backends are
// injected by src/routes/cockpit-auth.ts. Fail-closed throughout:
// unknown column 404, non-whitelist method 403, backend not injected
// 503 (never fake success). production_connected counts only columns
// with a real injected backend.
import type { CockpitSession } from "./cockpit-gate-core";
import { buildMotherPanelData } from "./mother-panel-core";
import { MembershipRateLimiter, readBodyCapped } from "./membership-firewall";

export const COCKPIT_CALL_MAX_BODY_BYTES = 65_536;
export const COCKPIT_CALL_MAX_ARGS = 16;
export const COCKPIT_CALL_LIMIT_PER_MINUTE = 60;
export const COCKPIT_READ_LIMIT_PER_MINUTE = 120;

/** Per-session-user burst brake for the generic API face. Status (60),
 *  intent (10) and ticket mint (30) already brake per user before their
 *  D1 re-reads; this face did not — one session rotating IPs could call
 *  state-changing whitelist methods (or columns/panel reads) unbounded,
 *  each hit burning the route's users-row re-read plus backend D1 work.
 *  The route checks this before that re-read, keyed by the session-bound
 *  userId; write calls and reads get separate buckets so panel polling
 *  cannot starve calls, nor call spam hide inside the read allowance. */
export function createCockpitApiLimiter(now: () => number = Date.now): {
  check(userId: string, method: string): boolean;
} {
  const calls = new MembershipRateLimiter(COCKPIT_CALL_LIMIT_PER_MINUTE, now);
  const reads = new MembershipRateLimiter(COCKPIT_READ_LIMIT_PER_MINUTE, now);
  return {
    check(userId: string, method: string): boolean {
      return method === "POST" ? calls.check(userId) : reads.check(userId);
    },
  };
}
export const cockpitApiLimiter = createCockpitApiLimiter();

export const UI_WHITELIST: Record<string, readonly string[]> = {
  "admin-superset": ["can_use", "superset_check", "cockpit_final_acceptance", "cockpit_finish_record", "development_progress_record", "progress_record_alignment", "progress_alignment_acceptance", "cockpit_acceptance_close", "mothership_close", "all_development_close", "cockpit_membership_final_acceptance", "mothership_final_acceptance", "mothership_acceptance_closeout", "admin_action", "audit_log", "deploy_total_acceptance", "cockpit_closing_stage_acceptance", "membership_cockpit_close_check", "cockpit_close_total_acceptance", "all_development_acceptance", "mothership_total_acceptance", "cockpit_close_grand_acceptance", "cockpit_ai_agent_intent_face", "cockpit_eye_intent_face", "cockpit_ui_language", "cockpit_body_opening"],
  "audit": ["query", "verify_chain", "audit_log"],
  "auth": ["register", "login", "verify_session", "logout", "authorize", "audit_log"],
  "backup": ["verify_readback", "keep2_plan", "audit_log"],
  "brain-article": ["navigate", "read", "audit_log"],
  "call-placeholder": ["placeholder", "audit_log"],
  "chart": ["add_source", "fetch_source", "render", "set_pref"],
  "collab-chat": ["create_channel", "join", "leave", "post", "poll", "heartbeat", "status_light", "presence", "audit_log"],
  "collection": ["catalogue", "steady_acceptance", "run_cadence", "rhythm_acceptance", "freshness_check", "data_rhythm", "audit_log"],
  "data-sale": ["catalogue", "sellable_gate", "attribution"],
  "developer-ecosystem": ["apply", "call_interface", "applications", "review", "set_switch"],
  "erp": ["create", "assign", "advance", "approve", "reject", "audit_log", "task_center"],
  "guanshi": ["ask", "audit_log"],
  "health": ["check", "weather", "get_sound_pref", "set_sound_pref", "audit_log"],
  "junshi": ["assess", "audit_log"],
  "matrix-social": ["create_group", "add_member", "remove_member", "post", "audit_log"],
  "membership-switch": ["connect_device", "panel", "package_area", "place_order", "cancel_order", "expire_stale_pending_orders", "my_orders", "account_record", "request_downgrade", "data_center", "creation_center", "document_create", "design_create", "image_create", "works_shelf", "cockpit_starfield", "cockpit_opening_ceremony", "cockpit_luxury_frame", "cockpit_hologram_brain", "cockpit_left_column", "member_center", "five_face_overview", "storage_quota", "storage_stickiness", "capacity_pool", "region_pricing", "price_feel", "price_anchor", "tier_pricing_table", "tier_config", "virtual_shop_ads", "open_shop", "place_ad", "set_shop_ads_split", "tier_access", "matrix_group_chat", "tencent_tier_fusion", "sell_function_data_secret", "price_adjustment", "big_factory_price_reference", "rooting_stickiness", "package_alignment", "data_source_tier", "vanity_prestige", "package_page", "trial_apply", "get_billing_country", "set_billing_country", "package_details", "annual_term", "billing_period_ladder", "prepaid_cashflow", "cashflow_survival", "survival_cashflow_audit", "revenue_fuel", "repo_provision", "deletion_lifecycle", "cancel_membership", "restore_membership", "export_my_data", "payment_event", "set_entitlement", "set_data_permission", "audit_log", "admin_audit", "maintenance_inspection", "group_quota", "expiry_renewal", "renewal_price_lock", "term_acceptance", "package_final_acceptance", "old_user_lock_copy", "first_come_care_copy_audit", "package_record", "panel_deploy_checklist", "deploy_order_check", "generous_decent_copy_audit", "deploy_rollback_check", "deploy_probe_check", "copy_final_audit", "package_revenue_audit", "income_allocation_acceptance", "development_progress", "deploy_acceptance_check", "progress_record_acceptance", "revenue_ledger_acceptance", "revenue_final_acceptance", "package_copy_acceptance", "package_total_acceptance", "revenue_total_acceptance", "revenue_allocation_total", "package_close", "membership_close", "revenue_true_close", "revenue_same_ledger", "revenue_renewal_ledger", "skill_center", "doc_template_library", "doc_template_apply", "skill_security_face", "skill_security_review", "skill_fusion_face", "skill_fusion_register", "skill_register", "skill_use", "skill_annotate", "bind_referrer", "set_referral_share", "referral_commission", "marketing_copy_face", "marketing_copy_create", "content_review_face", "content_review_submit", "content_review_decide", "moderation_status", "moderation_sanction", "moderation_appeal", "moderation_appeal_review", "customer_service_face", "customer_service_submit", "business_assistant_face", "business_assistant_dispatch", "dev_assistant_face", "dev_assistant_create", "health_center_face", "health_center_record", "learning_center_face", "learning_center_progress", "finance_center_face", "finance_center_record", "cockpit_cursor_stardust", "lightup_moment_face", "lightup_moment_seen", "cockpit_empty_nebula", "sound_design_face", "sound_design_set", "theme_skin_face", "theme_skin_select", "fleet_medal_rank", "cockpit_knowledge_starmap", "cockpit_motion_light", "cockpit_right_market", "cockpit_evolution_interface", "cockpit_deep_space", "cockpit_luxury_typography", "cockpit_control_room_layout", "cockpit_body_backdrop", "cockpit_voice_intent_face", "cockpit_responsive_acceptance", "cockpit_holo_button", "cockpit_body_frame", "cockpit_ai_agent_intent_face", "cockpit_eye_intent_face", "cockpit_body_starmap", "cockpit_ui_language", "cockpit_body_lightup", "cockpit_brand", "cockpit_body_sound", "cockpit_body_stardust", "cockpit_holo_interact", "cockpit_body_motion", "cockpit_body_typography", "cockpit_glow_brain", "cockpit_body_evolution, "cockpit_reactor_ring"],
  "membership-switch": ["connect_device", "panel", "package_area", "place_order", "cancel_order", "expire_stale_pending_orders", "my_orders", "account_record", "request_downgrade", "data_center", "creation_center", "document_create", "design_create", "image_create", "works_shelf", "cockpit_starfield", "cockpit_opening_ceremony", "cockpit_luxury_frame", "cockpit_hologram_brain", "cockpit_left_column", "member_center", "five_face_overview", "storage_quota", "storage_stickiness", "capacity_pool", "region_pricing", "price_feel", "price_anchor", "tier_pricing_table", "tier_config", "virtual_shop_ads", "open_shop", "place_ad", "set_shop_ads_split", "tier_access", "matrix_group_chat", "tencent_tier_fusion", "sell_function_data_secret", "price_adjustment", "big_factory_price_reference", "rooting_stickiness", "package_alignment", "data_source_tier", "vanity_prestige", "package_page", "trial_apply", "get_billing_country", "set_billing_country", "package_details", "annual_term", "billing_period_ladder", "prepaid_cashflow", "cashflow_survival", "survival_cashflow_audit", "revenue_fuel", "repo_provision", "deletion_lifecycle", "cancel_membership", "restore_membership", "export_my_data", "payment_event", "set_entitlement", "set_data_permission", "audit_log", "admin_audit", "maintenance_inspection", "group_quota", "expiry_renewal", "renewal_price_lock", "term_acceptance", "package_final_acceptance", "old_user_lock_copy", "first_come_care_copy_audit", "package_record", "panel_deploy_checklist", "deploy_order_check", "generous_decent_copy_audit", "deploy_rollback_check", "deploy_probe_check", "copy_final_audit", "package_revenue_audit", "income_allocation_acceptance", "development_progress", "deploy_acceptance_check", "progress_record_acceptance", "revenue_ledger_acceptance", "revenue_final_acceptance", "package_copy_acceptance", "package_total_acceptance", "revenue_total_acceptance", "revenue_allocation_total", "package_close", "membership_close", "revenue_true_close", "revenue_same_ledger", "revenue_renewal_ledger", "skill_center", "doc_template_library", "doc_template_apply", "skill_security_face", "skill_security_review", "skill_fusion_face", "skill_fusion_register", "skill_register", "skill_use", "skill_annotate", "bind_referrer", "set_referral_share", "referral_commission", "marketing_copy_face", "marketing_copy_create", "content_review_face", "content_review_submit", "content_review_decide", "moderation_status", "moderation_sanction", "moderation_appeal", "moderation_appeal_review", "customer_service_face", "customer_service_submit", "business_assistant_face", "business_assistant_dispatch", "dev_assistant_face", "dev_assistant_create", "health_center_face", "health_center_record", "learning_center_face", "learning_center_progress", "finance_center_face", "finance_center_record", "cockpit_cursor_stardust", "lightup_moment_face", "lightup_moment_seen", "cockpit_empty_nebula", "sound_design_face", "sound_design_set", "theme_skin_face", "theme_skin_select", "fleet_medal_rank", "cockpit_knowledge_starmap", "cockpit_motion_light", "cockpit_right_market", "cockpit_evolution_interface", "cockpit_deep_space", "cockpit_luxury_typography", "cockpit_control_room_layout", "cockpit_body_backdrop", "cockpit_voice_intent_face", "cockpit_responsive_acceptance", "cockpit_holo_button", "cockpit_body_frame", "cockpit_ai_agent_intent_face", "cockpit_eye_intent_face", "cockpit_body_starmap", "cockpit_ui_language", "cockpit_body_lightup", "cockpit_brand", "cockpit_body_sound", "cockpit_body_stardust", "cockpit_holo_interact", "cockpit_body_motion", "cockpit_body_typography", "cockpit_glow_brain", "cockpit_reactor_ring"],
"connect_device", "panel", "package_area", "place_order", "cancel_order", "expire_stale_pending_orders", "my_orders", "account_record", "request_downgrade", "data_center", "creation_center", "document_create", "design_create", "image_create", "works_shelf", "cockpit_starfield", "cockpit_opening_ceremony", "cockpit_luxury_frame", "cockpit_hologram_brain", "cockpit_left_column", "member_center", "five_face_overview", "storage_quota", "storage_stickiness", "capacity_pool", "region_pricing", "price_feel", "price_anchor", "tier_pricing_table", "tier_config", "virtual_shop_ads", "open_shop", "place_ad", "set_shop_ads_split", "tier_access", "matrix_group_chat", "tencent_tier_fusion", "sell_function_data_secret", "price_adjustment", "big_factory_price_reference", "rooting_stickiness", "package_alignment", "data_source_tier", "vanity_prestige", "package_page", "trial_apply", "get_billing_country", "set_billing_country", "package_details", "annual_term", "billing_period_ladder", "prepaid_cashflow", "cashflow_survival", "survival_cashflow_audit", "revenue_fuel", "repo_provision", "deletion_lifecycle", "cancel_membership", "restore_membership", "export_my_data", "payment_event", "set_entitlement", "set_data_permission", "audit_log", "admin_audit", "maintenance_inspection", "group_quota", "expiry_renewal", "renewal_price_lock", "term_acceptance", "package_final_acceptance", "old_user_lock_copy", "first_come_care_copy_audit", "package_record", "panel_deploy_checklist", "deploy_order_check", "generous_decent_copy_audit", "deploy_rollback_check", "deploy_probe_check", "copy_final_audit", "package_revenue_audit", "income_allocation_acceptance", "development_progress", "deploy_acceptance_check", "progress_record_acceptance", "revenue_ledger_acceptance", "revenue_final_acceptance", "package_copy_acceptance", "package_total_acceptance", "revenue_total_acceptance", "revenue_allocation_total", "package_close", "membership_close", "revenue_true_close", "revenue_same_ledger", "revenue_renewal_ledger", "skill_center", "doc_template_library", "doc_template_apply", "skill_security_face", "skill_security_review", "skill_fusion_face", "skill_fusion_register", "skill_register", "skill_use", "skill_annotate", "bind_referrer", "set_referral_share", "referral_commission", "marketing_copy_face", "marketing_copy_create", "content_review_face", "content_review_submit", "content_review_decide", "moderation_status", "moderation_sanction", "moderation_appeal", "moderation_appeal_review", "customer_service_face", "customer_service_submit", "business_assistant_face", "business_assistant_dispatch", "dev_assistant_face", "dev_assistant_create", "health_center_face", "health_center_record", "learning_center_face", "learning_center_progress", "finance_center_face", "finance_center_record", "cockpit_cursor_stardust", "lightup_moment_face", "lightup_moment_seen", "cockpit_empty_nebula", "sound_design_face", "sound_design_set", "theme_skin_face", "theme_skin_select", "fleet_medal_rank", "cockpit_knowledge_starmap", "cockpit_motion_light", "cockpit_right_market", "cockpit_evolution_interface", "cockpit_deep_space", "cockpit_luxury_typography", "cockpit_control_room_layout", "cockpit_body_backdrop", "cockpit_voice_intent_face", "cockpit_responsive_acceptance", "cockpit_holo_button", "cockpit_body_frame", "cockpit_ai_agent_intent_face", "cockpit_eye_intent_face", "cockpit_body_starmap", "cockpit_ui_language", "cockpit_body_lightup", "cockpit_brand", "cockpit_body_sound", "cockpit_body_stardust", "cockpit_holo_interact", "cockpit_body_motion", "cockpit_body_typography", "cockpit_glow_brain", "cockpit_stage_color"
  "notification": ["notify", "list_inbox", "ack", "unread", "set_pref", "audit_log"],
  "semantic-column": ["search"],
  "user-data-sovereignty": ["put", "read_raw", "export", "set_consent", "aggregate", "audit_log"],
};

export const UI_COLUMNS: readonly string[] = Object.keys(UI_WHITELIST).sort();

export type UiBackendFn = (
  ...args: unknown[]
) => Promise<unknown> | unknown;
export type UiBackends = Partial<Record<string, Record<string, UiBackendFn>>>;

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      "cache-control": "private, no-store",
    },
  });
}

export function connectedColumns(backends: UiBackends): string[] {
  return UI_COLUMNS.filter(
    (c) => backends[c] && Object.keys(backends[c] as object).length > 0,
  );
}

/** Handle /cockpit/api/* for an already gate-approved session.
 *  Returns null for non-API paths so static assets keep serving. */
export async function handleCockpitApi(
  request: Request,
  url: URL,
  session: CockpitSession,
  backends: UiBackends,
): Promise<Response | null> {
  if (!url.pathname.startsWith("/cockpit/api/")) return null;
  const connected = connectedColumns(backends);
  const productionConnected = `${connected.length}/${UI_COLUMNS.length}`;

  if (url.pathname === "/cockpit/api/columns" && request.method === "GET") {
    return json(200, {
      ok: true,
      columns: UI_COLUMNS,
      whitelist: UI_WHITELIST,
      production_connected: productionConnected,
      connected,
      role: session.role,
    });
  }

  // Mother panel organ graph: derived from injected backends, addressed
  // only by gw route contract; panel never touches DB or holds keys.
  if (url.pathname === "/cockpit/api/panel" && request.method === "GET") {
    return json(200, buildMotherPanelData(backends, session.role));
  }

  if (url.pathname === "/cockpit/api/call" && request.method === "POST") {
    // Same-origin JSON only, before any backend runs: this face can call
    // state-changing whitelist methods (membership set_entitlement,
    // set_data_permission, erp advance, ...), so it gets the same face
    // as login/intent — a browser POST always carries Origin, a missing
    // or foreign one is not the cockpit, and a text/plain simple request
    // must not reach a backend on the session cookie alone.
    const ct = (request.headers.get("content-type") ?? "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    if (request.headers.get("origin") !== url.origin || ct !== "application/json") {
      return json(403, { ok: false, error: "cross_origin" });
    }
    // Body measured on the actual stream and capped, strict top-level
    // whitelist: request.json() read unbounded, and unknown fields were
    // ignored — a giant body must not reach JSON parsing / backends, and
    // a smuggled field (session/role/...) is refused, not dropped.
    const raw = await readBodyCapped(request, COCKPIT_CALL_MAX_BODY_BYTES);
    if (raw === null) return json(413, { ok: false, error: "body_too_large" });
    let d: { column?: unknown; method?: unknown; args?: unknown };
    try {
      d = JSON.parse(raw) as typeof d;
    } catch {
      return json(400, { ok: false, error: "bad_json" });
    }
    if (!d || typeof d !== "object" || Array.isArray(d)) {
      return json(400, { ok: false, error: "bad_body" });
    }
    for (const key of Object.keys(d)) {
      if (key !== "column" && key !== "method" && key !== "args") {
        return json(400, { ok: false, error: `unknown_field:${key}` });
      }
    }
    if (
      d.args !== undefined &&
      (!Array.isArray(d.args) || d.args.length > COCKPIT_CALL_MAX_ARGS)
    ) {
      return json(400, { ok: false, error: "bad_args" });
    }
    const column = typeof d?.column === "string" ? d.column : "";
    const method = typeof d?.method === "string" ? d.method : "";
    const args = Array.isArray(d?.args) ? d.args : [];
    if (!UI_COLUMNS.includes(column)) {
      return json(404, { ok: false, error: `unknown_column:${column}` });
    }
    if (!UI_WHITELIST[column].includes(method)) {
      return json(403, { ok: false, error: `ui_cannot_call:${column}.${method}` });
    }
    const fn = backends[column]?.[method];
    if (typeof fn !== "function") {
      return json(503, {
        ok: false,
        error: `backend_not_connected:${column}`,
        production_connected: productionConnected,
      });
    }
    try {
      const result = await fn(...args, { session });
      return json(200, { ok: true, column, method, result });
    } catch (e) {
      const err = e as Error;
      return json(400, {
        ok: false,
        error: `${err?.name ?? "Error"}: ${err?.message ?? String(e)}`,
      });
    }
  }

  return json(404, { ok: false, error: "not_found" });
}

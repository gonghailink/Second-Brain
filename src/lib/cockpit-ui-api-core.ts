// Cockpit UI production API core — one face, whitelist-only calls into the
// 20 column skeletons (skeleton-first ruling 2026-12-22: all skeletons
// first, unified UI last, UI only calls interfaces).
// Pure logic, no bindings: session verification and column backends are
// injected by src/routes/cockpit-auth.ts. Fail-closed throughout:
// unknown column 404, non-whitelist method 403, backend not injected
// 503 (never fake success). production_connected counts only columns
// with a real injected backend.
import { hasLoneSurrogate, isSameOriginRequest, type CockpitSession } from "./cockpit-gate-core";
import { buildMotherPanelData } from "./mother-panel-core";
import { MembershipRateLimiter, readBodyCappedUtf8 } from "./membership-firewall";
import {
  degradedGuestSession,
  isDegradedVisualMethod,
} from "./cockpit-degraded-render-core";

export const COCKPIT_CALL_MAX_BODY_BYTES = 65_536;
export const COCKPIT_CALL_MAX_ARGS = 16;
export const COCKPIT_CALL_LIMIT_PER_MINUTE = 60;
export const COCKPIT_READ_LIMIT_PER_MINUTE = 120;
/** One page load fires ~53 visual-layer calls; at 60 POST/min the
 *  brake blocked the page itself. Clients coalesce a page's calls
 *  into ONE /cockpit/api/batch (counts once against the brake) and
 *  cache visual config client-side — see cockpit-config-call.js. */
export const COCKPIT_BATCH_MAX_CALLS = 64;
export const COCKPIT_BATCH_MAX_BODY_BYTES = 262_144;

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
/** Degraded visual face brake, separate from the authed 60/min:
 *  a page load is ~3 chunked batches, so 240/min still allows
 *  ~80 page loads/min per IP while visual plans (deterministic,
 *  no user data) never 429 in normal use. Data methods never
 *  reach this face. */
export const COCKPIT_DEGRADED_LIMIT_PER_MINUTE = 240;
const degradedLimiter = new MembershipRateLimiter(
  COCKPIT_DEGRADED_LIMIT_PER_MINUTE);
export function checkDegradedVisualBrake(ip: string): boolean {
  return degradedLimiter.check(`degraded:${ip}`);
}

export const UI_WHITELIST: Record<string, readonly string[]> = {
  "admin-superset": ["overview", "health", "can_use", "superset_check", "cockpit_final_acceptance", "cockpit_finish_record", "development_progress_record", "progress_record_alignment", "progress_alignment_acceptance", "cockpit_acceptance_close", "mothership_close", "all_development_close", "cockpit_membership_final_acceptance", "mothership_final_acceptance", "mothership_acceptance_closeout", "admin_action", "audit_log", "deploy_total_acceptance", "cockpit_closing_stage_acceptance", "membership_cockpit_close_check", "cockpit_close_total_acceptance", "all_development_acceptance", "mothership_total_acceptance", "cockpit_close_grand_acceptance"],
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
  "erp": ["create", "assign", "advance", "approve", "reject", "audit_log", "task_center", "overview"],
  "guanshi": ["ask", "audit_log"],
  "health": ["check", "weather", "get_sound_pref", "set_sound_pref", "get_language_pref", "set_language_pref", "clear_language_pref", "audit_log"],
  "junshi": ["assess", "audit_log"],
  "matrix-social": ["create_group", "add_member", "remove_member", "post", "audit_log"],
  "membership-switch": ["connect_device", "panel", "package_area", "place_order", "cancel_order", "expire_stale_pending_orders", "my_orders", "account_record", "request_downgrade", "data_center", "creation_center", "document_create", "design_create", "image_create", "works_shelf", "cockpit_starfield", "cockpit_opening_ceremony", "cockpit_luxury_frame", "cockpit_hologram_brain", "cockpit_left_column", "member_center", "member_accounts", "five_face_overview", "storage_quota", "storage_stickiness", "capacity_pool", "region_pricing", "price_feel", "price_anchor", "tier_pricing_table", "tier_config", "virtual_shop_ads", "open_shop", "place_ad", "set_shop_ads_split", "tier_access", "matrix_group_chat", "tencent_tier_fusion", "sell_function_data_secret", "price_adjustment", "big_factory_price_reference", "rooting_stickiness", "package_alignment", "data_source_tier", "vanity_prestige", "package_page", "trial_apply", "get_billing_country", "set_billing_country", "package_details", "annual_term", "billing_period_ladder", "prepaid_cashflow", "cashflow_survival", "survival_cashflow_audit", "revenue_fuel", "repo_provision", "deletion_lifecycle", "cancel_membership", "restore_membership", "export_my_data", "payment_event", "set_entitlement", "set_data_permission", "audit_log", "admin_audit", "maintenance_inspection", "group_quota", "expiry_renewal", "renewal_price_lock", "term_acceptance", "package_final_acceptance", "old_user_lock_copy", "first_come_care_copy_audit", "package_record", "panel_deploy_checklist", "deploy_order_check", "generous_decent_copy_audit", "deploy_rollback_check", "deploy_probe_check", "static_asset_probe_check", "copy_final_audit", "package_revenue_audit", "income_allocation_acceptance", "development_progress", "deploy_acceptance_check", "progress_record_acceptance", "revenue_ledger_acceptance", "revenue_final_acceptance", "package_copy_acceptance", "package_total_acceptance", "revenue_total_acceptance", "revenue_allocation_total", "package_close", "membership_close", "revenue_true_close", "revenue_same_ledger", "revenue_renewal_ledger", "skill_center", "doc_template_library", "doc_template_apply", "skill_security_face", "skill_security_review", "skill_fusion_face", "skill_fusion_register", "skill_register", "skill_use", "skill_annotate", "bind_referrer", "set_referral_share", "referral_commission", "marketing_copy_face", "marketing_copy_create", "content_review_face", "content_review_submit", "content_review_decide", "moderation_status", "moderation_sanction", "moderation_appeal", "moderation_appeal_review", "customer_service_face", "customer_service_submit", "business_assistant_face", "business_assistant_dispatch", "dev_assistant_face", "dev_assistant_create", "health_center_face", "health_center_record", "learning_center_face", "learning_center_progress", "finance_center_face", "finance_center_record", "cockpit_cursor_stardust", "lightup_moment_face", "lightup_moment_seen", "cockpit_empty_nebula", "sound_design_face", "sound_design_set", "theme_skin_face", "theme_skin_select", "fleet_medal_rank", "cockpit_knowledge_starmap", "cockpit_motion_light", "cockpit_right_market", "cockpit_evolution_interface", "cockpit_deep_space", "cockpit_luxury_typography", "cockpit_control_room_layout", "cockpit_body_backdrop", "cockpit_voice_intent_face", "cockpit_responsive_acceptance", "cockpit_holo_button", "cockpit_body_frame", "cockpit_ai_agent_intent_face", "cockpit_eye_intent_face", "cockpit_body_starmap", "cockpit_ui_language", "cockpit_body_lightup", "cockpit_brand", "cockpit_body_sound", "cockpit_body_stardust", "cockpit_holo_interact", "cockpit_body_motion", "cockpit_body_typography", "cockpit_glow_brain", "cockpit_neural_signal", "cockpit_reactor_ring", "cockpit_waveform_bars", "cockpit_glass_panel", "cockpit_body_evolution", "cockpit_stage_color", "cockpit_boot_sequence", "cockpit_gesture_intent_face", "cockpit_head_parallax", "cockpit_bloom_glow", "cockpit_body_opening", "cockpit_scanline", "cockpit_fullscreen_nav", "cockpit_en_labels", "cockpit_reference_align", "cockpit_mount_guard", "cockpit_first_screen_hierarchy", "cockpit_fps_guard", "cockpit_degraded_render", "can_use", "cockpit_holo_frame_bg", "cockpit_knowledge_search", "cockpit_endpoint_guard", "cockpit_recurrence_guard", "cockpit_console_zero"],  "notification": ["notify", "list_inbox", "ack", "unread", "set_pref", "audit_log"],
  "semantic-column": ["search"],
  "user-data-sovereignty": ["put", "read_raw", "export", "set_consent", "aggregate", "audit_log"],
};

export const UI_COLUMNS: readonly string[] = Object.keys(UI_WHITELIST).sort();

export type UiBackendFn = (
  ...args: unknown[]
) => Promise<unknown> | unknown;
export type UiBackends = Partial<Record<string, Record<string, UiBackendFn>>>;

function json(status: number, body: unknown): Response {
  let text: string;
  try {
    text = JSON.stringify(body) ?? "null";
  } catch {
    status = 502;
    text = JSON.stringify({ ok: false, error: "backend_bad_result" });
  }
  return new Response(text, {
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


type CallOutcome = { status: number; body: Record<string, unknown> };

/** Outbound face: backend errors were echoed unbounded with lone
 *  surrogates intact (a stored/user string inside an error message
 *  rode straight back to the cockpit, UTF-8-encoding to U+FFFD on
 *  display), and a circular/BigInt backend result made json()
 *  throw unhandled — one bad column crashed the whole call/batch
 *  face. Errors are rebuilt bounded and clean; results must prove
 *  JSON-serializable and lone-surrogate-free before they ride. */
export const COCKPIT_ERROR_MAX_CHARS = 512;
function cleanBoundedText(s: string, max: number): string {
  let out = "";
  for (let i = 0; i < s.length && out.length < max; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = s.charCodeAt(i + 1);
      if (n >= 0xdc00 && n <= 0xdfff) {
        if (out.length + 2 > max) break;
        out += s[i] + s[i + 1];
        i++;
      }
      continue;
    }
    if (c >= 0xdc00 && c <= 0xdfff) continue;
    out += s[i];
  }
  return out;
}
function backendErrorFace(e: unknown): string {
  try {
    const err = e as Error;
    const name = typeof err?.name === "string" && err.name
      ? cleanBoundedText(err.name, 64) : "Error";
    const message = typeof err?.message === "string" && err.message
      ? cleanBoundedText(err.message, COCKPIT_ERROR_MAX_CHARS)
      : typeof e === "string" && e
        ? cleanBoundedText(e, COCKPIT_ERROR_MAX_CHARS)
        : "backend_error";
    return `${name || "Error"}: ${message || "backend_error"}`;
  } catch {
    return "Error: backend_error";
  }
}
export const COCKPIT_RESULT_MAX_NODES = 200_000;
export function resultIsJsonSafe(result: unknown): boolean {
  if (result === undefined) return true;
  try {
    if (JSON.stringify(result) === undefined) return false;
  } catch {
    return false;
  }
  const stack: unknown[] = [result];
  let nodes = 0;
  try {
    while (stack.length > 0) {
      if (++nodes > COCKPIT_RESULT_MAX_NODES) return false;
      const v = stack.pop();
      if (typeof v === "string") {
        if (hasLoneSurrogate(v)) return false;
      } else if (Array.isArray(v)) {
        for (const item of v) stack.push(item);
      } else if (v && typeof v === "object") {
        for (const [k, item] of Object.entries(v as Record<string, unknown>)) {
          if (hasLoneSurrogate(k)) return false;
          stack.push(item);
        }
      }
    }
  } catch {
    return false;
  }
  return true;
}

async function dispatchCall(
  column: string, method: string, args: unknown[],
  session: CockpitSession, backends: UiBackends,
  productionConnected: string,
): Promise<CallOutcome> {
  if (!UI_COLUMNS.includes(column)) {
    return { status: 404, body: { ok: false, error: `unknown_column:${column}` } };
  }
  if (!UI_WHITELIST[column].includes(method)) {
    return { status: 403, body: { ok: false, error: `ui_cannot_call:${column}.${method}` } };
  }
  const fn = backends[column]?.[method];
  if (typeof fn !== "function") {
    return { status: 503, body: { ok: false, error: `backend_not_connected:${column}`, production_connected: productionConnected } };
  }
  try {
    const result = await fn(...args, { session });
    if (!resultIsJsonSafe(result)) {
      return { status: 502, body: { ok: false, error: "backend_bad_result" } };
    }
    return { status: 200, body: { ok: true, column, method, result } };
  } catch (e) {
    return { status: 400, body: { ok: false, error: backendErrorFace(e) } };
  }
}

/** Deep lone-surrogate scan over parsed args (values and object
 *  keys), iterative with a node budget so a deeply nested body
 *  cannot blow the stack here. A JSON "\ud800" escape is legal
 *  bytes, so the fatal-UTF-8 body read does not catch it; the
 *  first UTF-8 encode downstream (D1 bind, upstream fetch) would
 *  silently rewrite it to U+FFFD and a state-changing whitelist
 *  method would run/store text the client never sent — the same
 *  tamper the invalid-UTF-8 face closed, one layer in. Over
 *  budget counts as bad shape, never a partial pass. */
export const COCKPIT_CALL_MAX_ARG_NODES = 10_000;
export function argsHaveLoneSurrogate(args: unknown[]): boolean {
  const stack: unknown[] = [...args];
  let nodes = 0;
  while (stack.length > 0) {
    if (++nodes > COCKPIT_CALL_MAX_ARG_NODES) return true;
    const v = stack.pop();
    if (typeof v === "string") {
      if (hasLoneSurrogate(v)) return true;
    } else if (Array.isArray(v)) {
      for (const item of v) stack.push(item);
    } else if (v && typeof v === "object") {
      for (const [k, item] of Object.entries(v as Record<string, unknown>)) {
        if (hasLoneSurrogate(k)) return true;
        stack.push(item);
      }
    }
  }
  return false;
}

function parseCallItem(d: unknown): { column: string; method: string; args: unknown[] } | null {
  if (!d || typeof d !== "object" || Array.isArray(d)) return null;
  const o = d as { column?: unknown; method?: unknown; args?: unknown };
  for (const key of Object.keys(o)) {
    if (key !== "column" && key !== "method" && key !== "args") return null;
  }
  if (o.args !== undefined && (!Array.isArray(o.args) || o.args.length > COCKPIT_CALL_MAX_ARGS)) return null;
  // Column/method are whitelist names (short, plain); anything
  // longer or carrying a lone surrogate is bad shape, not a name
  // to echo back unbounded in unknown_column/ui_cannot_call.
  const column = typeof o.column === "string" ? o.column : "";
  const method = typeof o.method === "string" ? o.method : "";
  if (
    column.length > 128 || method.length > 128 ||
    hasLoneSurrogate(column) || hasLoneSurrogate(method)
  ) {
    return null;
  }
  const args = Array.isArray(o.args) ? o.args : [];
  if (argsHaveLoneSurrogate(args)) return null;
  return { column, method, args };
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
    if (!isSameOriginRequest(request.headers.get("origin"), url.origin, request.headers.get("host")) || ct !== "application/json") {
      return json(403, { ok: false, error: "cross_origin" });
    }
    // Body measured on the actual stream and capped, strict top-level
    // whitelist: request.json() read unbounded, and unknown fields were
    // ignored — a giant body must not reach JSON parsing / backends, and
    // a smuggled field (session/role/...) is refused, not dropped.
    // Fatal UTF-8: the lossy decoder collapses distinct invalid
    // bytes (0xff vs 0xfe) to the same U+FFFD inside args, so a
    // state-changing whitelist method would run on text the client
    // never sent. Invalid encoding is bad_json, zero dispatch.
    const read = await readBodyCappedUtf8(request, COCKPIT_CALL_MAX_BODY_BYTES);
    if (!read.ok) {
      return read.error === "body_too_large"
        ? json(413, { ok: false, error: "body_too_large" })
        : json(400, { ok: false, error: "bad_json" });
    }
    const raw = read.text;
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
        // Echo only a bounded plain key; a giant/lone-surrogate key
        // is refused without reflecting it back unbounded/tampered.
        const echo = key.length <= 128 && !hasLoneSurrogate(key) ? `:${key}` : "";
        return json(400, { ok: false, error: `unknown_field${echo}` });
      }
    }
    if (
      d.args !== undefined &&
      (!Array.isArray(d.args) || d.args.length > COCKPIT_CALL_MAX_ARGS)
    ) {
      return json(400, { ok: false, error: "bad_args" });
    }
    const item = parseCallItem(d);
    if (!item) return json(400, { ok: false, error: "bad_call" });
    const out = await dispatchCall(item.column, item.method, item.args, session, backends, productionConnected);
    return json(out.status, out.body);
  }

  if (url.pathname === "/cockpit/api/batch" && request.method === "POST") {
    const ct = (request.headers.get("content-type") ?? "")
      .split(";")[0].trim().toLowerCase();
    if (!isSameOriginRequest(request.headers.get("origin"), url.origin, request.headers.get("host")) || ct !== "application/json") {
      return json(403, { ok: false, error: "cross_origin" });
    }
    const read = await readBodyCappedUtf8(request, COCKPIT_BATCH_MAX_BODY_BYTES);
    if (!read.ok) {
      return read.error === "body_too_large"
        ? json(413, { ok: false, error: "body_too_large" })
        : json(400, { ok: false, error: "bad_json" });
    }
    const raw = read.text;
    let d: { calls?: unknown };
    try { d = JSON.parse(raw) as typeof d; } catch {
      return json(400, { ok: false, error: "bad_json" });
    }
    if (!d || typeof d !== "object" || Array.isArray(d) ||
        !Array.isArray(d.calls) || d.calls.length === 0 ||
        d.calls.length > COCKPIT_BATCH_MAX_CALLS ||
        Object.keys(d).some((k) => k !== "calls")) {
      return json(400, { ok: false, error: "bad_batch" });
    }
    const results: CallOutcome[] = [];
    for (const rawItem of d.calls) {
      const item = parseCallItem(rawItem);
      results.push(item
        ? await dispatchCall(item.column, item.method, item.args, session, backends, productionConnected)
        : { status: 400, body: { ok: false, error: "bad_call" } });
    }
    return json(200, { ok: true, batch: true, results });
  }

  return json(404, { ok: false, error: "not_found" });
}

/** 401 degraded rendering: no session, pure visual plans only.
 *  Returns null when the call is not degradable so the route
 *  keeps its 401. Same-origin JSON + capped body + strict
 *  fields, same face as the authed call. The plan rides at
 *  top level (labelled degraded) so visual clients mount
 *  the particle brain / colorful layers as-is. */
export async function handleDegradedCockpitApi(
  request: Request,
  url: URL,
  backends: UiBackends,
): Promise<Response | null> {
  const isBatch = url.pathname === "/cockpit/api/batch";
  if ((url.pathname !== "/cockpit/api/call" && !isBatch) || request.method !== "POST") {
    return null;
  }
  const ct = (request.headers.get("content-type") ?? "")
    .split(";")[0].trim().toLowerCase();
  if (!isSameOriginRequest(request.headers.get("origin"), url.origin, request.headers.get("host")) || ct !== "application/json") {
    return null;
  }
  const read = await readBodyCappedUtf8(
    request, isBatch ? COCKPIT_BATCH_MAX_BODY_BYTES : COCKPIT_CALL_MAX_BODY_BYTES);
  if (!read.ok) {
    return read.error === "body_too_large"
      ? json(413, { ok: false, error: "body_too_large" })
      : null;
  }
  const raw = read.text;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return null; }
  if (isBatch) {
    const d = parsed as { calls?: unknown };
    if (!d || typeof d !== "object" || Array.isArray(d) ||
        !Array.isArray(d.calls) || d.calls.length === 0 ||
        d.calls.length > COCKPIT_BATCH_MAX_CALLS ||
        Object.keys(d).some((k) => k !== "calls")) return null;
    const session = degradedGuestSession(Math.floor(Date.now() / 1000));
    const results: CallOutcome[] = [];
    for (const rawItem of d.calls) {
      const item = parseCallItem(rawItem);
      if (!item || !isDegradedVisualMethod(item.column, item.method)) {
        results.push({ status: 401, body: { ok: false, error: "unauthorized" } });
        continue;
      }
      const fn = backends[item.column]?.[item.method];
      if (typeof fn !== "function") {
        results.push({ status: 503, body: { ok: false, error: `backend_not_connected:${item.column}` } });
        continue;
      }
      try {
        const result = await fn(...item.args, { session });
        results.push(result && typeof result === "object" && !Array.isArray(result) && resultIsJsonSafe(result)
          ? { status: 200, body: { ...(result as Record<string, unknown>), degraded: true, session: "none" } }
          : { status: 401, body: { ok: false, error: "unauthorized" } });
      } catch {
        results.push({ status: 401, body: { ok: false, error: "unauthorized" } });
      }
    }
    return json(200, { ok: true, batch: true, degraded: true, results });
  }
  const d = parsed as { column?: unknown; method?: unknown; args?: unknown };
  if (!d || typeof d !== "object" || Array.isArray(d)) return null;
  for (const key of Object.keys(d)) {
    if (key !== "column" && key !== "method" && key !== "args") return null;
  }
  if (d.args !== undefined &&
      (!Array.isArray(d.args) || d.args.length > COCKPIT_CALL_MAX_ARGS)) {
    return null;
  }
  if (!isDegradedVisualMethod(d.column, d.method)) return null;
  const column = d.column as string;
  const method = d.method as string;
  const args = Array.isArray(d.args) ? d.args : [];
  // Same args face as the authed call: no lone-surrogate text
  // reaches a backend on the degraded road either.
  if (argsHaveLoneSurrogate(args)) return null;
  const fn = backends[column]?.[method];
  if (typeof fn !== "function") return null;
  try {
    const session = degradedGuestSession(Math.floor(Date.now() / 1000));
    const result = await fn(...args, { session });
    if (!result || typeof result !== "object" || Array.isArray(result) ||
        !resultIsJsonSafe(result)) {
      return null;
    }
    return json(200, {
      ...(result as Record<string, unknown>),
      degraded: true,
      session: "none",
    });
  } catch {
    return null;
  }
}

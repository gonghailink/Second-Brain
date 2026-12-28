import type { Env } from "../env";
import { resolveIdentityFromToken } from "../lib/identity";
import {
  COCKPIT_COOKIE,
  LOGIN_MAX_BODY_BYTES,
  LOGIN_RATE_LIMIT,
  LOGIN_RATE_WINDOW_SECONDS,
  isCockpitLoginRequest,
  isSameOriginJsonRequest,
  isSameOriginRequest,
  parseTicketMintBody,
  parseLoginRateAttempts,
  parseLoginToken,
  SESSION_KV_PREFIX,
  SESSION_TTL_SECONDS,
  clearCookieHeader,
  cockpitLoginLimiter,
  cockpitLogoutLimiter,
  cockpitNavigationLimiter,
  cockpitSessionMissLimiter,
  isCockpitSessionId,
  decideGate,
  isAdminCockpitPath,
  isCockpitLoginPath,
  isCockpitLogoutPath,
  isCockpitPath,
  canonicalCockpitPath,
  isSafeCockpitAssetMethod,
  isNavigationRequest,
  parseCookie,
  parseSession,
  sessionCookieHeader,
} from "../lib/cockpit-gate-core";
import {
  checkDegradedVisualBrake,
  cockpitApiLimiter,
  handleCockpitApi,
  handleDegradedCockpitApi,
} from "../lib/cockpit-ui-api-core";
import { buildCockpitBackends } from "../lib/cockpit-ui-backends";
import { PANEL_NODE_GATES, decideLitNodes, mintPanelTicket, resolveGwEnginesBase, resolveTicketSession, ticketMintLimiter } from "../lib/panel-ticket-core";
import type { CockpitSession } from "../lib/cockpit-gate-core";
import {
  handleMembershipSessionRoute,
  handleMembershipWebhook,
  type MembershipRouteDeps,
} from "../lib/membership-routes-core";
import { handleInternalGroupsRoute, INTERNAL_GROUPS_MEMBERS_PATH, INTERNAL_GROUPS_MESSAGES_PATH } from "../lib/internal-groups-route-core";
import { listGwGroupMessages, sendGwGroupMessage } from "../lib/internal-groups-gw-core";
import { handleWeatherRoute, WEATHER_PATH } from "../lib/weather-route-core";
import { handleInternalOrgansRoute, INTERNAL_ORGANS_PREFIX } from "../lib/internal-organs-route-core";
import { listInternalOrganRows } from "../lib/internal-organs-gw-core";
import { createMetWeatherOrgan, createOpenMeteoWeatherOrgan, createFallbackWeatherOrgan } from "../lib/weather-organ-core";
import {
  handleTierConfigAdminRoute,
  TIER_CONFIG_ADMIN_PATH,
  type TierConfigAdminDeps,
} from "../lib/membership-tier-config-admin-core";
import {
  loadStoredTierConfig,
  saveStoredTierConfig,
} from "../lib/membership-tier-config-store";
import {
  defaultTierConfig,
  planPackageFourTierWithConfig,
} from "../lib/membership-tier-config-core";
import {
  handleFlexiblePricingAdminRoute,
  FLEXIBLE_PRICING_ADMIN_PATH,
  type FlexiblePricingAdminDeps,
} from "../lib/membership-flexible-pricing-admin-core";
import {
  loadStoredFlexiblePricing,
  saveStoredFlexiblePricing,
} from "../lib/membership-flexible-pricing-store";
import {
  handleTierSwitchAdminRoute,
  TIER_SWITCH_ADMIN_PATH,
  type TierSwitchAdminDeps,
} from "../lib/membership-tier-switch-admin-core";
import {
  loadStoredTierSwitchConfig,
  resolveTierSwitchConfig,
  saveStoredTierSwitchConfig,
} from "../lib/membership-tier-switch-store";
import { verifyStripeWebhookSignature } from "../lib/stripe-webhook-verify";
import { readBodyCappedUtf8 } from "../lib/membership-firewall";
import {
  MEMBERSHIP_ADVANCED_FEATURES,
  MEMBERSHIP_BASIC_FEATURES,
  membershipCanUseMany,
} from "../lib/cockpit-ui-backends-batch10";

// Membership narrow routes behind the firewall gate: catalogue is empty
// and price null until pricing is decided, channels come from the env
// hot-plug names only, and no webhook verifier is wired until a channel
// secret is injected by the chair — every path fails closed meanwhile.
function membershipDeps(cenv: CockpitEnv): MembershipRouteDeps {
  const backends = buildCockpitBackends(cenv);
  const canUse = backends["membership-switch"]?.can_use;
  return {
    canUse: async (feature, session) =>
      typeof canUse === "function"
        ? canUse(feature, { session })
        : { allowed: false, feature, reason: "backend_not_connected", price: null },
    // One entitlement query for the whole status feature set, not
    // one latest-entitlement query per advanced feature.
    canUseMany: (features, session) =>
      membershipCanUseMany(cenv, session, features),
    features: [...MEMBERSHIP_BASIC_FEATURES, ...MEMBERSHIP_ADVANCED_FEATURES],
    // Effective session from the users row, same re-read as ticket
    // minting: the 7-day session snapshot must not let a frozen
    // account read status / create intents, nor a demoted admin keep
    // the snapshot role can_use treats as admin-superset direct.
    resolveEffectiveSession: async (session) => {
      const row = await cenv.DB.prepare(
        `SELECT role, suspended, removed_at FROM users WHERE id = ? LIMIT 1`,
      )
        .bind(session.userId)
        .first<{ role: string; suspended: number; removed_at: number | null }>();
      return resolveTicketSession(session, row);
    },
    catalogue: [],
    loadCatalogue: async () => {
      const plan = planPackageFourTierWithConfig(
        (await loadStoredTierConfig(cenv.DB)) ?? defaultTierConfig(),
      );
      // Canvas-saved switches overlay catalogue features (unique
      // source); absent row = defaults, corrupt row throws and
      // the catalogue route fails closed 503, never stale lies.
      const switches = await resolveTierSwitchConfig(cenv.DB);
      return {
        ...plan,
        tiers: plan.tiers.map((t) => ({
          ...t,
          features: [...switches.tiers[t.tier as keyof typeof switches.tiers]],
        })),
        switch_config_version: switches.version,
      };
    },
    // Member contract core wired into the intent true chain:
    // catalogue from tier config (price_cents) + switch config
    // (features), sellable=0 / charging=false until helmsman
    // first charge + legal gate — intent refuses via contract.
    loadContract: async () => {
      const plan = planPackageFourTierWithConfig(
        (await loadStoredTierConfig(cenv.DB)) ?? defaultTierConfig(),
      );
      const switches = await resolveTierSwitchConfig(cenv.DB);
      return {
        catalog: plan.tiers.map((t) => ({
          tier: t.tier,
          priceCents: t.price_cents,
          currency: "USD",
          switches: [...switches.tiers[t.tier as keyof typeof switches.tiers]],
        })),
        sellable: 0 as const,
        charging: false,
        hardOff: ["call", "matrix_social", "matrix_group_chat"],
        neverSold: ["strategist_api"],
        graceDays: 7,
      };
    },
    enabledChannels: (cenv.PAYMENT_CHANNELS_ENABLED ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
    // Verifier wired only when the chair has injected the channel
    // secret; apply stays unwired until pricing/catalogue land, so the
    // webhook still fails closed 503 and can never fake-grant.
    ...(cenv.STRIPE_WEBHOOK_SECRET
      ? {
          verifyWebhook: (rawBody: Uint8Array, signature: string) =>
            verifyStripeWebhookSignature(rawBody, signature, cenv.STRIPE_WEBHOOK_SECRET),
        }
      : {}),
  };
}

// Tier numeric config admin backend (数值配置后台, 掌舵人 2026-12-23
// 16:29 所有档次的数值都不要写死 / 16:30 改数值不发版): one D1 row
// holds the whole config JSON + audit; absent row = defaults. Save is
// version-conditional so two admins cannot silently overwrite each
// other (the core's expected_version check runs first; this is the
// storage-layer race guard). Corrupt JSON refuses in the core, never
// overwritten. Setting values never opens payment: price=null.
function tierConfigAdminDeps(cenv: CockpitEnv): TierConfigAdminDeps {
  return {
    loadConfig: () => loadStoredTierConfig(cenv.DB),
    saveConfig: (config, expectedVersion) =>
      saveStoredTierConfig(cenv.DB, config, expectedVersion),
    resolveEffectiveSession: async (session) => {
      const row = await cenv.DB.prepare(
        `SELECT role, suspended, removed_at FROM users WHERE id = ? LIMIT 1`,
      )
        .bind(session.userId)
        .first<{ role: string; suspended: number; removed_at: number | null }>();
      return resolveTicketSession(session, row);
    },
  };
}

// Flexible pricing admin deps (灵活定价后台): stored config is the
// single D1 row; save is version-conditional, corrupt row refuses
// in the core and is never overwritten. Setting a price never
// opens payment: price=null, purchasable=false, sellable=0.
function flexiblePricingAdminDeps(cenv: CockpitEnv): FlexiblePricingAdminDeps {
  return {
    loadConfig: () => loadStoredFlexiblePricing(cenv.DB),
    saveConfig: (config, expectedVersion) =>
      saveStoredFlexiblePricing(cenv.DB, config, expectedVersion),
    resolveEffectiveSession: async (session) => {
      const row = await cenv.DB.prepare(
        `SELECT role, suspended, removed_at FROM users WHERE id = ? LIMIT 1`,
      )
        .bind(session.userId)
        .first<{ role: string; suspended: number; removed_at: number | null }>();
      return resolveTicketSession(session, row);
    },
  };
}

// Tier switch admin deps (可视化画布开关保存面): same one-row
// store road; saving switches never opens payment.
function tierSwitchAdminDeps(cenv: CockpitEnv): TierSwitchAdminDeps {
  return {
    loadConfig: () => loadStoredTierSwitchConfig(cenv.DB),
    saveConfig: (config, expectedVersion) =>
      saveStoredTierSwitchConfig(cenv.DB, config, expectedVersion),
    resolveEffectiveSession: async (session) => {
      const row = await cenv.DB.prepare(
        `SELECT role, suspended, removed_at FROM users WHERE id = ? LIMIT 1`,
      )
        .bind(session.userId)
        .first<{ role: string; suspended: number; removed_at: number | null }>();
      return resolveTicketSession(session, row);
    },
  };
}

// Cockpit auth gate (ruling 2026-12-22: 7d session, member full, admin superset).
// Requires wrangler assets: { binding: "ASSETS", run_worker_first: ["/cockpit/*"] }
// so every /cockpit/* request passes here before static assets are served.
// Login reuses the existing member token; no new keys are issued.
type CockpitEnv = Env & { ASSETS: { fetch: (req: Request) => Promise<Response> } };
// Weather organ singleton: Expires cache must survive across requests.
let weatherOrgan: ReturnType<typeof createFallbackWeatherOrgan> | null = null;
let weatherOrganUa = "";

const LOGIN_HTML = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>驾驶舱登录</title></head>
<body><main><h1>驾驶舱</h1><p>用现有成员令牌登录（与仪表盘同一把）。</p>
<form id="f"><input id="t" type="password" autocomplete="current-password" placeholder="成员令牌" required>
<button>登录</button></form><p id="e" role="alert"></p></main>
<script>
document.getElementById('f').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const r = await fetch('/cockpit/login', { method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token: document.getElementById('t').value }) });
  if (r.ok) location.href = '/cockpit/';
  else document.getElementById('e').textContent = '令牌无效';
});
</script></body></html>`;

function jsonError(status: number, code: string): Response {
  return new Response(JSON.stringify({ error: code }), {
    status,
    // no-store, not no-cache: ticket/membership refusals must never be
    // stored by any cache layer (same face as membership json()).
    headers: { "content-type": "application/json", "cache-control": "private, no-store" },
  });
}

async function handleLogin(request: Request, env: CockpitEnv): Promise<Response> {
  if (request.method === "GET") {
    return new Response(LOGIN_HTML, {
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-cache" },
    });
  }
  if (request.method !== "POST") return jsonError(405, "method_not_allowed");

  // Same-origin JSON only, before any KV/D1 work: a cross-site simple
  // request must not plant a session (login CSRF), and a non-cockpit
  // caller gets the same uniform refusal as a bad token.
  if (
    !isCockpitLoginRequest(
      request.headers.get("origin"),
      new URL(request.url).origin,
      request.headers.get("content-type"),
      request.headers.get("host"),
    )
  ) {
    return jsonError(401, "invalid_token");
  }

  // Firewall: in-memory pre-brake counted synchronously before any
  // KV work — the KV counter below costs a get + put per attempt,
  // spent-allowance attempts still paid the get per request, and its
  // get-then-put is non-atomic under a concurrent burst. Same
  // allowance, same uniform invalid_token; KV stays cross-isolate.
  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  if (!cockpitLoginLimiter.check(ip)) return jsonError(429, "invalid_token");
  // Rate limit per IP in KV; uniform invalid_token either way (no existence leak).
  const rateKey = `cockpit-login-rate:${ip}`;
  // Counter shape exactly as written below: a polluted value
  // ("abc" -> NaN under Number()) never reached the limit and
  // wrote "NaN" back with a fresh TTL every attempt, killing
  // this cross-isolate backstop. Malformed refuses without
  // writing, so the polluted value expires instead of refreshing.
  const attempts = parseLoginRateAttempts(await env.OAUTH_KV.get(rateKey));
  if (attempts === null || attempts >= LOGIN_RATE_LIMIT) {
    return jsonError(429, "invalid_token");
  }
  await env.OAUTH_KV.put(rateKey, String(attempts + 1), {
    expirationTtl: LOGIN_RATE_WINDOW_SECONDS,
  });

  // Body measured on the actual stream and capped, strict one-field
  // whitelist, token length bounded: an unbounded body / giant token
  // must not reach hashing or the D1 identity lookup.
  // Fatal UTF-8: the lossy decoder collapsed distinct invalid bytes
  // (0xff, 0xfe, truncated sequences) into the same U+FFFD token, so
  // a corrupted body could hash-match a replacement-char token the
  // caller never sent. Invalid encoding keeps the uniform refusal
  // and never reaches hashing or the D1 identity lookup.
  const body = await readBodyCappedUtf8(request, LOGIN_MAX_BODY_BYTES);
  const token = body.ok ? parseLoginToken(body.text) : null;
  const identity = token ? await resolveIdentityFromToken(token, env) : null;
  if (!identity) return jsonError(401, "invalid_token");

  const sessionId = [...crypto.getRandomValues(new Uint8Array(32))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  await env.OAUTH_KV.put(
    SESSION_KV_PREFIX + sessionId,
    JSON.stringify({ userId: identity.userId, role: identity.role, exp }),
    { expirationTtl: SESSION_TTL_SECONDS },
  );
  await env.OAUTH_KV.delete(rateKey);
  cockpitLoginLimiter.reset(ip);
  return new Response(JSON.stringify({ ok: true, role: identity.role }), {
    headers: {
      "content-type": "application/json",
      "cache-control": "private, no-store",
      "set-cookie": sessionCookieHeader(sessionId),
    },
  });
}

// Panel true-ticket endpoint: session (already gate-verified) + membership
// can_use lighting -> short-lived capability ticket for gw /engines.
// The secret never leaves the server; absent secret = 503 fail-closed.
async function handleGwTicket(
  request: Request,
  env: CockpitEnv,
  session: CockpitSession,
): Promise<Response> {
  // Same-origin JSON only, before secret/brake/D1: minting issues a
  // credential and burns users/workspace + can_use reads, so it gets
  // the login/call face — a cross-site simple request riding the
  // session cookie must not mint, and the body is exactly `{}` (caps
  // come from membership lighting server-side, never the request).
  if (
    !isSameOriginJsonRequest(
      request.headers.get("origin"),
      new URL(request.url).origin,
      request.headers.get("content-type"),
      request.headers.get("host"),
    )
  ) {
    return jsonError(403, "cross_origin");
  }
  const body = await readBodyCappedUtf8(request, 1024);
  if (!body.ok) {
    return body.error === "body_too_large"
      ? jsonError(413, "body_too_large")
      : jsonError(400, "bad_body");
  }
  if (!parseTicketMintBody(body.text)) return jsonError(400, "bad_body");
  if (!env.CAPABILITY_TICKET_SECRET) {
    return jsonError(503, "ticket_channel_closed");
  }
  // Per-user mint brake before the D1 re-read below: status/intent brake
  // per session user, the ticket face must too, or one session rotating
  // IPs re-mints unbounded and hammers the users/workspace read plus the
  // can_use fan-out. Key is the session-bound userId.
  if (!ticketMintLimiter.check(session.userId)) {
    return jsonError(429, "rate_limited");
  }
  // Re-read the users row at mint time: session role is a 7-day login
  // snapshot, so suspended/removed/demoted accounts must stop minting
  // (admin) tickets immediately, not at session expiry.
  const row = await env.DB.prepare(
    `SELECT u.role AS role, u.suspended AS suspended, u.removed_at AS removed_at,
            (SELECT p.id FROM memberships m
               JOIN workspaces p ON p.id = m.workspace_id AND p.kind = 'personal'
              WHERE m.user_id = u.id LIMIT 1) AS workspace_id
       FROM users u WHERE u.id = ? LIMIT 1`,
  )
    .bind(session.userId)
    .first<{ role: string; suspended: number; removed_at: number | null; workspace_id: string | null }>();
  const effective = resolveTicketSession(session, row);
  if (!effective) return jsonError(403, "account_frozen");
  if (!row?.workspace_id) return jsonError(403, "no_personal_workspace");
  const ws = { id: row.workspace_id };
  // One batch entitlement read for every advanced node's feature,
  // not one latest-entitlement query per advanced node per mint.
  const advancedFeatures = [
    ...new Set(
      PANEL_NODE_GATES.flatMap((n) =>
        n.gate === "advanced" && n.feature ? [n.feature] : [],
      ),
    ),
  ];
  const verdicts = await membershipCanUseMany(env, effective, advancedFeatures);
  const decision = await decideLitNodes(effective, async (feature) => ({
    allowed: verdicts[feature]?.allowed === true,
  }));
  const minted = await mintPanelTicket({
    session: effective,
    workspaceId: ws.id,
    caps: decision.caps,
    secret: env.CAPABILITY_TICKET_SECRET,
  });
  return new Response(
    JSON.stringify({
      ok: true,
      ticket: minted.ticket,
      exp: minted.exp,
      role: minted.role,
      lit: decision.lit,
      withheld: decision.withheld,
      gw_base: resolveGwEnginesBase(env.GW_ENGINES_BASE),
      header: "x-capability-ticket",
    }),
    {
      headers: {
        "content-type": "application/json",
        "cache-control": "private, no-store",
      },
    },
  );
}

// Effective session from the users row: the 7-day login snapshot must
// not let a frozen/removed account keep using internal faces, nor a
// demoted admin keep the snapshot role. Resolver fault fails closed.
async function effectiveSession(
  cenv: CockpitEnv,
  session: CockpitSession,
): Promise<CockpitSession | null | "fault"> {
  try {
    const row = await cenv.DB.prepare(
      `SELECT role, suspended, removed_at FROM users WHERE id = ? LIMIT 1`,
    )
      .bind(session.userId)
      .first<{ role: string; suspended: number; removed_at: number | null }>();
    return resolveTicketSession(session, row);
  } catch {
    return "fault";
  }
}

export async function handleCockpitRoutes(
  request: Request,
  url: URL,
  env: Env,
): Promise<Response | null> {
  if (!isCockpitPath(url.pathname)) return null;
  const cenv = env as CockpitEnv;
  // API faces dispatch on the canonical (decoded, dot-resolved)
  // spelling the gate judges, like login/logout: comparing the raw
  // pathname let an encoded /%63ockpit/api/weather pass the gate,
  // miss every API face, and fall through to the asset face.
  // Handlers get the canonical URL too — several re-judge the
  // pathname themselves and would return null on the raw spelling.
  const facePath = canonicalCockpitPath(url.pathname);
  const facePathLower = facePath.toLowerCase();
  const faceUrl = new URL(url);
  faceUrl.pathname = facePath;

  // Payment webhook: channels carry no cockpit session, so this one
  // narrow route runs before the session gate. The firewall gate in
  // src/index.ts has already refused unsigned/oversized traffic; the
  // core refuses again and fails closed while no verifier is wired.
  if (facePathLower === "/cockpit/api/membership/webhook") {
    if (request.method !== "POST") return jsonError(405, "method_not_allowed");
    return handleMembershipWebhook(request, membershipDeps(cenv));
  }
  if (isCockpitLoginPath(url.pathname)) return handleLogin(request, cenv);
  if (isCockpitLogoutPath(url.pathname)) {
    if (request.method !== "POST") return jsonError(405, "method_not_allowed");
    // Same-origin only: a cross-site simple request must not kill the
    // session (logout CSRF); SameSite=Lax is one layer, Origin the next.
    if (!isSameOriginRequest(request.headers.get("origin"), url.origin, request.headers.get("host"))) {
      return jsonError(403, "cross_origin");
    }
    const sid = parseCookie(request.headers.get("cookie"), COCKPIT_COOKIE);
    // Firewall: logout deletes a KV key per call and needs no auth,
    // so an arbitrary-sid loop burned KV deletes (free write quota
    // 1,000/day) unbounded. Brake per IP before the delete, and only
    // a well-formed sid (64 lowercase hex, as minted) reaches KV —
    // absent/malformed cookies keep the same ok answer, burn no
    // allowance, and leak no existence oracle.
    if (isCockpitSessionId(sid)) {
      const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
      if (!cockpitLogoutLimiter.check(ip)) return jsonError(429, "rate_limited");
      await cenv.OAUTH_KV.delete(SESSION_KV_PREFIX + sid);
    }
    return new Response(JSON.stringify({ ok: true }), {
      headers: {
        "content-type": "application/json",
        "cache-control": "private, no-store",
        "set-cookie": clearCookieHeader(),
      },
    });
  }

  const sid = parseCookie(request.headers.get("cookie"), COCKPIT_COOKIE);
  // Firewall: the gate session KV read is failure-braked per IP —
  // a well-formed fake sid loop otherwise burns one KV read per
  // request unauthenticated (login/logout/navigation all brake,
  // this read did not). Peek before the get, record only misses
  // (absent/expired session); a live session never counts, and
  // absent/malformed cookies never reach KV or the brake.
  let session: CockpitSession | null = null;
  if (isCockpitSessionId(sid)) {
    const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
    if (cockpitSessionMissLimiter.isBlocked(ip)) {
      return jsonError(429, "rate_limited");
    }
    session = parseSession(await cenv.OAUTH_KV.get(SESSION_KV_PREFIX + sid));
    if (!session || session.exp <= Math.floor(Date.now() / 1000)) {
      cockpitSessionMissLimiter.check(ip);
    }
  }
  const decision = decideGate(
    url.pathname,
    session,
    isNavigationRequest(request),
    Math.floor(Date.now() / 1000),
  );
  switch (decision.action) {
    case "redirect-login":
      return Response.redirect(new URL("/cockpit/login", url.origin).toString(), 302);
    case "unauthorized": {
      // 401 degraded rendering: pure visual plans (particle
      // brain, colorful backdrop) serve without a session,
      // per-IP braked; everything else keeps its 401.
      if ((facePath === "/cockpit/api/call" || facePath === "/cockpit/api/batch") && request.method === "POST") {
        const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
        if (!checkDegradedVisualBrake(ip)) {
          return jsonError(429, "rate_limited");
        }
        const degraded = await handleDegradedCockpitApi(
          request, faceUrl, buildCockpitBackends(cenv));
        if (degraded) return degraded;
      }
      return jsonError(401, "unauthorized");
    }
    case "forbidden":
      return jsonError(403, "forbidden");
    case "allow": {
      // Unified UI production API (skeleton-first: UI only calls column
      // interfaces). Backends are injected column by column (see
      // cockpit-ui-backends.ts: health + brain-article/audit/chart read
      // real D1, session-workspace scoped); the rest fail closed 503 in
      // the core. production_connected therefore reads 20/20.
      if (facePath === TIER_CONFIG_ADMIN_PATH) {
        // State-changing admin face: same-origin JSON only before any
        // D1 work (a cross-site simple request riding the session
        // cookie must not retune tier values), per-user brake like
        // the other data faces. Gate already refused non-admins; the
        // core re-checks the effective (users-row) role fail-closed.
        if (
          request.method === "POST" &&
          !isSameOriginJsonRequest(
            request.headers.get("origin"),
            url.origin,
            request.headers.get("content-type"),
            request.headers.get("host"),
          )
        ) {
          return jsonError(403, "cross_origin");
        }
        if (!cockpitApiLimiter.check(decision.session.userId, request.method)) {
          return jsonError(429, "rate_limited");
        }
        return handleTierConfigAdminRoute(
          request,
          decision.session,
          tierConfigAdminDeps(cenv),
        );
      }
      if (facePath === FLEXIBLE_PRICING_ADMIN_PATH) {
        // Same state-changing admin road as tier values: same-origin
        // JSON only before any D1 work, per-user brake, core
        // re-checks the effective role. Setting a price never
        // opens payment (price=null, sellable=0).
        if (
          request.method === "POST" &&
          !isSameOriginJsonRequest(
            request.headers.get("origin"),
            url.origin,
            request.headers.get("content-type"),
            request.headers.get("host"),
          )
        ) {
          return jsonError(403, "cross_origin");
        }
        if (!cockpitApiLimiter.check(decision.session.userId, request.method)) {
          return jsonError(429, "rate_limited");
        }
        return handleFlexiblePricingAdminRoute(
          request,
          decision.session,
          flexiblePricingAdminDeps(cenv),
        );
      }
      if (facePath === TIER_SWITCH_ADMIN_PATH) {
        // Same state-changing admin road as tier values/pricing:
        // same-origin JSON only, per-user brake, core re-checks
        // effective role. Saving switches never opens payment.
        if (
          request.method === "POST" &&
          !isSameOriginJsonRequest(
            request.headers.get("origin"),
            url.origin,
            request.headers.get("content-type"),
            request.headers.get("host"),
          )
        ) {
          return jsonError(403, "cross_origin");
        }
        if (!cockpitApiLimiter.check(decision.session.userId, request.method)) {
          return jsonError(429, "rate_limited");
        }
        return handleTierSwitchAdminRoute(
          request,
          decision.session,
          tierSwitchAdminDeps(cenv),
        );
      }
      if (facePath === "/cockpit/api/gw-ticket") {
        if (request.method !== "POST") return jsonError(405, "method_not_allowed");
        // Ticket minting burns a users-row re-read + signing; brake
        // per user like every other data face, before that work.
        if (!cockpitApiLimiter.check(decision.session.userId, request.method)) {
          return jsonError(429, "rate_limited");
        }
        return handleGwTicket(request, cenv, decision.session);
      }
      if (facePathLower === INTERNAL_GROUPS_MESSAGES_PATH || facePathLower === INTERNAL_GROUPS_MEMBERS_PATH) {
        if (!cockpitApiLimiter.check(decision.session.userId, request.method)) {
          return jsonError(429, "rate_limited");
        }
        // Internal write face (mesh_publish): effective session
        // re-read like ticket/API faces — a frozen account must not
        // keep reading/sending team messages on the login snapshot.
        const groupsEffective = await effectiveSession(cenv, decision.session);
        if (groupsEffective === "fault") return jsonError(503, "cockpit_backend_unavailable");
        if (!groupsEffective) return jsonError(403, "account_frozen");
        const groupsRes = await handleInternalGroupsRoute(request, faceUrl, groupsEffective, {
          // True source: gw bus mesh ledger (internal functions dock
          // to gw). Absent token / gw fault -> route 503 fail-closed.
          listMessages: () => listGwGroupMessages(cenv),
          // Write face: mesh_publish on the same gw bus ledger.
          // Absent token / gw fault -> route 503, never fake-sent.
          sendMessage: (_session, msg) => sendGwGroupMessage(cenv, msg),
        });
        if (groupsRes) return groupsRes;
        return jsonError(404, "not_found");
      }
      if (facePathLower === WEATHER_PATH) {
        if (!cockpitApiLimiter.check(decision.session.userId, request.method)) {
          return jsonError(429, "rate_limited");
        }
        // Weather organ via gw bus: MET Norway primary (free incl.
        // commercial, CC BY 4.0). Real User-Agent must be configured
        // (WEATHER_USER_AGENT: app+version+contact); absent -> organ
        // throws -> 503 honest placeholder, never fabricated temp.
        // Effective session re-read like every other data face: a
        // frozen account must not keep burning the upstream weather
        // source on the 7-day login snapshot.
        const weatherEffective = await effectiveSession(cenv, decision.session);
        if (weatherEffective === "fault") return jsonError(503, "cockpit_backend_unavailable");
        if (!weatherEffective) return jsonError(403, "account_frozen");
        const weatherUa = (cenv as { WEATHER_USER_AGENT?: string }).WEATHER_USER_AGENT ?? "";
        if (!weatherOrgan || weatherOrganUa !== weatherUa) {
          weatherOrgan = createFallbackWeatherOrgan(createMetWeatherOrgan({ userAgent: weatherUa }), createOpenMeteoWeatherOrgan());
          weatherOrganUa = weatherUa;
        }
        const weatherRes = await handleWeatherRoute(request, faceUrl, weatherEffective, {
          fetchWeather: weatherOrgan.fetchWeather,
        });
        if (weatherRes) return weatherRes;
        return jsonError(404, "not_found");
      }
      if (facePathLower.startsWith(INTERNAL_ORGANS_PREFIX)) {
        if (!cockpitApiLimiter.check(decision.session.userId, request.method)) {
          return jsonError(429, "rate_limited");
        }
        // Audit/backup/developer internal organs via gw bus
        // (internal direct). Audit reads the gw mesh ledger
        // true source; backup/developer not wired yet throw
        // in the gw core so the route answers 503 honest,
        // never fabricated rows.
        // Audit rows are sensitive: same effective-session re-read.
        const organsEffective = await effectiveSession(cenv, decision.session);
        if (organsEffective === "fault") return jsonError(503, "cockpit_backend_unavailable");
        if (!organsEffective) return jsonError(403, "account_frozen");
        const organsRes = await handleInternalOrgansRoute(request, faceUrl, organsEffective, {
          listRows: (organ) => listInternalOrganRows(cenv, organ),
        });
        if (organsRes) return organsRes;
        return jsonError(404, "not_found");
      }
      if (facePathLower.startsWith("/cockpit/api/membership/")) {
        if (!cockpitApiLimiter.check(decision.session.userId, request.method)) {
          return jsonError(429, "rate_limited");
        }
        const membershipRes = await handleMembershipSessionRoute(
          request,
          faceUrl,
          decision.session,
          membershipDeps(cenv),
        );
        if (membershipRes) return membershipRes;
        return jsonError(404, "not_found");
      }
      if (facePath.startsWith("/cockpit/api/")) {
        // Per-user brake before the users-row re-read below (same order
        // as status/intent/ticket): the re-read itself is a D1 read, so
        // a brake after it would still let one session rotating IPs
        // burn it unbounded, plus backend work on every call.
        if (!cockpitApiLimiter.check(decision.session.userId, request.method)) {
          return jsonError(429, "rate_limited");
        }
        // Effective session from the users row, same re-read as ticket
        // minting and membership status/intent: the generic call face
        // reaches state-changing whitelist methods (membership
        // set_entitlement is admin-only by session role), so a frozen
        // account or a demoted admin must not keep acting on the 7-day
        // login snapshot until expiry. Resolver fault fails closed.
        let effective: CockpitSession | null;
        try {
          const row = await cenv.DB.prepare(
            `SELECT role, suspended, removed_at FROM users WHERE id = ? LIMIT 1`,
          )
            .bind(decision.session.userId)
            .first<{ role: string; suspended: number; removed_at: number | null }>();
          effective = resolveTicketSession(decision.session, row);
        } catch {
          return jsonError(503, "cockpit_backend_unavailable");
        }
        if (!effective) return jsonError(403, "account_frozen");
        const backends = buildCockpitBackends(cenv);
        const apiRes = await handleCockpitApi(request, faceUrl, effective, backends);
        if (apiRes) return apiRes;
      }
      // Static asset face: read methods only (a write method falling
      // through the API faces is refused, not forwarded with a body),
      // and navigation re-reads the users row like every data face —
      // a frozen account or demoted admin must not keep opening the
      // cockpit (admin) pages on the 7-day snapshot. Subresource
      // assets carry no data and skip the D1 read (quota); the session
      // cookie / authorization never forward to the asset layer.
      if (!isSafeCockpitAssetMethod(request.method)) {
        return jsonError(405, "method_not_allowed");
      }
      if (isNavigationRequest(request)) {
        // Firewall: navigation brake before the users-row re-read
        // (same order as status/intent/ticket/API faces) — the
        // re-read is a D1 read, so a brake after it would still let
        // one session rotating IPs burn it plus the asset fetch
        // unbounded. Subresources skip both brake and re-read.
        if (!cockpitNavigationLimiter.check(decision.session.userId)) {
          return jsonError(429, "rate_limited");
        }
        let effective: CockpitSession | null;
        try {
          const row = await cenv.DB.prepare(
            `SELECT role, suspended, removed_at FROM users WHERE id = ? LIMIT 1`,
          )
            .bind(decision.session.userId)
            .first<{ role: string; suspended: number; removed_at: number | null }>();
          effective = resolveTicketSession(decision.session, row);
        } catch {
          return jsonError(503, "cockpit_backend_unavailable");
        }
        if (!effective) return jsonError(403, "account_frozen");
        if (isAdminCockpitPath(url.pathname) && effective.role !== "admin") {
          return jsonError(403, "forbidden");
        }
      }
      const assetHeaders = new Headers(request.headers);
      assetHeaders.delete("cookie");
      assetHeaders.delete("authorization");
      if (!cenv.ASSETS) return jsonError(503, "cockpit_assets_unavailable");
      const res = await cenv.ASSETS.fetch(
        new Request(request.url, { method: request.method, headers: assetHeaders }),
      );
      const out = new Response(res.body, res);
      out.headers.set("cache-control", "private, no-cache");
      return out;
    }
    default:
      return null;
  }
}

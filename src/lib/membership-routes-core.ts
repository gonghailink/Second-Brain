// Membership narrow-route handlers (mother-internal).
//
// Helmsman ruling 2026-12-22 19:04-19:08: packages live inside the mother,
// only a line reaches the cockpit; the membership system is never exposed.
// The firewall gate (membership-firewall.ts) admits exactly three routes;
// this core is what sits behind them:
//   GET  /cockpit/api/membership/status   own status only, session-scoped
//   POST /cockpit/api/membership/intent   checkout intent, grants NOTHING
//   POST /cockpit/api/membership/webhook  signed channel callback, the
//                                         only path that may grant
// Fail-closed throughout: no priced catalogue entry or no enabled channel
// means intent refuses (503), an unconfigured webhook refuses (503), and
// price stays null until pricing is decided. Entitlement issuance itself
// lives in the payment layer injected here; this core never grants.
import type { CockpitSession } from "./cockpit-gate-core";
import {
  isMembershipPath,
  MEMBERSHIP_PREFIX,
  MEMBERSHIP_ROUTES,
  readBodyCapped,
  validateIntentBody,
} from "./membership-firewall";

function maxBodyBytes(kind: string): number {
  return MEMBERSHIP_ROUTES.find((r) => r.kind === kind)?.maxBodyBytes ?? 0;
}

export interface MembershipCatalogueEntry {
  packageId: string;
  features: readonly string[];
  /** null until pricing is decided; a null price can never check out. */
  price: number | null;
}

export interface MembershipRouteDeps {
  /** membership-switch can_use, session-scoped by the backend itself. */
  canUse: (feature: string, session: CockpitSession) => Promise<unknown>;
  features: readonly string[];
  catalogue: readonly MembershipCatalogueEntry[];
  /** Enabled payment channel names only (env hot-plug); never secrets. */
  enabledChannels: readonly string[];
  /** Payment layer: verify signature over the raw body. Absent = closed. */
  verifyWebhook?: (rawBody: string, signature: string) => Promise<boolean>;
  /** Payment layer: apply a verified event (idempotent there). */
  applyWebhook?: (rawBody: string) => Promise<{ applied: boolean }>;
  newIntentId?: () => string;
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      "cache-control": "private, no-store",
    },
  });
}

export function isMembershipRoute(pathname: string): boolean {
  return isMembershipPath(pathname);
}

/** Webhook: no cockpit session exists for a payment channel, so this runs
 *  before the session gate. Unsigned traffic never enters; a signed call
 *  against an unconfigured channel fails closed, never fake-applies. */
export async function handleMembershipWebhook(
  request: Request,
  deps: MembershipRouteDeps,
): Promise<Response> {
  const signature =
    request.headers.get("stripe-signature") ?? request.headers.get("x-signature");
  if (!signature) return json(401, { ok: false, error: "unsigned_webhook" });
  if (!deps.verifyWebhook || !deps.applyWebhook) {
    return json(503, { ok: false, error: "payment_channel_closed" });
  }
  // Measure the actual stream: a missing/lying content-length must not
  // let an unbounded body into signature verification.
  const rawBody = await readBodyCapped(request, maxBodyBytes("webhook"));
  if (rawBody === null) return json(413, { ok: false, error: "body_too_large" });
  let verified = false;
  try {
    verified = await deps.verifyWebhook(rawBody, signature);
  } catch {
    verified = false;
  }
  if (!verified) return json(401, { ok: false, error: "bad_signature" });
  const result = await deps.applyWebhook(rawBody);
  return json(200, { ok: true, applied: result.applied });
}

/** Status + intent: session already gate-approved by cockpit-auth. */
export async function handleMembershipSessionRoute(
  request: Request,
  url: URL,
  session: CockpitSession,
  deps: MembershipRouteDeps,
): Promise<Response | null> {
  const path = url.pathname.toLowerCase();

  if (path === `${MEMBERSHIP_PREFIX}/status` && request.method === "GET") {
    const features: Record<string, unknown> = {};
    for (const feature of deps.features) {
      features[feature] = await deps.canUse(feature, session);
    }
    return json(200, {
      ok: true,
      user_id: session.userId,
      role: session.role,
      features,
      channels: deps.enabledChannels,
      price: null,
    });
  }

  if (path === `${MEMBERSHIP_PREFIX}/intent` && request.method === "POST") {
    const raw = await readBodyCapped(request, maxBodyBytes("intent"));
    if (raw === null) return json(413, { ok: false, error: "body_too_large" });
    let body: { package_id?: unknown };
    try {
      body = JSON.parse(raw) as typeof body;
    } catch {
      return json(400, { ok: false, error: "bad_json" });
    }
    // Second layer behind the gate: strict whitelist, unknown fields
    // refused rather than ignored, so a future payment-layer field can
    // never be smuggled in through the cockpit line.
    const invalid = validateIntentBody(body);
    if (invalid) return json(400, { ok: false, error: invalid });
    const packageId = body.package_id as string;
    const entry = deps.catalogue.find((e) => e.packageId === packageId);
    if (!entry) return json(404, { ok: false, error: "unknown_package" });
    // Pricing undecided or no channel hot-plugged in: refuse, grant nothing.
    if (entry.price === null) {
      return json(503, { ok: false, error: "pricing_not_set", price: null });
    }
    if (deps.enabledChannels.length === 0) {
      return json(503, { ok: false, error: "payment_channel_closed" });
    }
    return json(201, {
      ok: true,
      intent_id: (deps.newIntentId ?? (() => crypto.randomUUID()))(),
      package_id: entry.packageId,
      features: entry.features,
      channel: deps.enabledChannels[0],
      granted: false,
    });
  }

  return null;
}

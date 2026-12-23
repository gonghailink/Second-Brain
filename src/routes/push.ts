/**
 * Web Push subscription management and admin trigger routes.
 *
 * Encryption and VAPID live in src/push/crypto.ts and src/push/vapid.ts; the
 * sender lives in src/push/send.ts and is wired into the hourly
 * integration-sync cron (src/index.ts). This file is the HTTP surface: a
 * device registers/unregisters here, and an admin can fire the sender
 * on demand for live testing.
 */
import type { Env } from "../env";
import { json } from "../lib/http";
import { requireAdmin, requireIdentity } from "../lib/identity";
import { readableWorkspaces, scopeWhere } from "../lib/scope";
import { getOrCreateVapidKeys, recordPushOrigin } from "../push/vapid";
import { toBase64Url } from "../push/base64url";
import { newPushBudget, pushDueItems, sendTestNotification } from "../push/send";
import { checkEntryWriteBrake, checkPushTriggerBrake, checkVapidKeyBrake, expensiveReadDenyResponse } from "../lib/expensive-read-firewall";
import { isPublicHttpsUrl } from "../lib/public-https-url";

/** POST /push/run's results array cap — a diagnostic sample, not a full audit log. */
const MAX_REPORTED_PUSH_RUN_RESULTS = 10;

interface SubscriptionBody {
  subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
  content_free?: boolean;
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}

/** Real push endpoints are short https URLs; keys are fixed-size base64url. */
const PUSH_ENDPOINT_MAX_CHARS = 2048;
const PUSH_P256DH_MAX_CHARS = 128;
const PUSH_AUTH_MAX_CHARS = 64;
const BASE64URL = /^[A-Za-z0-9_-]+={0,2}$/;

// Firewall (registry: push subscribe face): the sender fetches the
// stored endpoint verbatim (hourly cron and the admin triggers), so
// an unvalidated endpoint let any member plant an http:// or
// credentialed URL for the Worker to POST to, and the whole caller
// object was stored as-is — extra fields up to the 2MiB body cap
// landed in the subscription row. Only a bounded public https
// endpoint (no credentials, no loopback/private literal — a planted
// one aims the sender's POST at internal addresses, the SSRF shape
// the calendar feed check refuses) with bounded base64url keys is a
// subscription; only those three fields are stored.
function validSubscription(body: SubscriptionBody): body is Required<SubscriptionBody> & { subscription: { endpoint: string; keys: { p256dh: string; auth: string } } } {
  // Firewall (registry: push/integration input validation): a
  // null/array/string body crashed here on field access (500).
  if (!body || typeof body !== "object" || Array.isArray(body)) return false;
  const sub = body.subscription;
  if (!sub || typeof sub.endpoint !== "string" || sub.endpoint.length > PUSH_ENDPOINT_MAX_CHARS) return false;
  let endpoint: URL;
  try {
    endpoint = new URL(sub.endpoint);
  } catch {
    return false;
  }
  if (!isPublicHttpsUrl(endpoint)) return false;
  return !!sub.keys
    && typeof sub.keys.p256dh === "string" && sub.keys.p256dh.length <= PUSH_P256DH_MAX_CHARS && BASE64URL.test(sub.keys.p256dh)
    && typeof sub.keys.auth === "string" && sub.keys.auth.length <= PUSH_AUTH_MAX_CHARS && BASE64URL.test(sub.keys.auth);
}

export async function handlePushRoutes(
  request: Request,
  url: URL,
  env: Env,
  _ctx: ExecutionContext,
): Promise<Response | null> {
  // GET /push/vapid-public-key — what applicationServerKey the client passes to pushManager.subscribe.
  if (url.pathname === "/push/vapid-public-key" && request.method === "GET") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;

    // Firewall (registry: vapid-key brake): every call reads the
    // stored key pair from KV (first use generates and writes it)
    // and had no brake — one token looping burns KV reads at
    // reconnect rate. Own 60/min bucket, after identity
    // resolution, before the KV read; unauthenticated burns
    // nothing.
    if (!checkVapidKeyBrake(auth.userId)) return expensiveReadDenyResponse();

    const keys = await getOrCreateVapidKeys(env);
    return json({ ok: true, publicKey: toBase64Url(keys.publicKeyRaw) });
  }

  // POST /push/subscribe — one row per device, scoped to the caller's personal
  // workspace (a browser's notification permission belongs to the person using
  // it, not to whatever workspace their captures default to). Re-subscribing
  // the same endpoint replaces the stored keys and clears any failure streak.
  if (url.pathname === "/push/subscribe" && request.method === "POST") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;

    let body: SubscriptionBody;
    try { body = await request.json(); } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
    if (!validSubscription(body)) {
      return json({ ok: false, error: "subscription.endpoint and subscription.keys.{p256dh,auth} are required" }, 400);
    }

    // Firewall (registry: registry-write brake): subscribe writes
    // the push-origin KV on every call plus a subscription upsert
    // and had no brake — one token looping fresh endpoints burns
    // KV writes (1,000/day) and D1 writes at reconnect rate.
    // Shared entry-write bucket, after parameter validation,
    // before any KV/D1 write.
    if (!checkEntryWriteBrake(auth.userId)) return expensiveReadDenyResponse();

    const endpointHash = await sha256Hex(body.subscription.endpoint);
    const workspaceId = auth.personalWorkspaceId;

    // The one place a real Request proves this deployment's own origin — a
    // cron-driven send has none to ask. See src/push/vapid.ts.
    await recordPushOrigin(env, new URL(request.url).origin);

    await env.DB.prepare(
      `INSERT INTO push_subscriptions (id, workspace_id, endpoint_hash, subscription_json, content_free, created_at, fail_count)
       VALUES (?, ?, ?, ?, ?, ?, 0)
       ON CONFLICT(endpoint_hash) DO UPDATE SET
         workspace_id = excluded.workspace_id,
         subscription_json = excluded.subscription_json,
         content_free = excluded.content_free,
         fail_count = 0`,
    ).bind(
      crypto.randomUUID(), workspaceId, endpointHash,
      JSON.stringify({
        endpoint: body.subscription.endpoint,
        keys: { p256dh: body.subscription.keys.p256dh, auth: body.subscription.keys.auth },
      }), body.content_free ? 1 : 0, Date.now(),
    ).run();

    return json({ ok: true });
  }

  // POST /push/unsubscribe — scoped to every workspace the caller can read, so
  // unsubscribing works regardless of which workspace the subscription landed
  // in (subscribe always uses personalWorkspaceId today, but a subscription
  // from before a share-target change must still be removable).
  if (url.pathname === "/push/unsubscribe" && request.method === "POST") {
    const auth = await requireIdentity(request, env);
    if (auth instanceof Response) return auth;

    let body: { endpoint?: string };
    try { body = await request.json(); } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
    // Firewall (registry: push/integration input validation): a
    // numeric endpoint crashed `.trim()` (500), a null/array body
    // crashed on field access — 400 before the brake, garbage
    // burns nothing.
    if (!body || typeof body !== "object" || Array.isArray(body) || typeof body.endpoint !== "string" || !body.endpoint.trim() || body.endpoint.length > PUSH_ENDPOINT_MAX_CHARS) return json({ ok: false, error: "endpoint is required" }, 400);

    // Firewall (registry: registry-write brake): same bucket and
    // order as subscribe — after parameter validation, before
    // the delete.
    if (!checkEntryWriteBrake(auth.userId)) return expensiveReadDenyResponse();

    const endpointHash = await sha256Hex(body.endpoint.trim());
    const scope = scopeWhere(auth);
    await env.DB.prepare(
      `DELETE FROM push_subscriptions WHERE endpoint_hash = ? AND ${scope.clause}`,
    ).bind(endpointHash, ...scope.bindings).run();

    return json({ ok: true });
  }

  // POST /push/run (admin) — fires the same sender the hourly cron does,
  // against every workspace the caller can read. The live-test hook: a
  // browser test subscribes, calls this, and expects a notification.
  if (url.pathname === "/push/run" && request.method === "POST") {
    const auth = await requireAdmin(request, env);
    if (auth instanceof Response) return auth;

    // Firewall (registry: expensive-read brake): this admin trigger
    // had no brake — /push/test sends a real notification per
    // subscription (up to the 40-fetch budget) with no lease/dedup,
    // /push/run writes/releases a KV lease per call. One admin token
    // or runaway live-test script looping either spams notifications
    // and burns KV writes at reconnect rate. Per-identity 10/min,
    // shared across both faces so rotating cannot multiply it,
    // checked after admin auth and ahead of any send or lease write.
    // The hourly cron sender does not pass through here.
    if (!checkPushTriggerBrake(auth.userId)) return expensiveReadDenyResponse();

    const workspaces = [...new Set(readableWorkspaces(auth))];
    // One external-fetch budget for the whole request, not one per workspace.
    const budget = newPushBudget();
    const perWorkspace = await Promise.all(workspaces.map(w => pushDueItems(env, w, undefined, budget)));
    const sent = perWorkspace.reduce((n, r) => n + r.sent, 0);
    const candidates = perWorkspace.reduce((n, r) => n + r.candidates, 0);
    const subscriptions = perWorkspace.reduce((n, r) => n + r.subscriptions, 0);
    // Capped again here: each workspace's own results are already capped, but
    // several small workspaces together could still exceed the cap.
    const results = perWorkspace.flatMap(r => r.results).slice(0, MAX_REPORTED_PUSH_RUN_RESULTS);
    // "busy": another run held the lease; "kv_write_failed": nothing was sent, so nothing repeats.
    const skipped = perWorkspace.find(r => r.skipped)?.skipped;

    return json({ ok: true, sent, candidates, subscriptions, results, ...(skipped ? { skipped } : {}) });
  }

  // POST /push/test (admin) — a fixed notification to the caller's own
  // subscriptions, bypassing the due query entirely: proves the
  // subscribe -> encrypt -> deliver path works even with no due items.
  // results[] mirrors POST /push/run's, sharing sendTestNotification's own
  // aggregation rather than reporting only counts — a sent:0 with no way to
  // see WHY (wrong VAPID subject, a stale endpoint, a network error) is
  // exactly what hid the Apple/Safari VAPID-subject rejection this exists
  // to make visible.
  if (url.pathname === "/push/test" && request.method === "POST") {
    const auth = await requireAdmin(request, env);
    if (auth instanceof Response) return auth;

    // Firewall (registry: expensive-read brake): this admin trigger
    // had no brake — /push/test sends a real notification per
    // subscription (up to the 40-fetch budget) with no lease/dedup,
    // /push/run writes/releases a KV lease per call. One admin token
    // or runaway live-test script looping either spams notifications
    // and burns KV writes at reconnect rate. Per-identity 10/min,
    // shared across both faces so rotating cannot multiply it,
    // checked after admin auth and ahead of any send or lease write.
    // The hourly cron sender does not pass through here.
    if (!checkPushTriggerBrake(auth.userId)) return expensiveReadDenyResponse();

    const workspaces = [...new Set(readableWorkspaces(auth))];
    const budget = newPushBudget();
    const perWorkspace = await Promise.all(workspaces.map(w => sendTestNotification(env, w, budget)));
    const sent = perWorkspace.reduce((n, r) => n + r.sent, 0);
    const subscriptions = perWorkspace.reduce((n, r) => n + r.subscriptions, 0);
    const results = perWorkspace.flatMap(r => r.results).slice(0, MAX_REPORTED_PUSH_RUN_RESULTS);

    return json({ ok: true, sent, subscriptions, results });
  }

  return null;
}

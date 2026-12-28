// Data center cockpit face (用户数据中心面 2026-12-23):
// data-pack grants landed in the entitlement truth and the
// account ledger derived quota remaining, but no face showed
// a member what they bought — which packs, still active or
// expired/revoked, expiry, and how much data-source quota is
// left. This face aggregates the same two single sources
// (latest membership_entitlement_set row per data_pack:<key>,
// judged by dataPackGrantVerdict; tier/quota from the account
// record face) — frontend never recomputes. The membership
// switch decides buying: free tier has no data interface
// (free_tier_no_data_packs), paid tiers may buy selectively,
// admin is superset. Session-scoped; admin may audit a
// target. price=null, purchasable=false until payment opening.
import { dataPackGrantVerdict, packKeyOfSku } from "./membership-data-pack-grant-core";
import { planAccountRecordFace } from "./membership-account-record-face-core";
import { hasLoneSurrogate } from "../text/chunk";

type DataCenterDb = {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      all<T>(): Promise<{ results?: T[] }>;
    };
  };
};

const DAY = 86400000;
const STATE_ZH = { active: "生效中", expired: "已到期", revoked: "已回收" } as const;
// Stored-row rebuild bounds (producer shape): grant payloads
// are small JSON, account ids are bounded identities, and
// expires_at is an integer epoch-ms inside the Date range —
// a polluted row outside that shape must not crash the face
// (null payload TypeError, huge expiry RangeError in the
// summary) or fake a permanent grant (string expiry read as
// no expiry). The only data-pack grant producer (paid
// fulfilment plan) always writes a numeric expires_at, so
// a null/absent/far-future expiry grant is polluted:
// verdict "invalid", skipped here, never permanent.
const MAX_PAYLOAD_CHARS = 16 * 1024;
// Depth bound beside the char cap: a polluted payload can
// nest thousands of brackets inside 16Ki chars and hit
// JSON.parse as a depth bomb on every face read, while the
// grant producer writes one flat record (depth 1). Scan
// brackets before parsing (strings/escapes not counted);
// over-depth rows are skipped like other polluted rows,
// never read as a grant.
const MAX_PAYLOAD_DEPTH = 8;
const MAX_GRANT_ROWS = 200;
const DATE_MAX_MS = 8640000000000000;

function payloadTooDeep(raw: string): boolean {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{" || ch === "[") {
      depth++;
      if (depth > MAX_PAYLOAD_DEPTH) return true;
    } else if (ch === "}" || ch === "]") {
      if (depth > 0) depth--;
    }
  }
  return false;
}

function storedAccountId(value: unknown): string | null {
  return typeof value === "string" && value.length > 0
    && value.length <= 128 && value.trim() === value
    && !hasLoneSurrogate(value)
    ? value
    : null;
}

// Own-enumerable snapshot, read once: an inherited
// role:"admin" / userId must not impersonate an admin
// session nobody authenticated (admin audits any target
// and buys as superset), accessor properties are never
// invoked (a flipping getter could pass the gate and
// vanish at dispatch).
function ownData(obj: unknown, key: string): unknown {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    return undefined;
  }
  const d = Object.getOwnPropertyDescriptor(obj, key);
  return d && d.enumerable && "value" in d ? d.value : undefined;
}
// The SQL face caps grant rows at 200, but the returned
// results list itself must not be trusted: bare iteration
// invokes element accessors and an over-cap list could hide
// a newer revoke behind truncation. Snapshot own-enumerable
// data descriptors only; any polluted/over-cap list reads
// as no packs (fail-closed), never a partial face.
function snapshotGrantRows(result: unknown): unknown[] {
  const rows = ownData(result, "results");
  if (!Array.isArray(rows) || rows.length > MAX_GRANT_ROWS) return [];
  const keys = Reflect.ownKeys(rows);
  if (keys.length !== rows.length + 1) return [];
  const out: unknown[] = [];
  for (let i = 0; i < rows.length; i++) {
    const d = Object.getOwnPropertyDescriptor(rows, String(i));
    if (!d || !d.enumerable || !("value" in d)) return [];
    out.push(d.value);
  }
  return out;
}
function cleanCode(v: unknown, max: number): string | null {
  return typeof v === "string" && v.length >= 1 && v.length <= max
    && !hasLoneSurrogate(v) && !/[\u0000-\u001f\u007f]/.test(v)
    ? v : null;
}
function snapshotSession(
  session: { userId: string; role: string } | null | undefined,
) {
  return {
    userId: storedAccountId(ownData(session, "userId")),
    role: cleanCode(ownData(session, "role"), 32),
  };
}

export async function planDataCenterFace(
  db: DataCenterDb,
  session: { userId: string; role: string },
  targetUserId?: string,
  nowMs: number = Date.now(),
) {
  const snap = snapshotSession(session);
  const accountId = storedAccountId(targetUserId || snap.userId);
  if (accountId === null) {
    return { ok: false as const, reason: "account_id_invalid", price: null, sellable: 0, purchasable: false };
  }
  if (!Number.isFinite(nowMs) || nowMs <= 0 || nowMs > DATE_MAX_MS) {
    nowMs = Date.now();
  }
  if (snap.role !== "admin" && accountId !== snap.userId) {
    return { ok: false as const, reason: "cannot_read_other_user", price: null, sellable: 0, purchasable: false };
  }
  // Latest row per data_pack feature, newest first (rowid
  // breaks created_at ties, CASE guards non-JSON payloads —
  // same rule as can_use's latestEntitlement).
  const rows = snapshotGrantRows(
    await db
      .prepare(
        `SELECT payload, created_at FROM (
           SELECT *, ROW_NUMBER() OVER (
             PARTITION BY CASE WHEN json_valid(payload)
                               THEN json_extract(payload, '$.feature') END
             ORDER BY created_at DESC, rowid DESC
           ) AS rn
             FROM admin_events
            WHERE target_user_id = ? AND event = 'membership_entitlement_set'
              AND created_at > 0 AND created_at <= ?
              AND length(payload) BETWEEN 1 AND 16384
              AND CASE WHEN json_valid(payload)
                       THEN json_extract(payload, '$.feature') END LIKE 'data_pack:%'
         ) WHERE rn = 1
         ORDER BY created_at DESC LIMIT 200`,
      )
      .bind(accountId, nowMs + 60000)
      .all<{ payload: string; created_at: number }>(),
  );
  const seen = new Set<string>();
  const packs = [];
  for (const row of rows) {
    const rawPayload = ownData(row, "payload");
    if (typeof rawPayload !== "string"
      || rawPayload.length > MAX_PAYLOAD_CHARS
      || payloadTooDeep(rawPayload)) continue;
    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(rawPayload);
    } catch {
      continue;
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      continue;
    }
    const rawExpiry = payload.expires_at;
    if (rawExpiry !== null && rawExpiry !== undefined
      && (!Number.isSafeInteger(rawExpiry)
        || (rawExpiry as number) <= 0
        || (rawExpiry as number) > DATE_MAX_MS)) {
      continue;
    }
    const feature = typeof payload.feature === "string" ? payload.feature : "";
    const pack = feature.startsWith("data_pack:")
      ? packKeyOfSku("pack:" + feature.slice("data_pack:".length))
      : null;
    if (!pack || seen.has(pack)) continue;
    seen.add(pack);
    const v = dataPackGrantVerdict(payload, nowMs);
    if (v.state === "none" || v.state === "invalid") continue;
    packs.push({
      pack,
      state: v.state,
      state_zh: STATE_ZH[v.state],
      expires_at: v.expires_at,
      days_remaining:
        v.state === "active" && v.expires_at !== null
          ? Math.floor((v.expires_at - nowMs) / DAY)
          : null,
    });
  }
  packs.sort((a, b) =>
    a.state === b.state ? a.pack.localeCompare(b.pack)
      : a.state === "active" ? -1 : b.state === "active" ? 1
      : a.pack.localeCompare(b.pack));
  const active = packs.filter((p) => p.state === "active");
  const expired = packs.filter((p) => p.state === "expired");
  const nearest = active
    .map((p) => p.expires_at)
    .filter((x): x is number => x !== null)
    .sort((a, b) => a - b)[0] ?? null;

  const record: any = await planAccountRecordFace(
    db as never,
    { userId: snap.userId ?? "", role: snap.role ?? "" },
    targetUserId, new Date(nowMs).toISOString());
  const summary = record.ok ? record.summary : null;
  const tier = summary
    ? (summary.tier_effective_now ?? summary.tier)
    : null;
  const isAdmin = snap.role === "admin";
  const canBuy = isAdmin ? true : tier === null ? null : tier !== "free";
  return {
    ok: true as const,
    account_id: accountId,
    scope: isAdmin && accountId !== snap.userId ? "admin_panel" : "session_user",
    current_tier: tier,
    current_tier_zh: record.ok ? record.current_tier_zh : "档位未知",
    can_buy_packs: canBuy,
    can_buy_reason: isAdmin
      ? "admin_superset_no_membership_gate"
      : canBuy === null ? "tier_unknown"
      : canBuy ? "paid_tier_selective_packs" : "free_tier_no_data_packs",
    packs,
    active_pack_count: active.length,
    expired_pack_count: expired.length,
    revoked_pack_count: packs.length - active.length - expired.length,
    nearest_expiry_at: nearest,
    effective_data_source_quota: summary?.effective_data_source_quota ?? null,
    data_source_quota_remaining: summary?.data_source_quota_remaining ?? null,
    data_source_usage_zh: summary?.data_source_usage_zh ?? "配额未知（账号记录不可读）",
    summary_zh:
      `数据包生效中${active.length}个` +
      (expired.length ? ` · 已到期${expired.length}个` : "") +
      (nearest !== null
        ? ` · 最近到期 ${new Date(nearest).toISOString().slice(0, 10)}`
        : ""),
    price: null,
    sellable: 0,
    purchasable: false,
  };
}

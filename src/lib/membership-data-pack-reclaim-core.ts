// Data-pack expiry reclaim (数据包到期回收执法 2026-12-23):
// can_use already denied an expired grant, but nothing ever
// reclaimed it — no revoke row on the entitlement ledger, no
// account-ledger record, no notice to the owner; the pack just
// silently stopped working. This plans the reclaim from the
// same entitlement truth (latest row per data_pack:<key>
// feature, insertion order): only a latest grant whose expiry
// has passed reclaims. Active, already-revoked, malformed or
// non-pack rows never do. Deterministic notification id per
// (pack, expiry) makes the write idempotent and gives the
// notification ack ledger real read state; a renewal moves
// expiry, so a later reclaim is a fresh id. price=null,
// sellable=0: reclaim + notify only, no charge, no auto-renew.
import { hasLoneSurrogate } from "../text/chunk";
import {
  dataPackFeature,
  dataPackGrantVerdict,
  OWN_READ_THROW,
  packKeyOfSku,
  readOwnField,
  validDataPackEpochMs,
} from "./membership-data-pack-grant-core";

export type DataPackReclaimPlan = {
  pack: string;
  feature: string;
  expires_at: number;
  order_id: string | null;
  notification_id: string;
  summary_zh: string;
  ledger_detail_zh: string;
};

export function planDataPackReclaims(
  rows: Array<Record<string, unknown>>,
  nowMs: number,
): DataPackReclaimPlan[] {
  if (!Array.isArray(rows) || !validDataPackEpochMs(nowMs))
    return [];
  // Own-face: rows are read own-enumerable, each field once.
  // An inherited feature/action/expires_at row used to
  // impersonate the latest expired grant and reclaim a pack
  // nobody bought; a throwing getter crashed the sweep, and
  // a flipping feature could file the row under one pack and
  // reclaim another. Inherited fields read absent; a row
  // whose verdict fields throw blocks its pack (never lets
  // an older expired row reclaim past an unreadable newer
  // one). Scan is capped — the caller reads one user's
  // entitlement rows, producer-bounded.
  const latest = new Map<string, Record<string, unknown> | null>();
  for (const row of rows.slice(0, 10_000)) {
    if (!row || typeof row !== "object" || Array.isArray(row)) continue;
    const feature = readOwnField(row, "feature");
    if (typeof feature !== "string" || !feature.startsWith("data_pack:"))
      continue;
    const pack = feature.slice("data_pack:".length);
    if (!packKeyOfSku("pack:" + pack)) continue;
    const action = readOwnField(row, "action");
    const expiresAt = readOwnField(row, "expires_at");
    const orderId = readOwnField(row, "order_id");
    if (action === OWN_READ_THROW || expiresAt === OWN_READ_THROW ||
        orderId === OWN_READ_THROW) {
      latest.set(pack, null);
      continue;
    }
    latest.set(pack, {
      feature, action, expires_at: expiresAt, order_id: orderId,
    });
  }
  const plans: DataPackReclaimPlan[] = [];
  for (const [pack, row] of latest) {
    if (!row) continue;
    const v = dataPackGrantVerdict(row, nowMs);
    if (v.state !== "expired" || v.expires_at === null) continue;
    const expiresIso = new Date(v.expires_at).toISOString();
    plans.push({
      pack,
      feature: dataPackFeature(pack),
      expires_at: v.expires_at,
      // Producer order ids are short clean strings; a polluted
      // unbounded / lone-surrogate id is dropped, never echoed
      // into the revoke payload and account ledger.
      order_id: typeof row.order_id === "string" && row.order_id
          && row.order_id.length <= 128
          && !hasLoneSurrogate(row.order_id)
        ? row.order_id : null,
      notification_id: `data-pack-reclaimed:${pack}:${v.expires_at}`,
      summary_zh: `数据包「${pack}」已到期回收（到期 ${expiresIso.slice(0, 10)}），续购可恢复`,
      ledger_detail_zh: `数据包到期回收·${pack}·到期${expiresIso}`,
    });
  }
  return plans.sort((a, b) => a.expires_at - b.expires_at);
}

/** Notification item for a reclaim revoke row already on the
 * entitlement ledger (source data_pack_expired_reclaim), so the
 * notice survives the sweep that wrote it. Null for any other
 * row — never an invented notice. */
export function dataPackReclaimNotice(
  payload: Record<string, unknown>,
  createdAt: number,
) {
  // Producer shape only: the sweep writes notification_id
  // deterministically from (pack, reclaimed expiry) at a
  // created_at at/after that expiry. A polluted row with an
  // arbitrary/unbounded id, an extreme finite expiry (which
  // crashed toISOString), a future expiry impersonating a
  // reclaim that never happened, or a garbage created_at is
  // not a producer notice — null, never an invented one.
  if (!payload || typeof payload !== "object" || Array.isArray(payload))
    return null;
  // Own-face: inherited producer fields impersonated a
  // reclaim notice nobody wrote; read each field once, own
  // only, a throwing getter is not a producer notice.
  const source = readOwnField(payload, "source");
  const action = readOwnField(payload, "action");
  const packRaw = readOwnField(payload, "pack");
  const reclaimed = readOwnField(payload, "reclaimed_expires_at");
  const noticeId = readOwnField(payload, "notification_id");
  if (source !== "data_pack_expired_reclaim" ||
      action !== "revoke" ||
      typeof packRaw !== "string" ||
      !packKeyOfSku("pack:" + packRaw) ||
      !validDataPackEpochMs(reclaimed) ||
      !validDataPackEpochMs(createdAt) ||
      reclaimed > createdAt + 60_000 ||
      noticeId !== `data-pack-reclaimed:${packRaw}:${reclaimed}`)
    return null;
  const pack = packRaw;
  const expiresIso = new Date(reclaimed).toISOString();
  return {
    id: noticeId,
    entry_id: null,
    actor_id: "system",
    event: "membership_data_pack_reclaimed",
    created_at: createdAt,
    pack,
    feature: dataPackFeature(pack),
    expires_at: reclaimed,
    summary_zh: `数据包「${pack}」已到期回收（到期 ${expiresIso.slice(0, 10)}），续购可恢复`,
    price: null,
  };
}

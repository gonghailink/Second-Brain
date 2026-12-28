// Document creation enforcement (文档创作面执法 2026-12-23,
// LIUDI110 blueprint fusion): creation face is document-first
// — document / spreadsheet / presentation / PDF. Membership
// switch decides: basic document creation free, advanced
// formats default off until the advanced switch is opened.
// Works are stored in the user's own repo (workspace entries).
// Video creation is NOT offered (掌舵人 2026-12-23: no video
// creation at the edge, cockpit only opens mainstream video
// sites for playback) — a video request is refused by name
// and guided to the playback entry, never silently queued.
// price=null, purchasable=false until payment opening.
import {
  quotaUsedCount, snapshotQuotaInput,
} from "./quota-gate-input-core";

export const DOCUMENT_CREATION_FEATURE = "document_creation";
export const DOCUMENT_CREATION_ADVANCED_FEATURE =
  "document_creation_advanced";
export const DOCUMENT_BASIC_KINDS = ["document"] as const;
export const DOCUMENT_ADVANCED_KINDS = [
  "spreadsheet", "presentation", "pdf",
] as const;
export const DOCUMENT_KIND_ZH: Record<string, string> = {
  document: "文档", spreadsheet: "表格",
  presentation: "演示", pdf: "PDF",
};
// Mechanism defaults (not pricing): basic monthly quota and
// content cap; advanced raises both. Admin numeric config
// retune is a later wiring, values never price.
export const DOCUMENT_BASIC_MONTHLY_QUOTA = 20;
export const DOCUMENT_ADVANCED_MONTHLY_QUOTA = 500;
export const DOCUMENT_BASIC_CONTENT_MAX = 8000;
export const DOCUMENT_ADVANCED_CONTENT_MAX = 64000;

export type DocumentCreationVerdict =
  | { ok: true; kind: string; kind_zh: string; tier: "basic_free" | "advanced" | "admin";
      quota: number | null; content_max: number; price: null;
      sellable: 0; purchasable: false }
  | { ok: false; reason: string; price: null;
      sellable: 0; purchasable: false;
      guide_zh?: string; playback_entry?: string };

export function planDocumentCreation(input: {
  kind: unknown;
  advancedAllowed: boolean;
  isAdmin: boolean;
  usedThisMonth: number;
}): DocumentCreationVerdict {
  // Own-face: bare input reads let a prototype-inherited
  // isAdmin/advancedAllowed impersonate a grant nobody made
  // (advanced kinds + admin quota), ghost keys were silently
  // swallowed, and flipping getters let the switch gate and
  // the tier/quota reads judge different inputs. Declared
  // fields snapshot own-enumerable exactly once; inherited
  // fields read absent, ghost/hidden/symbol keys and
  // throwing getters refuse named. sellable=0, price=null.
  const snap = snapshotQuotaInput(input, [
    "kind", "advancedAllowed", "isAdmin", "usedThisMonth",
  ]);
  if (!snap) {
    return { ok: false, reason: "document_input_invalid", price: null, sellable: 0, purchasable: false };
  }
  const kind = typeof snap.kind === "string"
    ? snap.kind.trim().toLowerCase() : "";
  if (kind === "video" || kind === "视频") {
    return {
      ok: false, reason: "video_creation_not_offered", price: null, sellable: 0, purchasable: false,
      guide_zh: "不提供视频创作，可从驾驶舱打开主流视频网站播放",
      playback_entry: "cockpit_video_playback",
    };
  }
  const basic = (DOCUMENT_BASIC_KINDS as readonly string[]).includes(kind);
  const advancedKind =
    (DOCUMENT_ADVANCED_KINDS as readonly string[]).includes(kind);
  if (!basic && !advancedKind) {
    return { ok: false, reason: "unknown_document_kind", price: null, sellable: 0, purchasable: false };
  }
  if (advancedKind && snap.isAdmin !== true && snap.advancedAllowed !== true) {
    return {
      ok: false, reason: "advanced_switch_off", price: null, sellable: 0, purchasable: false,
      guide_zh: "表格/演示/PDF为高级创作开关，默认关闭，开通后可用",
    };
  }
  const tier = snap.isAdmin === true ? "admin"
    : snap.advancedAllowed === true ? "advanced" : "basic_free";
  const quota = tier === "admin" ? null
    : tier === "advanced" ? DOCUMENT_ADVANCED_MONTHLY_QUOTA
    : DOCUMENT_BASIC_MONTHLY_QUOTA;
  // Corrupt used count (NaN/negative/string/fraction from a
  // broken ledger count) must refuse named, never reset to
  // 0 and hand back the full monthly quota.
  const u = quotaUsedCount(snap.usedThisMonth);
  if (!u.ok) {
    return { ok: false, reason: "document_used_invalid", price: null, sellable: 0, purchasable: false };
  }
  const used = u.used;
  if (quota !== null && used >= quota) {
    return { ok: false, reason: "document_quota_exhausted", price: null, sellable: 0, purchasable: false };
  }
  return {
    ok: true, kind, kind_zh: DOCUMENT_KIND_ZH[kind]!, tier, quota,
    content_max: tier === "basic_free"
      ? DOCUMENT_BASIC_CONTENT_MAX : DOCUMENT_ADVANCED_CONTENT_MAX,
    price: null, sellable: 0, purchasable: false,
  };
}

// Image creation face (图片创作面 2026-12-23): image
// creation inside the user AI creation center. Membership
// switch decides: basic single image free, advanced kinds
// (HD / batch / avatar) default off until the advanced
// switch is opened. Works are stored in the user's own
// repo (workspace entries tagged image, so the creation
// center and works shelf read them back as 图片). Video
// creation is not offered — refused by name, guided to
// the cockpit playback entry. price=null, purchasable=false.
import {
  quotaUsedCount, snapshotQuotaInput,
} from "./quota-gate-input-core";

export const IMAGE_CREATION_FEATURE = "image_creation";
export const IMAGE_CREATION_ADVANCED_FEATURE =
  "image_creation_advanced";
export const IMAGE_BASIC_KINDS = ["image"] as const;
export const IMAGE_ADVANCED_KINDS = [
  "hd", "batch", "avatar",
] as const;
export const IMAGE_KIND_ZH: Record<string, string> = {
  image: "图片", hd: "高清图片", batch: "批量图片",
  avatar: "头像",
};
// Mechanism defaults (not pricing): basic monthly quota and
// prompt cap; advanced raises both.
export const IMAGE_BASIC_MONTHLY_QUOTA = 10;
export const IMAGE_ADVANCED_MONTHLY_QUOTA = 300;
export const IMAGE_BASIC_CONTENT_MAX = 4000;
export const IMAGE_ADVANCED_CONTENT_MAX = 16000;

export type ImageCreationVerdict =
  | { ok: true; kind: string; kind_zh: string;
      tier: "basic_free" | "advanced" | "admin";
      quota: number | null; content_max: number; price: null;
      sellable: 0; purchasable: false }
  | { ok: false; reason: string; price: null;
      sellable: 0; purchasable: false;
      guide_zh?: string; playback_entry?: string };

export function planImageCreation(input: {
  kind: unknown;
  advancedAllowed: boolean;
  isAdmin: boolean;
  usedThisMonth: number;
}): ImageCreationVerdict {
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
    return { ok: false, reason: "image_input_invalid", price: null, sellable: 0, purchasable: false };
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
  const basic = (IMAGE_BASIC_KINDS as readonly string[]).includes(kind);
  const advancedKind =
    (IMAGE_ADVANCED_KINDS as readonly string[]).includes(kind);
  if (!basic && !advancedKind) {
    return { ok: false, reason: "unknown_image_kind", price: null, sellable: 0, purchasable: false };
  }
  if (advancedKind && snap.isAdmin !== true && snap.advancedAllowed !== true) {
    return {
      ok: false, reason: "advanced_switch_off", price: null, sellable: 0, purchasable: false,
      guide_zh: "高清/批量/头像为高级图片开关，默认关闭，开通后可用",
    };
  }
  const tier = snap.isAdmin === true ? "admin"
    : snap.advancedAllowed === true ? "advanced" : "basic_free";
  const quota = tier === "admin" ? null
    : tier === "advanced" ? IMAGE_ADVANCED_MONTHLY_QUOTA
    : IMAGE_BASIC_MONTHLY_QUOTA;
  // Corrupt used count (NaN/negative/string/fraction from a
  // broken ledger count) must refuse named, never reset to
  // 0 and hand back the full monthly quota.
  const u = quotaUsedCount(snap.usedThisMonth);
  if (!u.ok) {
    return { ok: false, reason: "image_used_invalid", price: null, sellable: 0, purchasable: false };
  }
  const used = u.used;
  if (quota !== null && used >= quota) {
    return { ok: false, reason: "image_quota_exhausted", price: null, sellable: 0, purchasable: false };
  }
  return {
    ok: true, kind, kind_zh: IMAGE_KIND_ZH[kind]!, tier, quota,
    content_max: tier === "basic_free"
      ? IMAGE_BASIC_CONTENT_MAX : IMAGE_ADVANCED_CONTENT_MAX,
    price: null, sellable: 0, purchasable: false,
  };
}

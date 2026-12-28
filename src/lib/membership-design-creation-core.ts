// Design creation face (设计创作面 2026-12-23): page design
// creation inside the user AI creation center. Membership
// switch decides: basic single-page design free, advanced
// kinds (multi-page site / poster / banner) default off
// until the advanced switch is opened. Works are stored in
// the user's own repo (workspace entries tagged page, so the
// creation center reads them back as 页面). Video creation
// is not offered here either — refused by name, guided to
// the cockpit playback entry. price=null, purchasable=false.
import {
  quotaUsedCount, snapshotQuotaInput,
} from "./quota-gate-input-core";

export const DESIGN_CREATION_FEATURE = "design_creation";
export const DESIGN_CREATION_ADVANCED_FEATURE =
  "design_creation_advanced";
export const DESIGN_BASIC_KINDS = ["page"] as const;
export const DESIGN_ADVANCED_KINDS = [
  "site", "poster", "banner",
] as const;
export const DESIGN_KIND_ZH: Record<string, string> = {
  page: "页面", site: "多页站点", poster: "海报", banner: "横幅",
};
// Mechanism defaults (not pricing): basic monthly quota and
// content cap; advanced raises both.
export const DESIGN_BASIC_MONTHLY_QUOTA = 10;
export const DESIGN_ADVANCED_MONTHLY_QUOTA = 300;
export const DESIGN_BASIC_CONTENT_MAX = 16000;
export const DESIGN_ADVANCED_CONTENT_MAX = 128000;

export type DesignCreationVerdict =
  | { ok: true; kind: string; kind_zh: string;
      tier: "basic_free" | "advanced" | "admin";
      quota: number | null; content_max: number; price: null;
      sellable: 0; purchasable: false }
  | { ok: false; reason: string; price: null;
      sellable: 0; purchasable: false;
      guide_zh?: string; playback_entry?: string };

export function planDesignCreation(input: {
  kind: unknown;
  advancedAllowed: boolean;
  isAdmin: boolean;
  usedThisMonth: number;
}): DesignCreationVerdict {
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
    return { ok: false, reason: "design_input_invalid", price: null, sellable: 0, purchasable: false };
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
  const basic = (DESIGN_BASIC_KINDS as readonly string[]).includes(kind);
  const advancedKind =
    (DESIGN_ADVANCED_KINDS as readonly string[]).includes(kind);
  if (!basic && !advancedKind) {
    return { ok: false, reason: "unknown_design_kind", price: null, sellable: 0, purchasable: false };
  }
  if (advancedKind && snap.isAdmin !== true && snap.advancedAllowed !== true) {
    return {
      ok: false, reason: "advanced_switch_off", price: null, sellable: 0, purchasable: false,
      guide_zh: "多页站点/海报/横幅为高级设计开关，默认关闭，开通后可用",
    };
  }
  const tier = snap.isAdmin === true ? "admin"
    : snap.advancedAllowed === true ? "advanced" : "basic_free";
  const quota = tier === "admin" ? null
    : tier === "advanced" ? DESIGN_ADVANCED_MONTHLY_QUOTA
    : DESIGN_BASIC_MONTHLY_QUOTA;
  // Corrupt used count (NaN/negative/string/fraction from a
  // broken ledger count) must refuse named, never reset to
  // 0 and hand back the full monthly quota.
  const u = quotaUsedCount(snap.usedThisMonth);
  if (!u.ok) {
    return { ok: false, reason: "design_used_invalid", price: null, sellable: 0, purchasable: false };
  }
  const used = u.used;
  if (quota !== null && used >= quota) {
    return { ok: false, reason: "design_quota_exhausted", price: null, sellable: 0, purchasable: false };
  }
  return {
    ok: true, kind, kind_zh: DESIGN_KIND_ZH[kind]!, tier, quota,
    content_max: tier === "basic_free"
      ? DESIGN_BASIC_CONTENT_MAX : DESIGN_ADVANCED_CONTENT_MAX,
    price: null, sellable: 0, purchasable: false,
  };
}

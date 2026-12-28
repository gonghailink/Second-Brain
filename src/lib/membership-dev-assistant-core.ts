// Dev assistant face (开发助手面 2026-12-23): code development
// entry in the creation center — snippet / script basic free,
// project / api / automation advanced switch default off.
// Membership switch decides; code stored in the user's own
// repo (workspace entries, creation center reads it back).
// price=null, purchasable=false until payment opening.
import {
  quotaUsedCount, snapshotQuotaInput,
} from "./quota-gate-input-core";

export const DEV_ASSISTANT_FEATURE = "dev_assistant";
export const DEV_ASSISTANT_ADVANCED_FEATURE = "dev_assistant_advanced";
export const DEV_BASIC_KINDS = ["snippet", "script"] as const;
export const DEV_ADVANCED_KINDS = [
  "project", "api", "automation",
] as const;
export const DEV_KIND_ZH: Record<string, string> = {
  snippet: "代码片段", script: "脚本", project: "项目",
  api: "接口", automation: "自动化",
};
export const DEV_BASIC_MONTHLY_QUOTA = 20;
export const DEV_ADVANCED_MONTHLY_QUOTA = 500;
export const DEV_BASIC_CONTENT_MAX = 8000;
export const DEV_ADVANCED_CONTENT_MAX = 64000;

export type DevAssistantVerdict =
  | { ok: true; kind: string; kind_zh: string;
      tier: "basic_free" | "advanced" | "admin";
      quota: number | null; content_max: number; price: null;
      sellable: 0; purchasable: false }
  | { ok: false; reason: string; price: null;
      sellable: 0; purchasable: false; guide_zh?: string };

export function planDevAssistant(input: {
  kind: unknown;
  advancedAllowed: boolean;
  isAdmin: boolean;
  usedThisMonth: number;
}): DevAssistantVerdict {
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
    return { ok: false, reason: "dev_input_invalid", price: null, sellable: 0, purchasable: false };
  }
  const kind = typeof snap.kind === "string"
    ? snap.kind.trim().toLowerCase() : "";
  const basic = (DEV_BASIC_KINDS as readonly string[]).includes(kind);
  const advancedKind =
    (DEV_ADVANCED_KINDS as readonly string[]).includes(kind);
  if (!basic && !advancedKind) {
    return { ok: false, reason: "unknown_dev_kind", price: null, sellable: 0, purchasable: false };
  }
  if (advancedKind && snap.isAdmin !== true && snap.advancedAllowed !== true) {
    return {
      ok: false, reason: "advanced_switch_off", price: null, sellable: 0, purchasable: false,
      guide_zh: "项目/接口/自动化为高级开发开关，默认关闭，开通后可用",
    };
  }
  const tier = snap.isAdmin === true ? "admin"
    : snap.advancedAllowed === true ? "advanced" : "basic_free";
  const quota = tier === "admin" ? null
    : tier === "advanced" ? DEV_ADVANCED_MONTHLY_QUOTA
    : DEV_BASIC_MONTHLY_QUOTA;
  // Corrupt used count (NaN/negative/string/fraction from a
  // broken ledger count) must refuse named, never reset to
  // 0 and hand back the full monthly quota.
  const u = quotaUsedCount(snap.usedThisMonth);
  if (!u.ok) {
    return { ok: false, reason: "dev_used_invalid", price: null, sellable: 0, purchasable: false };
  }
  const used = u.used;
  if (quota !== null && used >= quota) {
    return { ok: false, reason: "dev_quota_exhausted", price: null, sellable: 0, purchasable: false };
  }
  return {
    ok: true, kind, kind_zh: DEV_KIND_ZH[kind]!, tier, quota,
    content_max: tier === "basic_free"
      ? DEV_BASIC_CONTENT_MAX : DEV_ADVANCED_CONTENT_MAX,
    price: null, sellable: 0, purchasable: false,
  };
}

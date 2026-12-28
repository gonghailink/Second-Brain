// Expiry renewal reminder (套餐时效到期续费提醒, 掌舵人
// 2026-12-23: 年份先收未来钱 / 这是我刚才忽略的套餐时效).
// Validity: monthly 30d, annual pay-10-use-12 (collect a year
// upfront), advanced trial 7d. Reminders at 30/7/3/1/0 days
// before expiry, in-app only. Expired downgrades to ordinary
// readonly+export, data never deleted. No auto-charge, renew
// CTA disabled, read-only plan, price=null.
const DAY = 86_400_000;
export const REMINDER_DAYS_BEFORE = [30, 7, 3, 1, 0] as const;

export type ExpiryRenewalInput = {
  iot_connect?: boolean;
  data_interface?: boolean;
  admin?: boolean;
  expires_at?: number | null;
  now?: number;
};

function bool(v: unknown, name: string): boolean {
  if (v === undefined) return false;
  if (typeof v !== "boolean") throw new Error(`bad_${name}`);
  return v;
}

export function planExpiryRenewal(input: ExpiryRenewalInput = {}) {
  // Own-enumerable snapshot, read once (same gate auto-tier /
  // renewal-price-lock carry): bare input.* reads let
  // prototype-inherited admin/iot_connect/data_interface
  // impersonate an advanced no-expiry member nobody declared,
  // swallowed ghost sellable/price keys, and re-invoked caller
  // getters (now/expires_at were each read twice) — a throwing
  // getter crashed the face, a flipping one could validate as
  // one expiry and plan reminders for another. Producer shape
  // is plain JSON: own, enumerable, declared keys only.
  const DECLARED_KEYS = ["iot_connect", "data_interface", "admin",
    "expires_at", "now"];
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new Error("bad_expiry_renewal_input");
  const ownNames = Object.getOwnPropertyNames(input);
  if (Object.getOwnPropertySymbols(input).length > 0 ||
      ownNames.some((k) => !DECLARED_KEYS.includes(k) ||
        !Object.getOwnPropertyDescriptor(input, k)?.enumerable))
    throw new Error("bad_expiry_renewal_input");
  const snap: Record<string, unknown> = Object.create(null);
  try {
    for (const k of ownNames)
      snap[k] = (input as Record<string, unknown>)[k];
  } catch {
    throw new Error("bad_expiry_renewal_input");
  }
  input = snap as ExpiryRenewalInput;
  const iot = bool(input.iot_connect, "iot_connect");
  const data = bool(input.data_interface, "data_interface");
  const admin = bool(input.admin, "admin");
  const now = input.now === undefined ? Date.now() : input.now;
  // Producer epochs are Date.now()-shaped integer ms. A
  // fractional/zero/negative clock is not a shape any producer
  // writes, and an unbounded far-future expires_at (9999, or
  // 1e308 still "finite") planned a term that never reminds
  // and never expires. Annual renewals stack, so allow a
  // generous ten-year stacking bound past now, no further.
  if (!Number.isSafeInteger(now) || now <= 0) throw new Error("bad_now");
  const expiresAt = input.expires_at === undefined ? null : input.expires_at;
  if (expiresAt !== null &&
      (!Number.isSafeInteger(expiresAt) || expiresAt <= 0 ||
        expiresAt > now + 10 * 365 * DAY))
    throw new Error("bad_expires_at");

  const current_tier = admin
    ? "advanced"
    : iot && data
      ? "advanced"
      : iot
        ? "middle"
        : "ordinary";

  let status: string;
  let days_remaining: number | null = null;
  let next_reminder_at: number | null = null;
  if (admin || current_tier === "ordinary") {
    status = "no_expiry";
  } else if (expiresAt === null) {
    status = "expiry_not_connected";
  } else {
    const diff = expiresAt - now;
    days_remaining = diff <= 0 ? 0 : Math.ceil(diff / DAY);
    if (diff < 0) status = "expired";
    else if (days_remaining === 0) status = "expires_today";
    else if (days_remaining <= 1) status = "remind_1";
    else if (days_remaining <= 3) status = "remind_3";
    else if (days_remaining <= 7) status = "remind_7";
    else if (days_remaining <= 30) status = "remind_30";
    else status = "active";
    if (status !== "expired") {
      const upcoming = REMINDER_DAYS_BEFORE
        .map((d) => expiresAt - d * DAY)
        .filter((t) => t > now)
        .sort((a, b) => a - b);
      next_reminder_at = upcoming[0] ?? null;
    }
  }

  return {
    ok: true as const,
    current_tier,
    status,
    expires_at: admin || current_tier === "ordinary" ? null : expiresAt,
    days_remaining,
    reminder_days_before: [...REMINDER_DAYS_BEFORE],
    reminder_channel: "in_app" as const,
    next_reminder_at,
    periods: [
      { key: "monthly", label_zh: "月付", valid_days: 30, months_paid: 1, months_used: 1, price: null, purchasable: false },
      { key: "quarterly", label_zh: "三个月付", valid_days: 90, months_paid: null, months_used: 3, price: null, purchasable: false },
      { key: "semiannual", label_zh: "半年付", valid_days: 182, months_paid: null, months_used: 6, price: null, purchasable: false },
      { key: "annual", label_zh: "年付", valid_days: 365, months_paid: 10, months_used: 12, price: null, purchasable: false },
      { key: "trial", label_zh: "高级试用", valid_days: 7, months_paid: 0, months_used: 0, price: null, purchasable: false },
    ],
    on_expire: { downgrade_to: "ordinary", readonly_export: true, data_deleted: false },
    auto_charge: false,
    renew_cta: { label_zh: "续费 · 价格待定", disabled: true },
    price: null,
    purchasable: false,
  };
}

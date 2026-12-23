// Deletion lifecycle face (掌舵人 2026-12-23 11:54-11:55, LIUDI073):
// user data deletion follows a lifecycle, never arbitrary and never
// immediate. Refund / entitlement expiry first downgrades to
// readonly + export; an active account deletion is retained 30 days
// recoverable, then becomes eligible for deletion with audit.
// Plan-only skeleton: this face deletes nothing (real deletion waits
// for deployment + the production deletion job); it pins the state
// machine so wiring later is mechanical. Fail-closed on garbage.
export const DELETION_RETENTION_DAYS = 30;
const DAY_MS = 86_400_000;

export type DeletionTrigger =
  | "user_delete_account"
  | "membership_cancel"
  | "refund"
  | "entitlement_expired";

const TRIGGERS = new Set<string>([
  "user_delete_account",
  "membership_cancel",
  "refund",
  "entitlement_expired",
]);

function validTs(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v) && v > 0;
}

export function planDeletionLifecycle(input: {
  trigger: unknown;
  requestedAt?: unknown;
  now?: unknown;
}) {
  const trigger = typeof input.trigger === "string" ? input.trigger : "";
  if (!TRIGGERS.has(trigger)) {
    return { ok: false as const, reason: "invalid_trigger", data_deleted: false, price: null };
  }
  if (trigger === "refund" || trigger === "entitlement_expired") {
    // Refund / expiry: downgrade first, export stays available,
    // no deletion clock starts here.
    return {
      ok: true as const,
      trigger: trigger as DeletionTrigger,
      state: "downgrade_readonly_export",
      readonly: true,
      export_available: true,
      retention_days: DELETION_RETENTION_DAYS,
      delete_after: null,
      recoverable: true,
      immediate_delete: false,
      data_deleted: false,
      real_deletion_performed: false,
      audit_required: true,
      price: null,
    };
  }
  const requestedAt = input.requestedAt === undefined ? Date.now() : input.requestedAt;
  const now = input.now === undefined ? Date.now() : input.now;
  if (!validTs(requestedAt) || !validTs(now) || now < requestedAt) {
    return { ok: false as const, reason: "invalid_timestamp", data_deleted: false, price: null };
  }
  const deleteAfter = Math.floor(requestedAt) + DELETION_RETENTION_DAYS * DAY_MS;
  const eligible = now >= deleteAfter;
  return {
    ok: true as const,
    trigger: trigger as DeletionTrigger,
    state: eligible ? "eligible_for_deletion" : "retention_recoverable",
    readonly: true,
    export_available: true,
    retention_days: DELETION_RETENTION_DAYS,
    requested_at: Math.floor(requestedAt),
    delete_after: deleteAfter,
    recoverable: !eligible,
    immediate_delete: false,
    // Honest boundary: skeleton only, nothing is deleted here;
    // eligible rows still need the production deletion job + audit.
    data_deleted: false,
    real_deletion_performed: false,
    audit_required: true,
    price: null,
  };
}

// Matrix-social group chat paid switch (掌舵人 2026-12-23:
// 矩阵社交的群聊功能属于付费功能，不然他们只能单聊，做不了
// 矩阵开发和使用). Single chat is basic/free for everyone.
// Group chat is the existing advanced matrix_social entitlement
// (default off, admin direct-through superset); without it the
// user can only single-chat and cannot do matrix development or
// use (matrix_dev_use follows group exactly, never opens alone).
// Mechanism only: price stays null, nothing purchasable until
// 掌舵人 opens payment. Non-boolean entitlement fails closed.
export const MATRIX_GROUP_FEATURE = "matrix_social";

export function planMatrixGroupChat(input: {
  role?: unknown;
  entitlements?: Record<string, unknown> | null;
}) {
  const isAdmin = input?.role === "admin";
  const ent =
    input?.entitlements && typeof input.entitlements === "object"
      ? input.entitlements
      : {};
  const groupAllowed = isAdmin || ent[MATRIX_GROUP_FEATURE] === true;
  return {
    ok: true as const,
    state: "price_pending" as const,
    single: {
      feature: "matrix_single_chat",
      label_zh: "单聊",
      allowed: true,
      tier: "basic_free",
      price: null,
      purchasable: false,
    },
    group: {
      feature: MATRIX_GROUP_FEATURE,
      label_zh: "矩阵社交群聊",
      allowed: groupAllowed,
      tier: isAdmin ? "admin_superset" : "paid",
      ...(groupAllowed ? {} : { reason: "matrix_group_paid_off" }),
      price: null,
      purchasable: false,
    },
    matrix_dev_use: {
      label_zh: "矩阵开发和使用",
      allowed: groupAllowed,
      ...(groupAllowed ? {} : { reason: "matrix_group_paid_off" }),
      price: null,
      purchasable: false,
    },
    price: null,
    purchasable: false,
  };
}

// Member contract -> payment organ shadow wire (2026-12-27).
// Main repo decides (member-contract-core); nexus-membership
// (Stripeflare) is the payment organ. Shadow only: builds the
// organ request and reconciles amounts, never charges.
// sellable=0 / charging!=true always refuses before the organ.
import { createMemberOrder, type MemberContractConfig, type MemberOrderRequest } from "./member-contract-core";

// Charging hard gate (shadow-reconcile deviation 1): config
// alone could flip charging=true and pass. Until the helmsman
// orders first charge, charging is pinned false in code —
// a config flip is refused named, fail-closed, same face as
// sellable=0 / price=null / purchasable=false. Opening takes
// a code change here, never a config value.
export const CHARGING_HARD_GATE = Object.freeze({
  charging: false as const,
  sellable: 0 as const,
  price: null,
  purchasable: false as const,
});

export interface PayOrganRequest {
  organ: "stripeflare.checkout";
  amount_total: number;
  currency: string;
  client_reference_id: string;
  metadata: { userId: string; tier: string; period: string; idempotencyKey: string };
  card: "token_only";
  shadow: true;
  sellable: 0;
  charging: false;
}
export type PayWireResult =
  | { ok: true; shadow: true; request: PayOrganRequest; reconciled: true }
  | { ok: false; reason: string; granted: false; sellable: 0; charging: false; price: null; purchasable: false };

const MAX_AMOUNT_CENTS = 99_999_999; // stripeflare L3 cap

// Money-gate own face: the pre-gate used to bare-read
// cfg.sellable/charging — a config missing both inherited
// sellable=1/charging=true from its prototype and passed the
// money pre-gate (the contract then refused misnamed
// pricing_not_set), a null/array config or a throwing getter
// crashed unnamed instead of refusing, and a flipping getter
// was judged once here and again inside createMemberOrder.
// Only own-enumerable declared gate fields count, read once;
// inherited reads absent (closed), unreadable refuses named.
const gateField = (cfg: unknown, key: string): { ok: boolean; value?: unknown } => {
  if (typeof cfg !== "object" || cfg === null || Array.isArray(cfg))
    return { ok: false };
  try {
    const desc = Object.getOwnPropertyDescriptor(cfg, key);
    if (!desc) return { ok: true, value: undefined };
    if (!desc.enumerable || !("value" in desc)) return { ok: false };
    return { ok: true, value: desc.value };
  } catch {
    return { ok: false };
  }
};

export function shadowMemberPayWire(cfg: MemberContractConfig, req: MemberOrderRequest): PayWireResult {
  const refuse = (reason: string): PayWireResult => ({
    ok: false, reason, granted: false,
    sellable: CHARGING_HARD_GATE.sellable, charging: CHARGING_HARD_GATE.charging,
    price: CHARGING_HARD_GATE.price, purchasable: CHARGING_HARD_GATE.purchasable,
  });
  const sellable = gateField(cfg, "sellable");
  const charging = gateField(cfg, "charging");
  if (!sellable.ok || !charging.ok) return refuse("bad_pay_wire_input");
  if (sellable.value !== 1) return refuse("sellable_closed");
  // Hard gate: a config flip to charging=true is named and
  // refused; charging stays false until code changes here.
  if (charging.value === true) return refuse("charging_hard_closed");
  const hardClosed = (): boolean => CHARGING_HARD_GATE.charging === false;
  if (hardClosed()) return refuse("charging_closed");
  const order = createMemberOrder(cfg, req);
  if (!order.ok) return refuse(order.reason);
  if (!Number.isSafeInteger(order.amountCents) || order.amountCents <= 0 || order.amountCents > MAX_AMOUNT_CENTS)
    return refuse("amount_out_of_organ_range");
  const request: PayOrganRequest = {
    organ: "stripeflare.checkout",
    amount_total: order.amountCents,
    currency: order.currency.toLowerCase(),
    client_reference_id: order.metadata.idempotencyKey,
    metadata: order.metadata,
    card: "token_only",
    shadow: true,
    sellable: 0,
    charging: false,
  };
  // Shadow reconciliation: organ amount/currency must equal contract.
  // Reconcile against the contract order alone: re-reading
  // req.idempotencyKey here judged a second, possibly flipped
  // value the contract never saw.
  const reconciled = request.amount_total === order.amountCents &&
    request.currency === order.currency.toLowerCase() &&
    request.client_reference_id === order.metadata.idempotencyKey;
  if (!reconciled) return refuse("shadow_mismatch");
  return { ok: true, shadow: true, request, reconciled: true };
}

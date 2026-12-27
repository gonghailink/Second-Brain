// Member contract -> payment organ shadow wire (2026-12-27).
// Main repo decides (member-contract-core); nexus-membership
// (Stripeflare) is the payment organ. Shadow only: builds the
// organ request and reconciles amounts, never charges.
// sellable=0 / charging!=true always refuses before the organ.
import { createMemberOrder, type MemberContractConfig, type MemberOrderRequest } from "./member-contract-core";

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
  | { ok: false; reason: string; granted: false; sellable: 0; charging: false };

const MAX_AMOUNT_CENTS = 99_999_999; // stripeflare L3 cap

export function shadowMemberPayWire(cfg: MemberContractConfig, req: MemberOrderRequest): PayWireResult {
  const refuse = (reason: string): PayWireResult => ({ ok: false, reason, granted: false, sellable: 0, charging: false });
  if (cfg.sellable !== 1) return refuse("sellable_closed");
  if (cfg.charging !== true) return refuse("charging_closed");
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
  const reconciled = request.amount_total === order.amountCents &&
    request.currency === order.currency.toLowerCase() &&
    request.metadata.idempotencyKey === req.idempotencyKey;
  if (!reconciled) return refuse("shadow_mismatch");
  return { ok: true, shadow: true, request, reconciled: true };
}

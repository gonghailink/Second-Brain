// Mock payment adapter: full contract, zero real money. price=null until
// pricing is ruled (retained domain); live mode is refused outright.
import { transition } from "./registry.mjs";

export function createMockAdapter({ mode = "mock" } = {}) {
  if (mode !== "mock") throw new Error("live payment is retained domain; mock only");
  const orders = new Map();
  let seq = 0;
  return {
    async create_order({ memberId, sku } = {}) {
      if (!memberId || !sku) throw new Error("memberId and sku required");
      const order = { id: `mock_${++seq}`, memberId, sku, price: null, currency: null, status: "pending", provider: "mock" };
      orders.set(order.id, order);
      return { ...order };
    },
    // Webhook body must carry the mock signature token; anything else fails closed.
    async verify_webhook({ orderId, event, signature } = {}) {
      const order = orders.get(orderId);
      if (!order) throw new Error(`unknown order ${orderId}`);
      if (signature !== "mock-signature") return { ok: false, reason: "bad signature", order: { ...order } };
      const next = event === "paid" ? "paid" : event === "failed" ? "failed" : null;
      if (!next) return { ok: false, reason: `unknown event ${event}`, order: { ...order } };
      const updated = transition(order, next);
      orders.set(orderId, updated);
      return { ok: true, order: { ...updated } };
    },
    async refund({ orderId } = {}) {
      const order = orders.get(orderId);
      if (!order) throw new Error(`unknown order ${orderId}`);
      const updated = transition(order, "refunded");
      orders.set(orderId, updated);
      return { ...updated };
    },
    async query({ orderId } = {}) {
      const order = orders.get(orderId);
      if (!order) throw new Error(`unknown order ${orderId}`);
      return { ...order };
    },
  };
}

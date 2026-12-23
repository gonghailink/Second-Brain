import assert from "node:assert";
import { createRegistry, transition } from "./registry.mjs";
import { createMockAdapter } from "./mock-adapter.mjs";

let n = 0; const ok = (fn) => { fn(); n++; };
const reg = createRegistry();
reg.register("mock", createMockAdapter());
reg.register("stripe", createMockAdapter()); // stripe slot, mock-backed until live ruling

ok(() => assert.deepEqual(reg.names(), ["mock", "stripe"]));
ok(() => assert.throws(() => reg.register("mock", createMockAdapter()), /already/));
ok(() => assert.throws(() => reg.register("bad", {}), /missing create_order/));
ok(() => assert.deepEqual(reg.enabled({}), ["mock", "stripe"]));
ok(() => assert.deepEqual(reg.enabled({ PAYMENT_PROVIDERS: "stripe" }), ["stripe"]));
ok(() => assert.deepEqual(reg.enabled({ PAYMENT_STRIPE_ENABLED: "false" }), ["mock"]));
ok(() => assert.deepEqual(reg.enabled({ PAYMENT_CHANNEL_STRIPE_ENABLED: "0" }), ["mock"]));
ok(() => assert.equal(reg.resolve({ PAYMENT_DEFAULT: "stripe" }).name, "stripe"));
ok(() => { const r = reg.resolve({ PAYMENT_DEFAULT: "stripe", PAYMENT_STRIPE_ENABLED: "false" });
  assert.equal(r.name, "mock"); assert.equal(r.fellBack, true); });
ok(() => assert.throws(() => reg.resolve({ PAYMENT_PROVIDERS: "none" }), /no payment provider/));
ok(() => { const v = reg.panelView({ PAYMENT_CHANNEL_STRIPE_SECRET_REF: "STRIPE_SECRET", STRIPE_SECRET: "sk_should_not_leak" });
  assert.equal(v[1].secretRef, "STRIPE_SECRET");
  assert.ok(!JSON.stringify(v).includes("sk_should_not_leak")); });
ok(() => assert.throws(() => createMockAdapter({ mode: "live" }), /retained/));
ok(() => assert.equal(transition({ status: "pending" }, "paid").status, "paid"));
ok(() => assert.throws(() => transition({ status: "refunded" }, "paid"), /illegal/));

const mock = createMockAdapter();
const order = await mock.create_order({ memberId: "m1", sku: "membership" }); n++;
assert.equal(order.status, "pending"); assert.equal(order.price, null); n += 2;
await assert.rejects(() => mock.create_order({}), /required/); n++;
let r = await mock.verify_webhook({ orderId: order.id, event: "paid", signature: "wrong" }); n++;
assert.equal(r.ok, false); assert.equal((await mock.query({ orderId: order.id })).status, "pending"); n += 2;
r = await mock.verify_webhook({ orderId: order.id, event: "paid", signature: "mock-signature" }); n++;
assert.equal(r.ok, true); assert.equal(r.order.status, "paid"); n += 2;
assert.equal((await mock.refund({ orderId: order.id })).status, "refunded"); n++;
await assert.rejects(() => mock.refund({ orderId: order.id }), /illegal/); n++;
await assert.rejects(() => mock.query({ orderId: "nope" }), /unknown order/); n++;

console.log(`payment-hotplug tests ${n}/${n} passed`);

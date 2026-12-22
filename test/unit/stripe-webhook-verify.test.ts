import { describe, expect, it } from "vitest";
import { verifyStripeWebhookSignature } from "../../src/lib/stripe-webhook-verify";

const SECRET = "whsec_test_only_not_a_real_secret";
const NOW = 1797938400;
const BODY = JSON.stringify({ id: "evt_1", type: "checkout.session.completed" });

async function sign(body: string, t: number, secret = SECRET): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(`${t}.${body}`)));
  const hex = [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `t=${t},v1=${hex}`;
}

describe("stripe webhook verify", () => {
  it("accepts a fresh valid signature", async () => {
    const header = await sign(BODY, NOW);
    expect(await verifyStripeWebhookSignature(BODY, header, SECRET, NOW)).toBe(true);
  });

  it("accepts any v1 during rotation, rejects tampered body", async () => {
    const good = await sign(BODY, NOW);
    const rotated = `t=${NOW},v1=${"0".repeat(64)},${good.split(",")[1]}`;
    expect(await verifyStripeWebhookSignature(BODY, rotated, SECRET, NOW)).toBe(true);
    expect(await verifyStripeWebhookSignature(BODY + " ", good, SECRET, NOW)).toBe(false);
  });

  it("rejects stale, future, wrong secret, and missing secret", async () => {
    const stale = await sign(BODY, NOW - 301);
    expect(await verifyStripeWebhookSignature(BODY, stale, SECRET, NOW)).toBe(false);
    const future = await sign(BODY, NOW + 301);
    expect(await verifyStripeWebhookSignature(BODY, future, SECRET, NOW)).toBe(false);
    const wrong = await sign(BODY, NOW, "whsec_other");
    expect(await verifyStripeWebhookSignature(BODY, wrong, SECRET, NOW)).toBe(false);
    const good = await sign(BODY, NOW);
    expect(await verifyStripeWebhookSignature(BODY, good, undefined, NOW)).toBe(false);
    expect(await verifyStripeWebhookSignature(BODY, good, "", NOW)).toBe(false);
  });

  it("rejects garbled headers", async () => {
    for (const h of ["", "good", "t=abc,v1=zz", `v1=${"a".repeat(64)}`, `t=${NOW}`, `t=${NOW},v1=xyz`]) {
      expect(await verifyStripeWebhookSignature(BODY, h, SECRET, NOW)).toBe(false);
    }
  });
});

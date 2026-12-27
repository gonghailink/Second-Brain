import { describe, expect, it } from "vitest";
import {
  handleMembershipSessionRoute,
  handleMembershipWebhook,
} from "./membership-routes-core";

const session = { userId: "u1", role: "member" as const, exp: 9999999999 };
const deps = {
  canUse: async () => ({ allowed: true }),
  features: ["data_basic"],
  catalogue: [],
  enabledChannels: [],
  statusLimiter: { check: () => false },
};

describe("membership json hard sellable face", () => {
  it("rate-limited error face carries sellable=0 charging=false", async () => {
    const r = await handleMembershipSessionRoute(
      new Request("https://x/cockpit/api/membership/status"),
      new URL("https://x/cockpit/api/membership/status"),
      session, deps);
    expect(r?.status).toBe(429);
    expect(await r?.json()).toMatchObject({
      ok: false, error: "rate_limited", sellable: 0, charging: false });
  });
  it("unsigned webhook face carries hard gate", async () => {
    const r = await handleMembershipWebhook(
      new Request("https://x/cockpit/api/membership/webhook", { method: "POST" }),
      deps);
    expect(r.status).toBe(401);
    expect(await r.json()).toMatchObject({
      ok: false, error: "unsigned_webhook", sellable: 0, charging: false });
  });
  it("closed payment channel webhook face carries hard gate", async () => {
    const r = await handleMembershipWebhook(
      new Request("https://x/cockpit/api/membership/webhook", {
        method: "POST", headers: { "x-signature": "sig" } }),
      deps);
    expect(r.status).toBe(503);
    expect(await r.json()).toMatchObject({
      ok: false, error: "payment_channel_closed", sellable: 0, charging: false });
  });
});

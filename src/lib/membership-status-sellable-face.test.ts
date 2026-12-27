import { describe, expect, it } from "vitest";
import { handleMembershipSessionRoute } from "./membership-routes-core";

const session = { userId: "u1", role: "member" as const, exp: 9999999999 };
const deps = (allowed: boolean) => ({
  canUse: async () => ({ allowed }),
  features: ["data_basic"],
  catalogue: [],
  enabledChannels: ["stripe"],
  statusLimiter: { check: () => true },
  tasksLimiter: { check: () => true },
  listTasks: async () => [{ id: "t1", title: "x", status: "open" }],
});
const call = (path: string, allowed: boolean) =>
  handleMembershipSessionRoute(
    new Request(`https://x${path}`), new URL(`https://x${path}`),
    session, deps(allowed));

describe("membership status/tasks sellable face", () => {
  it("status always sellable=0 charging=false", async () => {
    const r = await call("/cockpit/api/membership/status", true);
    expect(r?.status).toBe(200);
    expect(await r?.json()).toMatchObject({ ok: true, sellable: 0, charging: false, price: null });
  });
  it("tasks locked and unlocked both carry hard face", async () => {
    const locked = await call("/cockpit/api/membership/tasks", false);
    expect(await locked?.json()).toMatchObject({ locked: true, tasks: [], sellable: 0, charging: false });
    const open = await call("/cockpit/api/membership/tasks", true);
    expect(await open?.json()).toMatchObject({ locked: false, sellable: 0, charging: false });
  });
});

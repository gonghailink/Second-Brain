import { describe, expect, it } from "vitest";
import { evaluateDeployTotalAcceptance } from "../../src/lib/deploy-total-acceptance-core";
import { UI_COLUMNS, UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
const fullBackends = () => Object.fromEntries(UI_COLUMNS.map((c) => [c, Object.fromEntries(UI_WHITELIST[c].map((m) => [m, async () => ({})]))]));
describe("deploy total input exact shape (price=null, no deploy)", () => {
  it("ghost claim keys and fake calendar dates throw fail-closed", () => {
    const b = fullBackends() as never;
    const ok = evaluateDeployTotalAcceptance(b, { today: "2026-12-23" }) as any;
    expect(ok.total_ready).toBe(false); expect(ok.price).toBeNull(); expect(ok.deployed).toBe(false);
    for (const ghost of ["deployed", "can_deploy", "sellable", "purchasable", "price", "can_open_income", "transactions", "user_deploy_nod"]) {
      expect(() => evaluateDeployTotalAcceptance(b, { today: "2026-12-23", [ghost]: true })).toThrow();
    }
    expect(() => evaluateDeployTotalAcceptance(b, { today: "2026-02-30" })).toThrow();
    expect(() => evaluateDeployTotalAcceptance(b, { today: "2026-13-01" })).toThrow();
    expect(() => evaluateDeployTotalAcceptance(b, { today: "2026-12-23", deploy: { deployed: true } })).toThrow();
    expect(() => evaluateDeployTotalAcceptance(b, { today: "2026-12-23", deploy: { sellable: 1 } })).toThrow();
    // declared keys still work: claim keys keep named violation, deploy gates pass through
    expect(() => evaluateDeployTotalAcceptance(b, { total_ready: true })).toThrow(/ready_claimed_with_blockers/);
    const gated = evaluateDeployTotalAcceptance(b, { today: "2026-12-23", deploy: { user_deploy_nod: false } }) as any;
    expect(gated.total_ready).toBe(false);
  });
});

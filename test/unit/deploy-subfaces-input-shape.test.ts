import { describe, expect, it } from "vitest";
import { evaluateDeployOrder } from "../../src/lib/deploy-order-core";
import { evaluatePanelDeployReadiness } from "../../src/lib/panel-deploy-checklist-core";
import { evaluateDeployRollback } from "../../src/lib/deploy-rollback-core";
import { evaluateDeployProbe } from "../../src/lib/deploy-probe-core";
import { evaluateDeployAcceptance } from "../../src/lib/deploy-acceptance-core";
describe("deploy subfaces input exact shape (price=null, no deploy)", () => {
  it("ghost claim keys in order/checklist/rollback/probe throw fail-closed", () => {
    expect((evaluateDeployOrder({}) as any).can_deploy).toBe(false);
    for (const ghost of ["deployed","can_deploy","sellable","purchasable","price","transactions","ready_for_deploy"]) {
      expect(() => evaluateDeployOrder({ [ghost]: true })).toThrow();
      expect(() => evaluatePanelDeployReadiness({ [ghost]: true })).toThrow();
      expect(() => evaluateDeployRollback({ [ghost]: true })).toThrow();
      expect(() => evaluateDeployProbe({ [ghost]: true })).toThrow();
      expect(() => evaluateDeployAcceptance({ [ghost]: true })).toThrow();
    }
    // derived checklist gates are not inputs: claiming them (either way) is a ghost
    expect(() => evaluatePanelDeployReadiness({ stripe_secret_absent: false })).toThrow();
    expect(() => evaluatePanelDeployReadiness({ price_null: true })).toThrow();
    expect(() => evaluatePanelDeployReadiness({ no_bare_deploy: true })).toThrow();
    expect(() => evaluatePanelDeployReadiness({ ready_to_deploy: true })).toThrow();
    // nested through deploy acceptance: ghost inside a sub-object throws too
    expect(() => evaluateDeployAcceptance({ order: { can_deploy: true } })).toThrow();
    expect(() => evaluateDeployAcceptance({ checklist: { deployed: true } })).toThrow();
    expect(() => evaluateDeployAcceptance({ rollback: { can_deploy: true } })).toThrow();
    expect(() => evaluateDeployAcceptance({ probe: { deployed: true } })).toThrow();
    // declared keys still work, named violations unchanged
    expect((evaluateDeployOrder({ ui_membership: true, user_deploy_nod: true }) as any).can_deploy).toBe(true);
    expect(() => evaluateDeployRollback({ rollback_ready: true })).toThrow(/ready_claimed_with_missing_checks/);
    expect(() => evaluateDeployProbe({ probe_passed: true })).toThrow(/passed_claimed/);
    const r = evaluateDeployAcceptance({}) as any;
    expect(r.ready_for_deploy).toBe(false); expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
  });
});

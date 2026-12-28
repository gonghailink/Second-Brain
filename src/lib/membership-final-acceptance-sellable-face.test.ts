import { describe, expect, it } from "vitest";
import { planCockpitMembershipFinalAcceptance } from "./cockpit-membership-final-acceptance-core";
import { planCockpitFinalAcceptance } from "./cockpit-final-acceptance-core";
import { planCopyFinalAudit } from "./copy-final-audit-core";
import { planDeployAcceptanceCheck } from "./deploy-acceptance-core";
import { UI_COLUMNS, UI_WHITELIST } from "./cockpit-ui-api-core";

const fullBackends = () =>
  Object.fromEntries(
    UI_COLUMNS.map((c) => [
      c,
      Object.fromEntries(UI_WHITELIST[c].map((m) => [m, async () => ({})])),
    ]),
  ) as never;

describe("membership final acceptance sellable face", () => {
  it("all four final faces carry sellable:0 hard gate", () => {
    const faces = [
      planCockpitMembershipFinalAcceptance(fullBackends()),
      planCockpitFinalAcceptance(fullBackends()),
      planCopyFinalAudit(),
      planDeployAcceptanceCheck(),
    ] as any[];
    for (const f of faces) {
      expect(f.price).toBeNull();
      expect(f.sellable).toBe(0);
      expect(f.purchasable).toBe(false);
      expect(JSON.stringify(f)).not.toContain("�");
    }
  });
});

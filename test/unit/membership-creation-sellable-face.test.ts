import { describe, expect, it } from "vitest";
import { planDocumentCreation } from "../../src/lib/membership-document-creation-core";
import { planImageCreation } from "../../src/lib/membership-image-creation-core";
import { planDesignCreation } from "../../src/lib/membership-design-creation-core";
import { planDevAssistant } from "../../src/lib/membership-dev-assistant-core";

const fns = [planDocumentCreation, planImageCreation, planDesignCreation, planDevAssistant];
describe("creation faces sellable hard gate", () => {
  it("every verdict shape carries sellable=0 purchasable=false price=null", () => {
    const inputs = [
      { kind: "video", advancedAllowed: true, isAdmin: true, usedThisMonth: 0 },
      { kind: "nope", advancedAllowed: false, isAdmin: false, usedThisMonth: 0 },
      { kind: "page", advancedAllowed: false, isAdmin: false, usedThisMonth: 0 },
      { kind: "snippet", advancedAllowed: false, isAdmin: false, usedThisMonth: 99999 },
      { kind: "doc", advancedAllowed: false, isAdmin: false, usedThisMonth: Number.NaN },
    ];
    for (const fn of fns) for (const input of inputs) {
      const v = fn(input as never) as Record<string, unknown>;
      expect(v.sellable).toBe(0);
      expect(v.purchasable).toBe(false);
      expect(v.price).toBeNull();
    }
  });
  it("ghost sellable input refused, inherited admin does not impersonate", () => {
    for (const fn of fns) {
      const ghost = fn({ kind: "page", advancedAllowed: false, isAdmin: false, usedThisMonth: 0, sellable: 1 } as never) as Record<string, unknown>;
      expect(ghost.ok).toBe(false); expect(ghost.sellable).toBe(0);
      const inh = Object.create({ isAdmin: true, advancedAllowed: true });
      Object.assign(inh, { kind: "site", usedThisMonth: 0 });
      const v = fn(inh) as Record<string, unknown>;
      expect(v.sellable).toBe(0); expect(v.purchasable).toBe(false);
    }
  });
});

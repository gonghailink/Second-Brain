// Creation plans used-count face: corrupt usedThisMonth
// (NaN/negative/string/fraction from a broken ledger count)
// previously reset to 0, handing back the full monthly
// quota; a truthy non-boolean isAdmin granted unlimited.
// Producer shape only, refuse named. sellable=0, price=null.
import { describe, expect, it } from "vitest";
import { planDevAssistant } from "../../src/lib/membership-dev-assistant-core";
import { planDesignCreation } from "../../src/lib/membership-design-creation-core";
import { planDocumentCreation } from "../../src/lib/membership-document-creation-core";
import { planImageCreation } from "../../src/lib/membership-image-creation-core";

const plans = [
  { name: "dev", plan: planDevAssistant, kind: "snippet", quota: 20 },
  { name: "design", plan: planDesignCreation, kind: "page", quota: 10 },
  { name: "document", plan: planDocumentCreation, kind: "document", quota: 20 },
  { name: "image", plan: planImageCreation, kind: "image", quota: 10 },
] as const;

describe("membership creation used face", () => {
  it("corrupt used counts refuse named on all four faces", () => {
    for (const { name, plan, kind } of plans) {
      for (const bad of [Number.NaN, -1, "3", 1.5, null, Infinity]) {
        const v = plan({
          kind, advancedAllowed: false, isAdmin: false,
          usedThisMonth: bad as never,
        });
        expect(v.ok, `${name} ${String(bad)}`).toBe(false);
        if (!v.ok) expect(v.reason).toBe(`${name}_used_invalid`);
        expect(v.price).toBeNull();
      }
    }
  });

  it("truthy non-boolean isAdmin never grants unlimited", () => {
    for (const { plan, kind, quota } of plans) {
      const v = plan({
        kind, advancedAllowed: false, isAdmin: "false" as never,
        usedThisMonth: quota,
      });
      expect(v.ok).toBe(false);
      if (!v.ok) expect(v.reason).toContain("quota_exhausted");
    }
  });

  it("clean counts and true admin unchanged", () => {
    for (const { plan, kind, quota } of plans) {
      const under = plan({
        kind, advancedAllowed: false, isAdmin: false,
        usedThisMonth: quota - 1,
      });
      expect(under.ok).toBe(true);
      const admin = plan({
        kind, advancedAllowed: false, isAdmin: true,
        usedThisMonth: quota + 100,
      });
      expect(admin.ok).toBe(true);
      if (admin.ok) {
        expect(admin.tier).toBe("admin");
        expect(admin.quota).toBeNull();
        expect(admin.price).toBeNull();
      }
    }
  });
});

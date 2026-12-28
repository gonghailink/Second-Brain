import { describe, expect, it } from "vitest";
import { planDevAssistant } from "../../src/lib/membership-dev-assistant-core";
import { planDesignCreation } from "../../src/lib/membership-design-creation-core";
import { planDocumentCreation } from "../../src/lib/membership-document-creation-core";
import { planImageCreation } from "../../src/lib/membership-image-creation-core";

// Creation faces own-face: bare input reads let a prototype-
// inherited isAdmin/advancedAllowed impersonate a grant
// nobody made; ghost keys were swallowed; flipping getters
// let the switch gate and tier/quota reads judge different
// inputs. Declared fields snapshot own-enumerable once.
const faces = [
  { plan: planDevAssistant, basic: "snippet", adv: "project", name: "dev" },
  { plan: planDesignCreation, basic: "page", adv: "site", name: "design" },
  { plan: planDocumentCreation, basic: "document", adv: "pdf", name: "document" },
  { plan: planImageCreation, basic: "image", adv: "hd", name: "image" },
] as const;

describe("membership creation faces own face", () => {
  it("inherited admin/advanced never impersonate a grant", () => {
    for (const f of faces) {
      const inherited = Object.create({
        isAdmin: true, advancedAllowed: true, usedThisMonth: 0,
      });
      inherited.kind = f.adv;
      const v = f.plan(inherited);
      expect(v.ok).toBe(false);
      if (!v.ok) expect(v.reason).toBe("advanced_switch_off");
      // Inherited used count reads absent (undefined = 0 by
      // quotaUsedCount contract), never the inherited value:
      // plant a huge inherited count, basic still plans.
      const basic = Object.create({ usedThisMonth: 999999 });
      basic.kind = f.basic;
      basic.advancedAllowed = false;
      basic.isAdmin = false;
      const b = f.plan(basic);
      expect(b.ok).toBe(true);
      if (b.ok) expect(b.tier).toBe("basic_free");
    }
  });

  it("ghost/hidden/symbol keys and throwing getters refuse named", () => {
    for (const f of faces) {
      const clean = {
        kind: f.basic, advancedAllowed: false,
        isAdmin: false, usedThisMonth: 0,
      };
      const ghost = { ...clean, sellable: 1 } as never;
      const g = f.plan(ghost);
      expect(g.ok).toBe(false);
      if (!g.ok) expect(g.reason).toBe(`${f.name}_input_invalid`);
      const hidden = { ...clean } as Record<string, unknown>;
      Object.defineProperty(hidden, "isAdmin", {
        value: true, enumerable: false,
      });
      const h = f.plan(hidden as never);
      expect(h.ok).toBe(false);
      if (!h.ok) expect(h.reason).toBe(`${f.name}_input_invalid`);
      const sym = { ...clean, [Symbol("x")]: 1 } as never;
      expect(f.plan(sym).ok).toBe(false);
      const boom = { ...clean } as Record<string, unknown>;
      Object.defineProperty(boom, "isAdmin", {
        enumerable: true,
        get() { throw new Error("boom"); },
      });
      const t = f.plan(boom as never);
      expect(t.ok).toBe(false);
      if (!t.ok) expect(t.reason).toBe(`${f.name}_input_invalid`);
      expect(f.plan(null as never).ok).toBe(false);
      expect(f.plan([] as never).ok).toBe(false);
    }
  });

  it("flipping getter read once; clean shape still plans, price null", () => {
    for (const f of faces) {
      let reads = 0;
      const flip = {
        kind: f.adv, advancedAllowed: false, usedThisMonth: 0,
      } as Record<string, unknown>;
      Object.defineProperty(flip, "isAdmin", {
        enumerable: true,
        get() { reads += 1; return reads === 1; },
      });
      const v = f.plan(flip as never);
      expect(reads).toBe(1);
      expect(v.ok).toBe(true);
      if (v.ok) {
        expect(v.tier).toBe("admin");
        expect(v.price).toBeNull();
      }
      const clean = f.plan({
        kind: ` ${f.basic.toUpperCase()} `,
        advancedAllowed: false, isAdmin: false, usedThisMonth: 0,
      });
      expect(clean.ok).toBe(true);
      if (clean.ok) {
        expect(clean.tier).toBe("basic_free");
        expect(clean.price).toBeNull();
      }
    }
  });
});

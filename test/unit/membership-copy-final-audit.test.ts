import { describe, expect, it } from "vitest";
import { planCopyFinalAudit, evaluateCopyFinalAudit } from "../../src/lib/copy-final-audit-core";
import { planGenerousDecentCopyAudit } from "../../src/lib/generous-decent-copy-audit-core";
import { planFirstComeCareCopyAudit } from "../../src/lib/first-come-care-copy-audit-core";
import { planOldUserLockCopy } from "../../src/lib/old-user-lock-copy-core";
import { planPackagePage } from "../../src/lib/package-page-core";

describe("membership copy final audit 文案核查收尾", () => {
  it("all copy faces aligned, price=null", () => {
    const r = planCopyFinalAudit();
    expect(r.ok).toBe(true);
    expect(r.aligned).toBe(true);
    expect(r.checks.every((c) => c.pass)).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.cost_exposed).toBe(false);
  });
  it("cost leak in any face fails closed", () => {
    const page: any = planPackagePage();
    page.cards[0].badge_zh = "成本几毛";
    const r = evaluateCopyFinalAudit(planGenerousDecentCopyAudit(), planFirstComeCareCopyAudit(), planOldUserLockCopy(), page);
    expect(r.aligned).toBe(false);
    expect(r.checks.find((c) => c.key === "no_cost_leak_any_face")?.pass).toBe(false);
  });
  it("forever promise / purchasable drift fails", () => {
    const old: any = planOldUserLockCopy();
    old.lines[0].text_zh = "终身永远不涨";
    const r = evaluateCopyFinalAudit(planGenerousDecentCopyAudit(), planFirstComeCareCopyAudit(), old, planPackagePage());
    expect(r.aligned).toBe(false);
  });
  it("garbage input throws", () => {
    expect(() => evaluateCopyFinalAudit(null, null, null, null)).toThrow();
  });
});

import { describe, expect, it } from "vitest";
import {
  concentrationCssVars, concentrationLabel, currentConcentrationClaim,
  planCockpitConcentration, validateConcentrationClaim,
} from "../../src/lib/cockpit-concentration-core";

const good = () => ({ ...currentConcentrationClaim() });

describe("cockpit-concentration-core", () => {
  it("当前声明过, CSS 变量与标签", () => {
    expect(validateConcentrationClaim(good()).ok).toBe(true);
    expect(concentrationCssVars(good())).toContain("--cockpit-concentration:100%");
    expect(concentrationCssVars(good())).toContain("alpha:1.0000");
    expect(concentrationLabel(good())).toBe("浓度 100%");
  });
  it("边界与步进档位", () => {
    for (const [concentration, step] of [[5, 5], [50, 10], [37, 1], [100, 10]] as const) {
      expect(validateConcentrationClaim({ ...good(), concentration, step }).ok).toBe(true);
    }
    expect(validateConcentrationClaim({ ...good(), enabled: false, concentration: 0 }).ok).toBe(true);
  });
  it("越界/非整数/非有限/冒充数拒", () => {
    for (const v of [-1, 101, 50.5, NaN, Infinity, "100", true, null]) {
      expect(validateConcentrationClaim({ ...good(), concentration: v }).ok).toBe(false);
    }
  });
  it("enabled 零浓度与 off-step 拒", () => {
    expect(validateConcentrationClaim({ ...good(), concentration: 0 }).defects)
      .toContain("enabled-zero-concentration");
    expect(validateConcentrationClaim({ ...good(), concentration: 37, step: 5 }).defects)
      .toContain("concentration-off-step");
    for (const step of [0, 2, 25, "5", true]) {
      expect(validateConcentrationClaim({ ...good(), step }).ok).toBe(false);
    }
  });
  it("unit/apply_to 白名单与 boolean 严类型", () => {
    for (const unit of ["pct", "", 100]) {
      expect(validateConcentrationClaim({ ...good(), unit }).ok).toBe(false);
    }
    for (const apply_to of ["all", "charts", "panels", "background"]) {
      expect(validateConcentrationClaim({ ...good(), apply_to }).ok).toBe(true);
    }
    for (const apply_to of ["ALL", "everything", ""]) {
      expect(validateConcentrationClaim({ ...good(), apply_to }).ok).toBe(false);
    }
    expect(validateConcentrationClaim({ ...good(), enabled: 1 }).ok).toBe(false);
    expect(validateConcentrationClaim({ ...good(), show_label: "yes" }).ok).toBe(false);
  });
  it("facade/accepted/price 冒充拒", () => {
    expect(validateConcentrationClaim({ ...good(), facade_ready: true }).ok).toBe(false);
    expect(validateConcentrationClaim({ ...good(), accepted: true }).ok).toBe(false);
    expect(validateConcentrationClaim({ ...good(), price: 0 }).ok).toBe(false);
    expect(validateConcentrationClaim({ ...good(), price: "null" }).ok).toBe(false);
  });
  it("缺失/多余/同形字/零宽/全角键拒", () => {
    const missing = good() as Record<string, unknown>;
    delete missing.step;
    expect(validateConcentrationClaim(missing).ok).toBe(false);
    expect(validateConcentrationClaim({ ...good(), extra: 1 }).ok).toBe(false);
    expect(validateConcentrationClaim({ ...good(), "сoncentration": 100 }).ok).toBe(false);
    expect(validateConcentrationClaim({ ...good(), "concen​tration": 100 }).ok).toBe(false);
    expect(validateConcentrationClaim({ ...good(), "ｓtep": 5 }).ok).toBe(false);
    expect(validateConcentrationClaim({ ...good(), "sтep": 5 }).ok).toBe(false);
  });
  it("非对象 fail-closed 与 disabled 空串", () => {
    for (const v of [null, undefined, 42, "x", []]) {
      expect(validateConcentrationClaim(v).ok).toBe(false);
      expect(concentrationCssVars(v)).toBe("");
    }
    const off = { ...good(), enabled: false, concentration: 0 };
    expect(concentrationCssVars(off)).toBe("");
    expect(concentrationLabel(off)).toBe("");
    expect(concentrationLabel({ ...good(), show_label: false })).toBe("");
  });
  it("plan 严格", () => {
    const p = planCockpitConcentration({ concentration: 60, step: 10, applyTo: "charts" });
    expect(p.ok).toBe(true);
    if (p.ok) expect(p.css).toContain("60%");
    expect(planCockpitConcentration({ concentration: 0 }).ok).toBe(false);
    expect(planCockpitConcentration({ concentration: 37, step: 5 }).ok).toBe(false);
    expect(planCockpitConcentration({ applyTo: "ALL" }).ok).toBe(false);
    expect(planCockpitConcentration({ reducedMotion: "yes" as never }).ok).toBe(false);
    expect(planCockpitConcentration({ bogus: 1 } as never).ok).toBe(false);
  });
});

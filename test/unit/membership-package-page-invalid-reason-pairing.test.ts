import { describe, expect, it } from "vitest";
import { planPackagePage } from "../../src/lib/package-page-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";

// 数值配置失效前端: the tier-config client pins the exact
// reason<->Chinese pairing, but the package page only checked
// "non-empty string + some Chinese char" — a tampered
// audit_replay_mismatch could be rendered as 数值配置缺失 and
// mislead the admin about tamper vs missing. Pin exact pairing
// fail-closed; numerics stay admin-settable, price=null.
describe("package page invalid reason pairing (数值配置失效前端)", () => {
  it("genuine invalid page renders its paired Chinese reason", () => {
    const p: any = planPackagePage({ config: null } as any);
    expect(p.config_invalid_reason).toBe("config_missing");
    expect(p.config_invalid_reason_zh).toBe("数值配置缺失");
    expect(client.renderPackagePage(p)).toContain("数值配置缺失");
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });

  it("mismatched / unknown / fake-Chinese reason refuses fail-closed", () => {
    const p: any = planPackagePage({ config: null } as any);
    const swapped = JSON.parse(JSON.stringify(p));
    swapped.config_invalid_reason = "audit_replay_mismatch";
    // zh still says 数值配置缺失: tamper dressed as missing
    expect(() => client.renderPackagePage(swapped)).toThrow();
    const unknown = JSON.parse(JSON.stringify(p));
    unknown.config_invalid_reason = "whatever";
    unknown.config_invalid_reason_zh = "随便一个中文理由";
    expect(() => client.renderPackagePage(unknown)).toThrow();
    const padded = JSON.parse(JSON.stringify(p));
    padded.config_invalid_reason_zh = "数值配置缺失 ";
    expect(() => client.renderPackagePage(padded)).toThrow();
  });
});

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { planCopyFinalAudit } from "../../src/lib/copy-final-audit-core";
import { planFirstComeCareCopyAudit } from "../../src/lib/first-come-care-copy-audit-core";
import { planGenerousDecentCopyAudit } from "../../src/lib/generous-decent-copy-audit-core";
import { planPackageClose } from "../../src/lib/package-close-core";
import { planPackageCopyAcceptance } from "../../src/lib/package-copy-acceptance-core";
import { planPackageTotalAcceptance } from "../../src/lib/package-total-acceptance-core";
// @ts-expect-error plain JS clients, CommonJS export
import copyFinal from "../../public/js/membership-copy-final-audit.js";
// @ts-expect-error plain JS clients, CommonJS export
import firstCome from "../../public/js/membership-first-come-care-copy-audit.js";
// @ts-expect-error plain JS clients, CommonJS export
import generous from "../../public/js/membership-generous-decent-copy-audit.js";
// @ts-expect-error plain JS clients, CommonJS export
import packageClose from "../../public/js/membership-package-close.js";
// @ts-expect-error plain JS clients, CommonJS export
import packageCopy from "../../public/js/membership-package-copy-acceptance.js";
// @ts-expect-error plain JS clients, CommonJS export
import packageTotal from "../../public/js/membership-package-total-acceptance.js";

// Six key-style faces still rendered raw English check keys
// (esc(c.key), snake_case) after the name-style faces were purified.
const faces: Array<[string, string, any, () => any, string]> = [
  ["membership-copy-final-audit", "copy-final-audit", copyFinal, planCopyFinalAudit, "renderCopyFinalAudit"],
  ["membership-first-come-care-copy-audit", "first-come-care-copy-audit", firstCome, planFirstComeCareCopyAudit, "renderFirstComeCareCopyAudit"],
  ["membership-generous-decent-copy-audit", "generous-decent-copy-audit", generous, planGenerousDecentCopyAudit, "renderGenerousDecentCopyAudit"],
  ["membership-package-close", "package-close", packageClose, planPackageClose, "renderPackageClose"],
  ["membership-package-copy-acceptance", "package-copy-acceptance", packageCopy, planPackageCopyAcceptance, "renderPackageCopyAcceptance"],
  ["membership-package-total-acceptance", "package-total-acceptance", packageTotal, planPackageTotalAcceptance, "renderPackageTotalAcceptance"],
];

describe("cockpit key check names zh purification", () => {
  it("every backend check key maps to Chinese, none snake_case", () => {
    for (const [jsName, coreName, client] of faces) {
      const core = readFileSync(`src/lib/${coreName}-core.ts`, "utf8");
      const keys = [...new Set([...core.matchAll(/\{\s*key:\s*"([a-z0-9_]+)"/g)].map((m) => m[1]))];
      expect(keys.length, jsName).toBeGreaterThan(0);
      expect(client.CHECK_ZH, jsName).toBeTruthy();
      for (const k of keys) {
        const zh = client.CHECK_ZH[k];
        expect(zh, `${jsName}:${k}`).toBeTruthy();
        expect(zh, `${jsName}:${k}`).toMatch(/[一-鿿]/);
        expect(zh, `${jsName}:${k}`).not.toMatch(/[a-z]+_[a-z]+/);
      }
    }
  });

  it("rendered rows are Chinese, raw keys never reach users", () => {
    for (const [jsName, , client, plan, render] of faces) {
      const r: any = plan();
      const html: string = client[render](r);
      for (const c of r.checks) {
        expect(html, `${jsName}:${c.key}`).not.toContain(c.key);
        expect(html, `${jsName}:${c.key}`).toContain(client.CHECK_ZH[c.key]);
      }
      const src = readFileSync(`public/js/${jsName}.js`, "utf8");
      expect(src, jsName).not.toContain("esc(c.key)");
      expect(src, jsName).toContain("CHECK_ZH[c.key]");
    }
  });

  it("unknown / reordered check key fails closed, price stays null", () => {
    for (const [jsName, , client, plan, render] of faces) {
      const r: any = plan();
      expect(r.price, jsName).toBeNull();
      const bad: any = JSON.parse(JSON.stringify(r));
      bad.checks[0].key = "unknown_check_key";
      expect(() => client[render](bad), jsName).toThrow();
      const swapped: any = JSON.parse(JSON.stringify(r));
      [swapped.checks[0], swapped.checks[1]] = [swapped.checks[1], swapped.checks[0]];
      expect(() => client[render](swapped), jsName).toThrow();
    }
  });
});

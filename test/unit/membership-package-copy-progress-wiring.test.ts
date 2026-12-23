import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import { planCopyFinalAudit } from "../../src/lib/copy-final-audit-core";
import { planDevelopmentProgress } from "../../src/lib/development-progress-core";
import { planFirstComeCareCopyAudit } from "../../src/lib/first-come-care-copy-audit-core";
import { planGenerousDecentCopyAudit } from "../../src/lib/generous-decent-copy-audit-core";
import { planOldUserLockCopy } from "../../src/lib/old-user-lock-copy-core";
// @ts-expect-error plain JS client
import copyFinalClient from "../../public/js/membership-copy-final-audit.js";
// @ts-expect-error plain JS client
import devProgressClient from "../../public/js/membership-development-progress.js";
// @ts-expect-error plain JS client
import firstComeClient from "../../public/js/membership-first-come-care-copy-audit.js";
// @ts-expect-error plain JS client
import generousClient from "../../public/js/membership-generous-decent-copy-audit.js";
// @ts-expect-error plain JS client
import oldUserClient from "../../public/js/membership-old-user-lock-copy.js";
// @ts-expect-error plain JS client
import progressRecordClient from "../../public/js/membership-progress-record-acceptance.js";

// 套餐文案/进展六面接线: backend+whitelist+section+defer exist,
// but validate/render-only clients never populate their section.
const FACES: Array<[string, string, string]> = [
  ["membership-copy-final-audit.js", "copy_final_audit", "cockpit-membership-copy-final-audit"],
  ["membership-development-progress.js", "development_progress", "cockpit-membership-development-progress"],
  ["membership-first-come-care-copy-audit.js", "first_come_care_copy_audit", "cockpit-membership-first-come-care-copy-audit"],
  ["membership-generous-decent-copy-audit.js", "generous_decent_copy_audit", "cockpit-membership-generous-decent-copy-audit"],
  ["membership-old-user-lock-copy.js", "old_user_lock_copy", "cockpit-membership-old-user-lock-copy"],
  ["membership-progress-record-acceptance.js", "progress_record_acceptance", "cockpit-membership-progress-record-acceptance"],
];

describe("package copy/progress wiring (price=null, not deployed)", () => {
  it("all 6 faces wired: whitelist+backend+mount+section+defer", () => {
    const html = readFileSync("public/index.html", "utf8");
    const backends = [
      "src/lib/cockpit-ui-backends.ts",
      "src/lib/cockpit-ui-backends-batch4.ts",
      "src/lib/cockpit-ui-backends-batch10.ts",
      "src/lib/cockpit-ui-backends-batch11.ts",
    ].map((p) => readFileSync(p, "utf8")).join("\n");
    for (const [file, method, section] of FACES) {
      expect(UI_WHITELIST["membership-switch"], method).toContain(method);
      expect(backends, method).toMatch(new RegExp(`\\b${method}\\s*[:=]`));
      const js = readFileSync(`public/js/${file}`, "utf8");
      expect(js, file).toContain(`method: "${method}"`);
      expect(js, file).toContain("DOMContentLoaded");
      expect(js, file).toContain(section);
      expect(html, section).toContain(`id="${section}"`);
      expect(html, file).toContain(`src="js/${file}" defer`);
    }
  });

  it("mounts render plan payload and fail closed on bad price", async () => {
    const cases: Array<[any, any]> = [
      [copyFinalClient, planCopyFinalAudit()],
      [devProgressClient, planDevelopmentProgress()],
      [firstComeClient, planFirstComeCareCopyAudit()],
      [generousClient, planGenerousDecentCopyAudit()],
      [oldUserClient, planOldUserLockCopy()],
    ];
    for (const [client, plan] of cases) {
      expect(typeof client.mount).toBe("function");
      const el: any = { innerHTML: "" };
      const msg: any = { textContent: "x" };
      const okFetch = async () => ({ ok: true, json: async () => ({ ok: true, result: plan }) });
      await client.mount(el, msg, okFetch);
      expect(el.innerHTML.length).toBeGreaterThan(10);
      expect(msg.textContent).toBe("");
      const el2: any = { innerHTML: "" };
      const msg2: any = { textContent: "" };
      const badFetch = async () => ({
        ok: true,
        json: async () => ({ ok: true, result: { ...plan, price: 1999 } }),
      });
      await client.mount(el2, msg2, badFetch);
      expect(el2.innerHTML).toBe("");
      expect(msg2.textContent).toContain("暂不可用");
    }
    expect(typeof progressRecordClient.mount).toBe("function");
  });
});

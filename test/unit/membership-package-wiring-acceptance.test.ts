import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import { planPackageClose } from "../../src/lib/package-close-core";
import { planPackageCopyAcceptance } from "../../src/lib/package-copy-acceptance-core";
import { planPackageFinalAcceptance } from "../../src/lib/package-final-acceptance-core";
import { planPackageRecord } from "../../src/lib/package-record-core";
import { planPackageTotalAcceptance } from "../../src/lib/package-total-acceptance-core";
// @ts-expect-error plain JS client
import closeClient from "../../public/js/membership-package-close.js";
// @ts-expect-error plain JS client
import copyClient from "../../public/js/membership-package-copy-acceptance.js";
// @ts-expect-error plain JS client
import finalClient from "../../public/js/membership-package-final-acceptance.js";
// @ts-expect-error plain JS client
import recordClient from "../../public/js/membership-package-record.js";
// @ts-expect-error plain JS client
import totalClient from "../../public/js/membership-package-total-acceptance.js";

// 套餐接线验收: every package face must be wired end to end —
// whitelist method + backend handler + frontend mount that
// actually calls the method + homepage section + defer script.
// A face with only validate/render never populates its section.
const FACES: Array<[string, string, string]> = [
  ["membership-package-area.js", "package_area", "cockpit-membership-packages"],
  ["membership-package-page.js", "package_page", "cockpit-membership-package-page"],
  ["membership-package-alignment.js", "package_alignment", "cockpit-membership-package-alignment"],
  ["membership-package-details.js", "package_details", "cockpit-membership-package-details"],
  ["membership-package-revenue-audit.js", "package_revenue_audit", "cockpit-membership-package-revenue-audit"],
  ["membership-package-final-acceptance.js", "package_final_acceptance", "cockpit-membership-package-final-acceptance"],
  ["membership-package-record.js", "package_record", "cockpit-membership-package-record"],
  ["membership-package-copy-acceptance.js", "package_copy_acceptance", "cockpit-membership-package-copy-acceptance"],
  ["membership-package-total-acceptance.js", "package_total_acceptance", "cockpit-membership-package-total-acceptance"],
  ["membership-package-close.js", "package_close", "cockpit-membership-package-close"],
];

describe("package wiring acceptance (price=null, not deployed)", () => {
  it("all 10 package faces wired: whitelist+backend+mount+section+defer", () => {
    const html = readFileSync("public/index.html", "utf8");
    const backends = [
      "src/lib/cockpit-ui-backends.ts",
      "src/lib/cockpit-ui-backends-batch4.ts",
      "src/lib/cockpit-ui-backends-batch10.ts",
    ].map((p) => readFileSync(p, "utf8")).join("\n");
    for (const [file, method, section] of FACES) {
      expect(UI_WHITELIST["membership-switch"], method).toContain(method);
      expect(backends, method).toMatch(new RegExp(`\\b${method}\\s*[:=]`));
      const js = readFileSync(`public/js/${file}`, "utf8");
      expect(js, file).toContain(`method: "${method}"`);
      expect(js.includes("DOMContentLoaded") || js.includes("mount(host"), file).toBe(true);
      expect(js, file).toContain(section);
      expect(html, section).toContain(`id="${section}"`);
      expect(html, file).toContain(`src="js/${file}" defer`);
    }
  });

  it("newly wired mounts render plan payload and fail closed on bad price", async () => {
    const cases: Array<[any, any, string]> = [
      [closeClient, planPackageClose(), "package-close"],
      [copyClient, planPackageCopyAcceptance(), "package-copy-acceptance"],
      [finalClient, planPackageFinalAcceptance(), "package-final-acceptance"],
      [recordClient, planPackageRecord(), "package-record"],
      [totalClient, planPackageTotalAcceptance(), "package-total-acceptance"],
    ];
    for (const [client, plan, cls] of cases) {
      expect(typeof client.mount, cls).toBe("function");
      const el = { innerHTML: "" };
      const msg = { textContent: "x" };
      const okFetch = async () => ({ ok: true, status: 200, json: async () => ({ ok: true, result: plan }) });
      await client.mount(el, msg, okFetch);
      expect(el.innerHTML, cls).toContain(cls);
      expect(msg.textContent, cls).toBe("");
      const el2 = { innerHTML: "" };
      const msg2 = { textContent: "" };
      const badFetch = async () => ({ ok: true, status: 200, json: async () => ({ ok: true, result: { ...plan, price: 1 } }) });
      await client.mount(el2, msg2, badFetch);
      expect(el2.innerHTML, cls).toBe("");
      expect(msg2.textContent, cls).not.toBe("");
    }
  });
});

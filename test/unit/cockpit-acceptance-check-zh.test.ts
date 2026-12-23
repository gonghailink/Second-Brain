import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error plain JS client, CommonJS export
import allDevClose from "../../public/js/all-development-close.js";
// @ts-expect-error plain JS client, CommonJS export
import cockpitAcceptanceClose from "../../public/js/cockpit-acceptance-close.js";
// @ts-expect-error plain JS client, CommonJS export
import closeGrand from "../../public/js/cockpit-close-grand-acceptance.js";
// @ts-expect-error plain JS client, CommonJS export
import closeTotal from "../../public/js/cockpit-close-total-acceptance.js";
// @ts-expect-error plain JS client, CommonJS export
import closingStage from "../../public/js/cockpit-closing-stage-acceptance.js";
// @ts-expect-error plain JS client, CommonJS export
import membershipClose from "../../public/js/membership-close.js";
// @ts-expect-error plain JS client, CommonJS export
import progressRecordAcceptance from "../../public/js/membership-progress-record-acceptance.js";
// @ts-expect-error plain JS client, CommonJS export
import mothershipCloseout from "../../public/js/mothership-acceptance-closeout.js";
// @ts-expect-error plain JS client, CommonJS export
import mothershipClose from "../../public/js/mothership-close.js";
// @ts-expect-error plain JS client, CommonJS export
import mothershipFinal from "../../public/js/mothership-final-acceptance.js";
// @ts-expect-error plain JS client, CommonJS export
import progressAlignment from "../../public/js/progress-alignment-acceptance.js";
// @ts-expect-error plain JS client, CommonJS export
import progressRecord from "../../public/js/progress-record-alignment.js";

// Acceptance faces purified their failure text (bae613ab) but still
// rendered raw English check names (esc(c.name), snake_case) to users.
const faces: Array<[string, string, any]> = [
  ["all-development-close", "all-development-close", allDevClose],
  ["cockpit-acceptance-close", "cockpit-acceptance-close", cockpitAcceptanceClose],
  ["cockpit-close-grand-acceptance", "cockpit-close-grand-acceptance", closeGrand],
  ["cockpit-close-total-acceptance", "cockpit-close-total-acceptance", closeTotal],
  ["cockpit-closing-stage-acceptance", "cockpit-closing-stage-acceptance", closingStage],
  ["membership-close", "membership-close", membershipClose],
  ["membership-progress-record-acceptance", "progress-record-acceptance", progressRecordAcceptance],
  ["mothership-acceptance-closeout", "mothership-acceptance-closeout", mothershipCloseout],
  ["mothership-close", "mothership-close", mothershipClose],
  ["mothership-final-acceptance", "mothership-final-acceptance", mothershipFinal],
  ["progress-alignment-acceptance", "progress-alignment-acceptance", progressAlignment],
  ["progress-record-alignment", "progress-record-alignment", progressRecord],
];

describe("cockpit acceptance check names zh purification", () => {
  it("every backend check name maps to Chinese, none snake_case", () => {
    for (const [jsName, coreName, client] of faces) {
      const core = readFileSync(`src/lib/${coreName}-core.ts`, "utf8");
      const names = [...new Set([...core.matchAll(/name:\s*"([a-z0-9_]+)"/g)].map((m) => m[1]))];
      expect(names.length, jsName).toBeGreaterThan(0);
      expect(client.CHECK_ZH, jsName).toBeTruthy();
      for (const n of names) {
        const zh = client.CHECK_ZH[n];
        expect(zh, `${jsName}:${n}`).toBeTruthy();
        expect(zh, `${jsName}:${n}`).toMatch(/[一-鿿]/);
        expect(zh, `${jsName}:${n}`).not.toMatch(/[a-z]+_[a-z]+/);
      }
    }
  });

  it("no face renders raw c.name; unknown check falls back Chinese", () => {
    for (const [jsName] of faces) {
      const src = readFileSync(`public/js/${jsName}.js`, "utf8");
      expect(src, jsName).not.toContain("esc(c.name)");
      expect(src, jsName).toContain("CHECK_ZH[c.name]");
      expect(src, jsName).toContain("未知核查");
    }
  });
});

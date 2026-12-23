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
import finalAcceptance from "../../public/js/cockpit-final-acceptance.js";
// @ts-expect-error plain JS client, CommonJS export
import finishRecord from "../../public/js/cockpit-finish-record.js";
// @ts-expect-error plain JS client, CommonJS export
import devProgress from "../../public/js/development-progress-record.js";
// @ts-expect-error plain JS client, CommonJS export
import membershipClose from "../../public/js/membership-close.js";
// @ts-expect-error plain JS client, CommonJS export
import regionPricing from "../../public/js/membership-region-pricing.js";
// @ts-expect-error plain JS client, CommonJS export
import storageStickiness from "../../public/js/membership-storage-stickiness.js";
// @ts-expect-error plain JS client, CommonJS export
import mothershipCloseout from "../../public/js/mothership-acceptance-closeout.js";
// @ts-expect-error plain JS client, CommonJS export
import mothershipClose from "../../public/js/mothership-close.js";
// @ts-expect-error plain JS client, CommonJS export
import mothershipFinal from "../../public/js/mothership-final-acceptance.js";
// @ts-expect-error plain JS client, CommonJS export
import mothershipTotal from "../../public/js/mothership-total-acceptance.js";
// @ts-expect-error plain JS client, CommonJS export
import progressAlignment from "../../public/js/progress-alignment-acceptance.js";
// @ts-expect-error plain JS client, CommonJS export
import progressRecord from "../../public/js/progress-record-alignment.js";

// Acceptance/record faces still leaked 契约失败 fail-closed：+
// e.message after panel faces were purified (86b24611).
const faces: Array<[string, any, string]> = [
  ["all-development-close", allDevClose, "bad_all_development_close_response"],
  ["cockpit-acceptance-close", cockpitAcceptanceClose, "bad_cockpit_acceptance_close_response"],
  ["cockpit-close-grand-acceptance", closeGrand, "bad_cockpit_close_grand_acceptance_response"],
  ["cockpit-close-total-acceptance", closeTotal, "bad_cockpit_close_total_acceptance_response"],
  ["cockpit-closing-stage-acceptance", closingStage, "bad_cockpit_closing_stage_acceptance_response"],
  ["cockpit-final-acceptance", finalAcceptance, "bad_cockpit_final_acceptance_response"],
  ["cockpit-finish-record", finishRecord, "bad_cockpit_finish_record_response"],
  ["development-progress-record", devProgress, "bad_development_progress_record_response"],
  ["membership-close", membershipClose, "bad_membership_close_response"],
  ["membership-region-pricing", regionPricing, "bad_region_pricing_response"],
  ["membership-storage-stickiness", storageStickiness, "bad_storage_stickiness_response"],
  ["mothership-acceptance-closeout", mothershipCloseout, "bad_mothership_acceptance_closeout_response"],
  ["mothership-close", mothershipClose, "bad_mothership_close_response"],
  ["mothership-final-acceptance", mothershipFinal, "bad_mothership_final_acceptance_response"],
  ["mothership-total-acceptance", mothershipTotal, "bad_mothership_total_acceptance_response"],
  ["progress-alignment-acceptance", progressAlignment, "bad_progress_alignment_acceptance_response"],
  ["progress-record-alignment", progressRecord, "bad_progress_record_alignment_response"],
];

describe("cockpit acceptance faces zh error purification", () => {
  it("every face exposes zhError purifying internal codes", () => {
    for (const [name, client, code] of faces) {
      expect(typeof client.zhError, name).toBe("function");
      expect(client.zhError(new Error(code)), name).toContain("已拦截");
      expect(client.zhError(new Error("Failed to fetch")), name)
        .toContain("网络或服务异常");
      expect(client.zhError(new Error("BLOCKED_CODE 保留期内不可重复申请")), name)
        .toBe("保留期内不可重复申请");
      expect(client.zhError(new Error("invalid_input")), name).toContain("已拦截");
    }
  });

  it("no face renders fail-closed / 契约失败 / raw e.message to user", () => {
    for (const [name] of faces) {
      const src = readFileSync(`public/js/${name}.js`, "utf8");
      const rendered = src.split("\n").filter((l) =>
        /innerHTML|textContent/.test(l) && !/^\s*\/\//.test(l));
      for (const line of rendered) {
        expect(line, `${name}: ${line}`).not.toMatch(/fail-closed|契约失败/);
        expect(line, `${name}: ${line}`).not.toMatch(/\+\s*e\.message/);
      }
      expect(src, name).toContain("已拦截显示");
    }
  });
});

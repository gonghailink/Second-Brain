import { describe, expect, it } from "vitest";
import { planAllDevelopmentClose } from "../../src/lib/all-development-close-core";
import { planCockpitAcceptanceClose } from "../../src/lib/cockpit-acceptance-close-core";
import { planCockpitCloseTotalAcceptance } from "../../src/lib/cockpit-close-total-acceptance-core";
import { planCockpitClosingStageAcceptance } from "../../src/lib/cockpit-closing-stage-acceptance-core";
import { planMembershipClose } from "../../src/lib/membership-close-core";
import { planProgressRecordAcceptance } from "../../src/lib/progress-record-acceptance-core";
import { planMothershipAcceptanceCloseout } from "../../src/lib/mothership-acceptance-closeout-core";
import { planMothershipClose } from "../../src/lib/mothership-close-core";
import { planMothershipFinalAcceptance } from "../../src/lib/mothership-final-acceptance-core";
import { planProgressAlignmentAcceptance } from "../../src/lib/progress-alignment-acceptance-core";
import { planProgressRecordAlignment } from "../../src/lib/progress-record-alignment-core";
import { UI_COLUMNS, UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS clients
import allDevClose from "../../public/js/all-development-close.js";
// @ts-expect-error plain JS clients
import cockpitAccClose from "../../public/js/cockpit-acceptance-close.js";
// @ts-expect-error plain JS clients
import cockpitCloseTotal from "../../public/js/cockpit-close-total-acceptance.js";
// @ts-expect-error plain JS clients
import cockpitClosing from "../../public/js/cockpit-closing-stage-acceptance.js";
// @ts-expect-error plain JS clients
import membershipClose from "../../public/js/membership-close.js";
// @ts-expect-error plain JS clients
import progressRecordAcc from "../../public/js/membership-progress-record-acceptance.js";
// @ts-expect-error plain JS clients
import mothershipCloseout from "../../public/js/mothership-acceptance-closeout.js";
// @ts-expect-error plain JS clients
import mothershipClose from "../../public/js/mothership-close.js";
// @ts-expect-error plain JS clients
import mothershipFinal from "../../public/js/mothership-final-acceptance.js";
// @ts-expect-error plain JS clients
import progressAlignAcc from "../../public/js/progress-alignment-acceptance.js";
// @ts-expect-error plain JS clients
import progressRecordAlign from "../../public/js/progress-record-alignment.js";

const fullBackends = () =>
  Object.fromEntries(
    UI_COLUMNS.map((c) => [
      c,
      Object.fromEntries(UI_WHITELIST[c].map((m) => [m, async () => ({})])),
    ]),
  ) as never;

// Remaining count-only faces: CHECK_ZH Chinese rendering exists but
// validate only counted checks.length>=N + pass, so filler / renamed /
// reordered checks passed and rendered as unknown. Pin exact order.
const faces: Array<[string, any, () => any, string]> = [
  ["all-development-close", allDevClose, () => planAllDevelopmentClose(fullBackends()), "renderAllDevelopmentClose"],
  ["cockpit-acceptance-close", cockpitAccClose, () => planCockpitAcceptanceClose(fullBackends()), "renderCockpitAcceptanceClose"],
  ["cockpit-close-total-acceptance", cockpitCloseTotal, () => planCockpitCloseTotalAcceptance(fullBackends()), "renderCockpitCloseTotalAcceptance"],
  ["cockpit-closing-stage-acceptance", cockpitClosing, () => planCockpitClosingStageAcceptance(fullBackends()), "renderCockpitClosingStageAcceptance"],
  ["membership-close", membershipClose, () => planMembershipClose(fullBackends()), "renderMembershipClose"],
  ["membership-progress-record-acceptance", progressRecordAcc, () => planProgressRecordAcceptance(fullBackends()), "renderProgressRecordAcceptance"],
  ["mothership-acceptance-closeout", mothershipCloseout, () => planMothershipAcceptanceCloseout(fullBackends()), "renderMothershipAcceptanceCloseout"],
  ["mothership-close", mothershipClose, () => planMothershipClose(fullBackends()), "renderMothershipClose"],
  ["mothership-final-acceptance", mothershipFinal, () => planMothershipFinalAcceptance(fullBackends()), "renderMothershipFinalAcceptance"],
  ["progress-alignment-acceptance", progressAlignAcc, () => planProgressAlignmentAcceptance(fullBackends()), "renderProgressAlignmentAcceptance"],
  ["progress-record-alignment", progressRecordAlign, () => planProgressRecordAlignment(fullBackends()), "renderProgressRecordAlignment"],
];

describe("cockpit count faces exact order + Chinese check names", () => {
  it("CHECK_ORDER equals backend check names, all mapped to Chinese", () => {
    for (const [name, client, plan] of faces) {
      const r: any = plan();
      expect(r.price, name).toBeNull();
      expect(client.CHECK_ORDER, name).toEqual(r.checks.map((c: any) => c.name));
      for (const c of r.checks) {
        const zh = client.CHECK_ZH?.[c.name];
        expect(zh, `${name}:${c.name}`).toBeTruthy();
        expect(zh, `${name}:${c.name}`).toMatch(/[一-鿿]/);
        expect(zh, `${name}:${c.name}`).not.toMatch(/[a-z]+_[a-z]+/);
      }
    }
  });

  it("rendered rows are Chinese, raw check names never reach users", () => {
    for (const [name, client, plan, render] of faces) {
      const r: any = plan();
      const html: string = client[render](r);
      for (const c of r.checks) {
        expect(html, `${name}:${c.name}`).not.toContain(c.name);
        expect(html, `${name}:${c.name}`).toContain(client.CHECK_ZH[c.name]);
      }
    }
  });

  it("filler / renamed / reordered checks fail closed", () => {
    for (const [name, client, plan, render] of faces) {
      const r: any = plan();
      const filler: any = JSON.parse(JSON.stringify(r));
      filler.checks.push({ name: "filler_check", pass: true });
      expect(() => client[render](filler), name).toThrow();
      const renamed: any = JSON.parse(JSON.stringify(r));
      renamed.checks[0].name = "unknown_check_name";
      expect(() => client[render](renamed), name).toThrow();
      const swapped: any = JSON.parse(JSON.stringify(r));
      [swapped.checks[0], swapped.checks[1]] = [swapped.checks[1], swapped.checks[0]];
      expect(() => client[render](swapped), name).toThrow();
    }
  });
});

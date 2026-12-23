import { describe, expect, it } from "vitest";
import { planCockpitFinalAcceptance } from "../../src/lib/cockpit-final-acceptance-core";
import { planCockpitFinishRecord } from "../../src/lib/cockpit-finish-record-core";
import { planCockpitMembershipFinalAcceptance } from "../../src/lib/cockpit-membership-final-acceptance-core";
import { planMembershipCockpitCloseCheck } from "../../src/lib/membership-cockpit-close-check-core";
import { planPackageAlignment } from "../../src/lib/package-alignment-core";
import { planPackageFinalAcceptance } from "../../src/lib/package-final-acceptance-core";
import { UI_COLUMNS, UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS clients
import cockpitFinal from "../../public/js/cockpit-final-acceptance.js";
// @ts-expect-error plain JS clients
import cockpitFinish from "../../public/js/cockpit-finish-record.js";
// @ts-expect-error plain JS clients
import cockpitMembershipFinal from "../../public/js/cockpit-membership-final-acceptance.js";
// @ts-expect-error plain JS clients
import membershipCockpitClose from "../../public/js/membership-cockpit-close-check.js";
// @ts-expect-error plain JS clients
import packageAlignment from "../../public/js/membership-package-alignment.js";
// @ts-expect-error plain JS clients
import packageFinal from "../../public/js/membership-package-final-acceptance.js";

const fullBackends = () =>
  Object.fromEntries(
    UI_COLUMNS.map((c) => [
      c,
      Object.fromEntries(UI_WHITELIST[c].map((m) => [m, async () => ({})])),
    ]),
  ) as never;

// Six count-only faces validated checks by count>=N + pass only:
// filler / renamed / reordered checks passed, and no Chinese check
// names were rendered. Pin exact order + Chinese rendering.
const faces: Array<[string, any, () => any, string]> = [
  ["cockpit-final-acceptance", cockpitFinal, () => planCockpitFinalAcceptance(fullBackends()), "renderCockpitFinalAcceptance"],
  ["cockpit-finish-record", cockpitFinish, () => planCockpitFinishRecord(fullBackends()), "renderCockpitFinishRecord"],
  ["cockpit-membership-final-acceptance", cockpitMembershipFinal, () => planCockpitMembershipFinalAcceptance(fullBackends()), "renderCockpitMembershipFinalAcceptance"],
  ["membership-cockpit-close-check", membershipCockpitClose, () => planMembershipCockpitCloseCheck(fullBackends()), "renderMembershipCockpitCloseCheck"],
  ["membership-package-alignment", packageAlignment, () => planPackageAlignment(), "renderPackageAlignment"],
  ["membership-package-final-acceptance", packageFinal, () => planPackageFinalAcceptance(), "renderPackageFinalAcceptance"],
];

describe("cockpit count-only check names zh + exact order", () => {
  it("every backend check name maps to Chinese in exact order", () => {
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

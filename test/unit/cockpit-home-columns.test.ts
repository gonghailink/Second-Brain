import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// 线图/套餐容器迁出 ledger 抽屉到驾驶舱主页 + 栏目图标入口。
const html = readFileSync("public/index.html", "utf8");
const homeStart = html.indexOf('id="screen-home"');
const ledgerStart = html.indexOf('id="ledger-sheet"');

describe("cockpit home columns", () => {
  it("chart and package containers live on home, not in the ledger drawer", () => {
    expect(homeStart).toBeGreaterThan(-1);
    expect(ledgerStart).toBeGreaterThan(homeStart);
    for (const id of [
      'id="cockpit-chart-switch"',
      'id="cockpit-membership-packages"',
      'id="cockpit-membership-packages-msg"',
    ]) {
      const at = html.indexOf(id);
      expect(at, id).toBeGreaterThan(homeStart);
      expect(at, id).toBeLessThan(ledgerStart);
      expect(html.split(id).length - 1, id).toBe(1);
    }
  });

  it("column icon entries scroll to each home section", () => {
    expect(html).toContain('id="cockpit-column-entries"');
    expect(html).toContain('data-column-entry="chart"');
    expect(html).toContain('data-column-entry="membership"');
    expect(html).toContain("ti ti-chart-line");
    expect(html).toContain("ti ti-crown");
    expect(html).toContain("getElementById('cockpit-chart-section')");
    expect(html).toContain(
      "getElementById('cockpit-membership-packages-wrap')",
    );
    expect(html).toContain('id="cockpit-chart-section"');
  });

  it("client scripts still wired for auto-mount by container id", () => {
    expect(html).toContain('src="js/chart-switch-client.js"');
    expect(html).toContain('src="js/membership-package-area.js"');
  });
});

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// 图标列补齐 20 栏目入口: registry must match backend UI_WHITELIST
// columns exactly (no drift), wired columns scroll to their home
// section, unwired columns honestly say the panel face is pending.
const apiCore = readFileSync("src/lib/cockpit-ui-api-core.ts", "utf8");
const whitelistBlock = apiCore.slice(
  apiCore.indexOf("UI_WHITELIST"),
  apiCore.indexOf("UI_COLUMNS"),
);
const backendColumns = [...whitelistBlock.matchAll(/"([a-z-]+)": \[/g)]
  .map((m) => m[1])
  .sort();

const src = readFileSync("public/js/cockpit-columns.js", "utf8");
const sandbox: Record<string, unknown> = { console };
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(src, sandbox);
const columns = (sandbox as any).CockpitColumns;

const html = readFileSync("public/index.html", "utf8");

describe("cockpit column icon entries (20 columns)", () => {
  it("registry covers exactly the 20 backend columns", () => {
    expect(backendColumns.length).toBe(20);
    const ids = columns.COLUMNS.map((c: any) => c.id).sort();
    expect(ids).toEqual(backendColumns);
    for (const c of columns.COLUMNS) {
      expect(c.label.length, c.id).toBeGreaterThan(0);
      expect(c.icon, c.id).toMatch(/^ti-[a-z0-9-]+$/);
    }
  });

  it("wired columns scroll, unwired honestly pending", () => {
    expect(columns.entryPlan("chart")).toEqual({
      action: "scroll",
      target: "cockpit-chart-section",
    });
    expect(columns.entryPlan("membership-switch")).toEqual({
      action: "scroll",
      target: "cockpit-membership-packages-wrap",
    });
    expect(columns.entryPlan("backup")).toEqual({
      action: "scroll",
      target: "cockpit-backup-wrap",
    });
    // All 20 columns wired (health last): every entry scrolls.
    for (const c of columns.COLUMNS) {
      expect(columns.entryPlan(c.id).action, c.id).toBe("scroll");
    }
    expect(columns.entryPlan("health")).toEqual({
      action: "scroll",
      target: "cockpit-health-wrap",
    });
    expect(columns.entryPlan("nope")).toBeNull();
  });

  it("html wires the module and a status line", () => {
    expect(html).toContain('src="js/cockpit-columns.js"');
    expect(html).toContain('id="cockpit-column-msg"');
    expect(html).toContain('id="cockpit-column-entries"');
  });
});

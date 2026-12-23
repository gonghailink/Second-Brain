import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Load shipped home.js exactly as served, in a sandbox.
function loadHome() {
  const src = readFileSync("public/js/home.js", "utf8");
  const fn = new Function(
    "getLocale",
    "t",
    src + "\nreturn { detectHomeMode, detectHomeOperate, runHomeOperate };",
  );
  return fn(() => "zh", (k: string) => k) as any;
}

describe("one-box operate intent (shipped home.js)", () => {
  it("Chinese operate commands parse to whitelisted actions", () => {
    const h = loadHome();
    expect(h.detectHomeMode("打开线图")).toBe("operate");
    expect(h.detectHomeOperate("打开线图")).toEqual({
      action: "scroll", target: "cockpit-chart-section", label: "线图",
    });
    expect(h.detectHomeOperate("看看会员套餐")?.target).toBe("cockpit-membership-packages-wrap");
    expect(h.detectHomeOperate("打开我的订单")?.target).toBe("cockpit-membership-orders");
    expect(h.detectHomeOperate("切到柱状图")).toEqual({
      action: "chart", chart: "bar", label: "柱状",
    });
    expect(h.detectHomeOperate("换成八维雷达")?.chart).toBe("bazi_radar");
    expect(h.detectHomeOperate("open membership")?.target).toBe("cockpit-membership-packages-wrap");
  });

  it("questions and capture verbs still win over operate words", () => {
    const h = loadHome();
    expect(h.detectHomeMode("打开线图吗")).toBe("ask");
    expect(h.detectHomeMode("线图怎么打开")).toBe("ask");
    expect(h.detectHomeMode("记住打开线图")).toBe("remember");
    expect(h.detectHomeMode("我昨天记了什么")).toBe("ask");
    expect(h.detectHomeMode("记住明天开会")).toBe("remember");
  });

  it("dangerous or unknown operations never parse as operate", () => {
    const h = loadHome();
    for (const s of ["删除这条记忆", "帮我下单会员套餐", "取消我的订单", "关闭会员功能", "打开保险箱", "切到火箭图"]) {
      expect(h.detectHomeOperate(s), s).toBeNull();
      expect(h.detectHomeMode(s), s).not.toBe("operate");
    }
  });

  it("runHomeOperate scrolls/clicks real elements, fail-closed when missing", () => {
    const h = loadHome();
    const calls: string[] = [];
    const doc = {
      getElementById: (id: string) =>
        id === "cockpit-chart-section"
          ? { scrollIntoView: () => calls.push("scroll:" + id) }
          : null,
      querySelector: (sel: string) =>
        sel === '[data-chart="bar"]' ? { click: () => calls.push("click:bar") } : null,
    };
    expect(h.runHomeOperate(h.detectHomeOperate("打开线图"), doc)).toBe(true);
    expect(h.runHomeOperate(h.detectHomeOperate("切到柱状图"), doc)).toBe(true);
    expect(calls).toEqual(["scroll:cockpit-chart-section", "click:bar"]);
    expect(h.runHomeOperate(h.detectHomeOperate("打开我的订单"), doc)).toBe(false);
    expect(h.runHomeOperate(null, doc)).toBe(false);
  });

  it("chart buttons carry data-chart and i18n has willOperate", () => {
    expect(readFileSync("public/js/chart-switch-client.js", "utf8")).toContain("data-chart");
    const i18n = readFileSync("public/js/i18n.js", "utf8");
    expect(i18n).toContain("willOperate: 'will operate'");
    expect(i18n).toContain('"willOperate":"将为你操作"');
    const home = readFileSync("public/js/home.js", "utf8");
    expect(home).toContain("home.willOperate");
    expect(home).toContain("runHomeOperate");
  });
});

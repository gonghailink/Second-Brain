import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

// 会员芯片墙重复+大批加载失败兜底钉 (视觉验收 2026-12-23):
// 芯片墙只许一面、芯片不重复; >=3 子面同败收起为一条汇总+重试,
// 不刷屏。price=null/未部署不在本测范围。
const require = createRequire(import.meta.url);
const fb = require("../../public/js/membership-load-fallback.js");
const html = readFileSync("public/index.html", "utf8");

describe("membership load fallback", () => {
  it("failure text detection, normal content untouched", () => {
    expect(fb.isFailureText("套餐区加载失败，已拦截显示")).toBe(true);
    expect(fb.isFailureText("暂时不可用")).toBe(true);
    expect(fb.isFailureText("会员总览：已开通 0/13")).toBe(false);
    expect(fb.isFailureText("")).toBe(false);
    expect(fb.isFailureText(null)).toBe(false);
  });

  it("dedupeHrefs keeps first occurrence order", () => {
    expect(fb.dedupeHrefs(["#a", "#b", "#a", "#c", "#b"])).toEqual(["#a", "#b", "#c"]);
    expect(fb.dedupeHrefs([])).toEqual([]);
  });

  it("collapse only at >=3 simultaneous failures", () => {
    expect(fb.shouldCollapse(0)).toBe(false);
    expect(fb.shouldCollapse(2)).toBe(false);
    expect(fb.shouldCollapse(3)).toBe(true);
    expect(fb.shouldCollapse(63)).toBe(true);
  });

  it("index has exactly one chip wall and fallback script once with defer", () => {
    expect(html.split('class="cockpit-package-nav"').length - 1).toBe(1);
    expect(html.split('id="cockpit-membership-package-nav"').length - 1).toBe(1);
    const tags = html.match(/<script[^>]*src="js\/membership-load-fallback\.js"[^>]*>/g) || [];
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain("defer");
  });

  it("nav chips have no duplicate hrefs in markup", () => {
    const nav = html.slice(
      html.indexOf('id="cockpit-membership-package-nav"'),
      html.indexOf('id="cockpit-membership-packages"'),
    );
    const hrefs = [...nav.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
    expect(hrefs.length).toBeGreaterThanOrEqual(15);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});

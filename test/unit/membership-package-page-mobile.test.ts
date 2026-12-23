import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// 套餐页移动端核查钉: 三卡手机单列堆叠不横溢、CTA触控44px、
// 导航芯片横滑不占满屏。只钉CSS契约,不冒充真机验收。price=null不变。
const css = readFileSync("public/css/main.css", "utf8");
const js = readFileSync("public/js/membership-package-page.js", "utf8");
function mobileBlock(): string {
  const i = css.lastIndexOf("@media (max-width: 640px)");
  expect(i).toBeGreaterThan(-1);
  return css.slice(i);
}
describe("package page mobile", () => {
  it("cards have base layout (grid, border, no fixed width)", () => {
    expect(css).toContain(".package-page{");
    expect(css).toContain(".package-card{");
    expect(css).toContain("min-width:0");
    expect(css).not.toMatch(/\.package-card\{[^}]*width:\d+px/);
  });
  it("mobile stacks cards single column, CTA 44px full width", () => {
    const b = mobileBlock();
    expect(b).toContain(".package-page{grid-template-columns:1fr}");
    expect(b).toContain(".package-card button{");
    expect(b).toContain("min-height:44px");
    expect(b).toContain("width:100%");
  });
  it("mobile checklist wraps and nav scrolls horizontally", () => {
    const b = mobileBlock();
    expect(b).toContain(".package-card li{overflow-wrap:anywhere}");
    expect(b).toContain(".cockpit-package-nav{flex-wrap:nowrap;overflow-x:auto;");
  });
  it("render still fail-closed price=null disabled CTA", () => {
    expect(js).toContain("r.price !== null");
    expect(js).toContain("<button disabled aria-label=");
  });
});

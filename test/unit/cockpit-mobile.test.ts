import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// 驾驶舱移动端适配钉: 手机上20栏目不横溢、触控目标够大、
// 不禁缩放(无障碍)。只钉CSS/HTML契约,不冒充真机验收。
const html = readFileSync("public/index.html", "utf8");
const css = readFileSync("public/css/main.css", "utf8");

function mobileBlock(): string {
  const i = css.indexOf("@media (max-width: 640px)");
  expect(i, "mobile breakpoint").toBeGreaterThan(-1);
  // Block runs to end of file (appended last, wins cascade).
  return css.slice(i);
}

describe("cockpit mobile adaptation", () => {
  it("viewport fits device and does not forbid zoom", () => {
    const m = html.match(/<meta name="viewport" content="([^"]+)"/);
    expect(m).toBeTruthy();
    expect(m![1]).toContain("width=device-width");
    expect(m![1]).not.toContain("user-scalable=no");
    expect(m![1]).not.toContain("maximum-scale");
  });

  it("column entries become a touch grid on mobile", () => {
    const b = mobileBlock();
    expect(b).toContain(".cockpit-column-entries{");
    expect(b).toContain("grid-template-columns:repeat(4,1fr)");
    expect(b).toContain(".cockpit-column-entry{");
    expect(b).toContain("min-height:44px");
  });

  it("home sections shrink padding and never overflow sideways", () => {
    const b = mobileBlock();
    expect(b).toContain(".cockpit-home-section{");
    expect(b).toContain("padding:10px");
    expect(b).toContain("overflow-wrap:anywhere");
    expect(b).toContain(".cockpit-home-section svg");
    expect(b).toContain("max-width:100%");
    expect(b).toContain(".cockpit-home-section table");
    expect(b).toContain("overflow-x:auto");
  });

  it("small cockpit buttons get 44px touch targets on mobile", () => {
    const b = mobileBlock();
    expect(b).toContain(".cockpit-sound-toggle");
    expect(b).toContain(".cockpit-voice-btn");
    expect(b).toContain("min-height:44px");
  });

  it("nebula fallback overlay flows in place on mobile, never covers below", () => {
    const i = css.indexOf("@media (max-width:767px)");
    expect(i).toBeGreaterThan(-1);
    const b = css.slice(i, i + 4000);
    expect(b).toContain("canvas.cockpit-nebula-fallback{position:relative!important");
    expect(b).toContain("height:min(52dvh,340px)");
    expect(b).toContain(".cockpit-nebula-fallback-label{position:relative!important");
    expect(b).toContain(".cockpit-home-section[data-nebula-fallback]{overflow:hidden");
  });
});

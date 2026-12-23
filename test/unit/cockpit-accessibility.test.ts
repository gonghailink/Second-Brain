import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// 驾驶舱无障碍钉: 结果消息读屏播报、键盘焦点可见、
// 减少动态时不平滑滚动。只钉HTML/CSS/JS契约,不冒充读屏真机验收。
const html = readFileSync("public/index.html", "utf8");
const css = readFileSync("public/css/main.css", "utf8");
const columns = readFileSync("public/js/cockpit-columns.js", "utf8");

describe("cockpit accessibility", () => {
  it("every cockpit result message is a polite live region", () => {
    const msgs = html.match(/<p class="digest-note" id="cockpit-[^"]+-msg"[^>]*>/g) ?? [];
    expect(msgs.length).toBeGreaterThanOrEqual(25);
    for (const m of msgs) {
      expect(m, m).toContain('role="status"');
      expect(m, m).toContain('aria-live="polite"');
    }
  });

  it("cockpit interactive controls show a keyboard focus ring", () => {
    const i = css.indexOf(".cockpit-column-entry:focus-visible");
    expect(i, "focus-visible block").toBeGreaterThan(-1);
    const block = css.slice(i, i + 600);
    expect(block).toContain(".cockpit-home-section button:focus-visible");
    expect(block).toContain(".cockpit-home-section select:focus-visible");
    expect(block).toContain(".cockpit-home-section input:focus-visible");
    expect(block).toContain("outline:2px solid");
    expect(block).toContain("outline-offset:2px");
  });

  it("column scroll honours prefers-reduced-motion", () => {
    expect(columns).toContain("prefers-reduced-motion: reduce");
    expect(columns).toContain("matchMedia");
    expect(columns).not.toContain("scrollIntoView({ behavior: 'smooth' })");
  });

  it("decorative column icons are hidden from assistive tech", () => {
    expect(columns).toContain("icon.setAttribute('aria-hidden', 'true')");
  });
});

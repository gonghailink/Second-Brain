import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";

// 驾驶舱离线缓存钉: SW 按既有设计不缓存(防部署后旧壳),离线时驾驶舱
// 必须诚实明示断网、数据可能不是最新,不冒充实时。只钉契约,不冒充真机验收。
const html = readFileSync("public/index.html", "utf8");
const css = readFileSync("public/css/main.css", "utf8");
const sw = readFileSync("public/sw.js", "utf8");
const js = existsSync("public/js/cockpit-offline.js")
  ? readFileSync("public/js/cockpit-offline.js", "utf8")
  : "";

describe("cockpit offline", () => {
  it("service worker keeps the no-cache design (no fetch handler, no CacheStorage)", () => {
    expect(sw).not.toMatch(/addEventListener\(\s*["']fetch["']/);
    expect(sw).not.toContain("caches.");
  });

  it("offline banner exists, starts hidden, and is announced politely", () => {
    const m = html.match(/<div[^>]*id="cockpit-offline"[^>]*>/);
    expect(m, "banner").not.toBeNull();
    expect(m![0]).toContain("hidden");
    expect(m![0]).toContain('role="status"');
    expect(m![0]).toContain('aria-live="polite"');
    expect(html).toContain("Offline");
    expect(html).toContain("may not be up to date");
  });

  it("offline script is loaded deferred exactly once", () => {
    expect(html.split('src="js/cockpit-offline.js"').length - 1).toBe(1);
    expect(html).toContain('<script src="js/cockpit-offline.js" defer></script>');
  });

  it("script tracks real connectivity, never caches or polls", () => {
    expect(js).toContain("navigator.onLine");
    expect(js).toContain('"offline"');
    expect(js).toContain('"online"');
    expect(js).not.toContain("caches.");
    expect(js).not.toContain("setInterval");
    expect(js).not.toContain("localStorage");
  });

  it("banner docks above bottom buttons and never covers the title", () => {
    expect(css).toContain(".cockpit-offline-banner{position:fixed");
    // CSS fallback clears two wrapped 44px rows + 8px gap + 12px air:
    // desktop anchor 14 -> 122, mobile anchor 76 -> 184.
    expect(css).toContain("bottom:calc(122px + env(safe-area-inset-bottom))");
    expect(css).toContain("bottom:calc(184px + env(safe-area-inset-bottom))");
    expect(14 + 44 * 2 + 8 + 12).toBe(122);
    expect(76 + 44 * 2 + 8 + 12).toBe(184);
    expect(css).toContain("pointer-events:none");
    expect(js).toContain('banner.dataset.placement = "bottom_above_buttons"');
    expect(js).toContain('banner.dataset.titleClear = "true"');
  });

  it("banner measures the real button row so wrapping never presses buttons", () => {
    // Fixed offsets sink into the row when it wraps; JS must dock
    // 12px above the measured row top and re-dock on resize.
    expect(js).toContain('document.querySelector(".cockpit-panel-buttons")');
    expect(js).toContain("getBoundingClientRect()");
    expect(js).toContain("window.innerHeight - rect.top + gap");
    expect(js).toContain('banner.dataset.buttonsClear = "true"');
    expect(js).toContain('window.addEventListener("resize", dock)');
    expect(js).toContain('window.addEventListener("orientationchange", dock)');
    // Banner stays under the z70 button row and click-transparent.
    expect(css).toMatch(/\.cockpit-offline-banner\{[^}]*z-index:65/);
  });

  it("banner styling uses theme vars and hidden really hides", () => {
    const i = css.indexOf(".cockpit-offline-banner");
    expect(i).toBeGreaterThan(-1);
    const block = css.slice(i, css.indexOf("}", i));
    expect(block).toContain("var(--");
    expect(block).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).toContain(".cockpit-offline-banner[hidden]");
  });
});

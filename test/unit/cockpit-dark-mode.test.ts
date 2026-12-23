import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";

// 驾驶舱深色模式钉: 主题变量双套齐、原生控件跟随 color-scheme、
// 首屏不闪白、驾驶舱面不硬编码颜色。只钉契约,不冒充真机验收。
const html = readFileSync("public/index.html", "utf8");
const css = readFileSync("public/css/main.css", "utf8");

function block(selector: string): string {
  const i = css.indexOf(selector);
  expect(i, selector).toBeGreaterThan(-1);
  return css.slice(i, css.indexOf("}", i));
}

describe("cockpit dark mode", () => {
  it("native controls follow the theme via color-scheme", () => {
    expect(block(":root {")).toContain("color-scheme: light");
    expect(block("html[data-theme='dark'] {")).toContain("color-scheme: dark");
  });

  it("vars the cockpit faces use are defined in both themes", () => {
    const light = block(":root {");
    const dark = block("html[data-theme='dark'] {");
    for (const v of ["--bg", "--border", "--text-primary", "--text-secondary", "--accent-ink", "--danger"]) {
      expect(light, `light ${v}`).toContain(`${v}:`);
      expect(dark, `dark ${v}`).toContain(`${v}:`);
    }
  });

  it("theme is applied before first paint (no white flash in dark)", () => {
    const head = html.slice(0, html.indexOf("</head>"));
    const init = head.indexOf("sb_theme");
    expect(init, "early theme init in head").toBeGreaterThan(-1);
    expect(init).toBeLessThan(head.indexOf('href="css/main.css"'));
    expect(head).toContain("prefers-color-scheme: dark");
    expect(head).toContain("data-theme");
  });

  it("cockpit CSS carries no hardcoded colour outside var() fallbacks", () => {
    const lines = css.split("\n").filter((l) => l.includes(".cockpit-"));
    expect(lines.length).toBeGreaterThan(10);
    for (const l of lines) {
      const stripped = l.replace(/var\(--[\w-]+,\s*#[0-9a-fA-F]{3,8}\)/g, "");
      expect(stripped, l).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    }
    expect(css).toContain(".cockpit-voice-btn.is-listening{border-color:var(--danger);color:var(--danger)}");
  });

  it("cockpit JS renders no hardcoded hex colours", () => {
    const files = readdirSync("public/js").filter((f) => f.startsWith("cockpit-") && f.endsWith(".js"));
    expect(files.length).toBeGreaterThanOrEqual(20);
    for (const f of files) {
      const src = readFileSync(`public/js/${f}`, "utf8");
      expect(src, f).not.toMatch(/#[0-9a-fA-F]{6}\b/);
    }
  });
});

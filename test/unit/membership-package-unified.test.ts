import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";

// 驾驶舱套餐区统一核查钉: 会员套餐 section 内子面不许漂移——
// 每子面恰一处 div+h4标题+aria-live msg, 顶部导航芯片与子面
// 一一对应(锚点可达), membership 脚本恰引用一次 defer 且存在,
// 无子面逃出套餐 section。price=null/未部署不在本测范围。
const html = readFileSync("public/index.html", "utf8");
const css = readFileSync("public/css/main.css", "utf8");

const start = html.indexOf('id="cockpit-membership-packages-wrap"');
const end = html.indexOf('id="cockpit-brain-wrap"');
const wrap = html.slice(start, end);

const divIds = [...wrap.matchAll(/<div id="(cockpit-membership-[^"]+)"><\/div>/g)].map((m) => m[1]);

describe("cockpit membership package area unified", () => {
  it("package section exists and holds sub-faces", () => {
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    expect(divIds.length).toBeGreaterThanOrEqual(15);
    expect(new Set(divIds).size).toBe(divIds.length);
  });

  it("every sub-face has h4 heading anchor and aria-live msg exactly once", () => {
    for (const id of divIds) {
      expect(html.split(`id="${id}"`).length - 1, id).toBe(1);
      expect(wrap, id).toContain(`<h4 id="${id}-head">`);
      const msg = `${id}-msg`;
      // packages 主面 msg 名为 packages-msg, 与 div 同名规则一致
      expect(wrap, msg).toContain(`id="${msg}" role="status" aria-live="polite"`);
    }
  });

  it("top nav chips match sub-faces one-to-one, no dangling anchors", () => {
    expect(wrap).toContain('id="cockpit-membership-package-nav"');
    const nav = wrap.slice(
      wrap.indexOf('id="cockpit-membership-package-nav"'),
      wrap.indexOf('id="cockpit-membership-packages"'),
    );
    const hrefs = [...nav.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
    expect(hrefs).toEqual(divIds.map((id) => `${id}-head`));
  });

  it("membership scripts referenced exactly once with defer and exist", () => {
    const scripts = [...html.matchAll(/<script[^>]*src="(js\/membership-[^"]+)"[^>]*>/g)];
    expect(scripts.length).toBeGreaterThanOrEqual(15);
    const seen = new Set<string>();
    for (const m of scripts) {
      expect(seen.has(m[1]), m[1]).toBe(false);
      seen.add(m[1]);
      expect(m[0], m[1]).toContain("defer");
      expect(existsSync(`public/${m[1]}`), m[1]).toBe(true);
    }
  });

  it("nav chips styled with theme variables, touch target", () => {
    expect(css).toContain(".cockpit-package-nav");
    expect(css).toMatch(/\.cockpit-package-nav a\{[^}]*min-height:44px/);
  });
});

import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";

// 驾驶舱UI统一收尾完整性钉: 20栏目面板面全部接线后,主页结构
// 不许再漂移——section开闭平衡(审计区曾漏闭合致管理员区被嵌)、
// 图标列target在主页恰一处、cockpit脚本恰引用一次且文件存在、
// home-section有统一样式。price=null/未部署不在本测范围。
const html = readFileSync("public/index.html", "utf8");
const css = readFileSync("public/css/main.css", "utf8");

const src = readFileSync("public/js/cockpit-columns.js", "utf8");
const sandbox: Record<string, unknown> = { console };
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(src, sandbox);
const columns = (sandbox as any).CockpitColumns;

describe("cockpit UI unified finishing", () => {
  it("section tags balance, no column nested inside another", () => {
    const opens = (html.match(/<section[\s>]/g) ?? []).length;
    const closes = (html.match(/<\/section>/g) ?? []).length;
    expect(closes).toBe(opens);
    const audit = html.indexOf('id="cockpit-audit-wrap"');
    const admin = html.indexOf('id="cockpit-admin-wrap"');
    expect(audit).toBeGreaterThan(-1);
    expect(admin).toBeGreaterThan(audit);
    expect(html.slice(audit, admin)).toContain("</section>");
  });

  it("all 20 column targets exist exactly once on home", () => {
    expect(columns.COLUMNS.length).toBe(20);
    for (const c of columns.COLUMNS) {
      expect(c.target, c.id).toBeTruthy();
      const needle = `id="${c.target}"`;
      expect(html.split(needle).length - 1, c.id).toBe(1);
    }
  });

  it("every cockpit script referenced exactly once and exists", () => {
    const files = readdirSync("public/js").filter((f) =>
      f.startsWith("cockpit-"),
    );
    expect(files.length).toBeGreaterThanOrEqual(20);
    for (const f of files) {
      const needle = `src="js/${f}"`;
      expect(html.split(needle).length - 1, f).toBe(1);
      expect(existsSync(`public/js/${f}`), f).toBe(true);
    }
    // No dangling cockpit script references.
    for (const m of html.matchAll(/src="js\/(cockpit-[^"]+)"/g)) {
      expect(existsSync(`public/js/${m[1]}`), m[1]).toBe(true);
    }
  });

  it("no duplicate ids on the home page", () => {
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
    expect(dup).toEqual([]);
  });

  it("home sections share one unified style", () => {
    expect(css).toContain(".cockpit-home-section{");
    expect(css).toContain(".cockpit-home-section>h3{");
    expect(css).toContain(".cockpit-column-entry{");
  });

  it("every home script (cockpit+membership+all) referenced once, exists, defer", () => {
    const files = readdirSync("public/js").filter((f) => f.endsWith(".js"));
    expect(files.length).toBeGreaterThanOrEqual(100);
    expect(files.filter((f) => f.startsWith("membership-")).length).toBeGreaterThanOrEqual(30);
    // 2026-12-24 prototype organs are host-pending (need host DOM/
    // wiring not yet landed); referencing them now would
    // mount against a missing host. Named exemption, remove when wired.
    const HOST_PENDING = new Set(["bg_image.js", "brain_spin.js", "glass_templates.js", "intent.js", "intent_media.js", "panel_collapse.js", "smart_home.js", "smart_voice.js", "topbar.js"]);
    for (const f of files.filter((x) => !HOST_PENDING.has(x))) {
      const tags = [...html.matchAll(new RegExp(`<script[^>]*src="js/${f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^>]*>`, "g"))];
      expect(tags.length, f).toBe(1);
      expect(tags[0][0].includes("defer") || tags[0][0].includes('type="module"'), f).toBe(true); // module scripts are deferred by default
    }
    for (const m of html.matchAll(/src="js\/([^"]+)"/g)) {
      expect(existsSync(`public/js/${m[1]}`), m[1]).toBe(true);
    }
  });

  it("every in-page anchor resolves to an existing id", () => {
    const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
    const anchors = [...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
    expect(anchors.length).toBeGreaterThanOrEqual(30);
    for (const a of anchors) expect(ids.has(a), a).toBe(true);
  });

  it("every home section has an h3 heading or an aria-label", () => {
    const secs = [...html.matchAll(/<section[^>]*class="[^"]*cockpit-home-section[^"]*"[^>]*>([\s\S]*?)<\/section>/g)];
    expect(secs.length).toBeGreaterThanOrEqual(20);
    for (const m of secs) {
      const open = m[0].slice(0, m[0].indexOf(">") + 1);
      expect(m[1].includes("<h3") || open.includes("aria-label="), open).toBe(true);
    }
  });
});

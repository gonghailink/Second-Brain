import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// 驾驶舱加载性能钉: 外部脚本并行下载不串行阻塞、执行顺序不变、
// 首屏主题预置保持阻塞防闪白、CDN样式预连接。只钉HTML契约,
// 不冒充真机Lighthouse验收。
const html = readFileSync("public/index.html", "utf8");

describe("cockpit loading performance", () => {
  it("every external script is deferred (parallel fetch, order preserved)", () => {
    const ext = html.match(/<script src="[^"]+"[^>]*>/g) ?? [];
    expect(ext.length).toBeGreaterThanOrEqual(70);
    for (const s of ext) expect(s, s).toContain(" defer");
  });

  it("no external script uses async (would break load order dependencies)", () => {
    const ext = html.match(/<script src="[^"]+"[^>]*>/g) ?? [];
    for (const s of ext) expect(s, s).not.toContain(" async");
  });

  it("head theme preset stays a blocking inline script (anti flash)", () => {
    const head = html.slice(0, html.indexOf("</head>"));
    expect(head).toContain("<script>");
    expect(head).not.toMatch(/<script[^>]+src=/);
  });

  it("CDN icon stylesheet origin is preconnected", () => {
    expect(html).toContain('<link rel="preconnect" href="https://cdn.jsdelivr.net"');
  });
});

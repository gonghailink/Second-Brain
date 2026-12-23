import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// 配置取数端点守卫：本体各层曾打不存在的 /api/cockpit-ui，
// 回 "Not found" 文本致 res.json() 抛错、各层静默不挂载（门面只剩兜底）。
// 唯一正路 /cockpit/api/call（cockpit-ui-api-core handleCockpitApi）。
describe("cockpit config endpoint guard", () => {
  const dir = join(process.cwd(), "public/js");
  const files = readdirSync(dir).filter((f) => f.endsWith(".js"));

  it("no client fetches the nonexistent /api/cockpit-ui", () => {
    const bad = files.filter((f) =>
      readFileSync(join(dir, f), "utf8").includes('"/api/cockpit-ui"'),
    );
    expect(bad).toEqual([]);
  });

  it("body layers fetch config via /cockpit/api/call", () => {
    const layers = [
      "cockpit-body-backdrop.js",
      "cockpit-body-frame.js",
      "cockpit-body-motion.js",
      "cockpit-body-opening.js",
      "cockpit-body-starmap.js",
            "cockpit-holo-interact.js",
      "cockpit-reactor-ring.js",
      "cockpit-stage-color.js",
      "cockpit-scanline.js",
    ];
    for (const f of layers) {
      expect(readFileSync(join(dir, f), "utf8"), f).toContain(
        "/cockpit/api/call",
      );
    }
  });

  it("window.cockpitCall is defined for glow/bloom/neural/parallax layers", () => {
    const def = readFileSync(join(dir, "cockpit-config-call.js"), "utf8");
    expect(def).toContain("window.cockpitCall =");
    expect(def).toContain("/cockpit/api/call");
    const html = readFileSync(join(process.cwd(), "public/index.html"), "utf8");
    expect(html.indexOf("cockpit-config-call.js")).toBeGreaterThan(-1);
    expect(html.indexOf("cockpit-config-call.js")).toBeLessThan(
      html.indexOf("cockpit-glow-brain.js"),
    );
  });

  it("every /cockpit/api/call client unwraps the {ok,result} envelope", () => {
    // Authed face wraps {ok:true,result}; degraded face rides plan
    // at top level. A client validating the raw envelope never
    // mounts when logged in (42 layers fixed 2026-12-23).
    const bad = files.filter((f) => {
      if (f === "cockpit-endpoint-guard.js") return false;
      const src = readFileSync(join(dir, f), "utf8");
      return src.includes("/cockpit/api/call") && !/\.result\b|"result" in/.test(src);
    });
    expect(bad).toEqual([]);
  });
});

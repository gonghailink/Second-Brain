import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import {
  judgeColorRatchet,
  judgeCorrespondence,
  judgeEndpointText,
  judgeFirstFrameSync,
  judgeHardcodedColor,
  judgeHoloVarDefined,
  judgeTruncation,
  planCockpitRecurrenceGuard,
} from "../../src/lib/cockpit-recurrence-guard-core";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), "utf8");

describe("cockpit recurrence guard", () => {
  it("plan: three classes, silent forbidden, price null", () => {
    const p = planCockpitRecurrenceGuard();
    expect(p.classes).toEqual([
      "hardcoded_color",
      "endpoint_truncation",
      "merge_truncation",
    ]);
    expect(p.price).toBeNull();
    expect(() => planCockpitRecurrenceGuard({ silent: true })).toThrow();
  });

  it("judges name each recurrence, clean input passes", () => {
    expect(judgeHardcodedColor('fill:"#22d3ee"').named).toContain(
      "hardcoded_color",
    );
    expect(judgeHardcodedColor("fill:holoVar('--holo-cyan')").ok).toBe(true);
    expect(judgeHoloVarDefined("x.js", "holoVar('--holo-cyan')").named).toBe(
      "holovar_undefined:x.js",
    );
    expect(
      judgeHoloVarDefined("x.js", "function holoVar(n){return '';} holoVar('--holo-cyan')").ok,
    ).toBe(true);
    expect(judgeEndpointText('fetch("/api/cockpit-ui")').named).toContain(
      "endpoint_wrong",
    );
    expect(judgeEndpointText('fetch("/cockpit/api/ca').named).toContain(
      "endpoint_truncated",
    );
    expect(judgeTruncation("a:{b:async()=>{return 1}").named).toContain(
      "truncation_unclosed",
    );
    expect(judgeTruncation("a:{b:async()=>{return '}'} }").ok).toBe(true);
    expect(judgeColorRatchet("cockpit-new.js", '"rgba(1,2,3,.5)"').named)
      .toContain("hardcoded_color_recurrence");
    expect(
      judgeFirstFrameSync("x.js", "    raf = requestAnimationFrame(frame);")
        .named,
    ).toBe("first_frame_raf_only:x.js");
    expect(
      judgeFirstFrameSync(
        "x.js",
        "    frame(performance.now());\n      raf = requestAnimationFrame(frame);",
      ).ok,
    ).toBe(true);
    expect(
      judgeFirstFrameSync("cockpit-fps-guard.js", "requestAnimationFrame(frame);")
        .exempt,
    ).toBe("measurement_only_no_paint");
    expect(judgeCorrespondence(["a", "a"], ["a"]).named).toContain(
      "whitelist_duplicate",
    );
    expect(judgeCorrespondence(["a", "b"], ["a"]).named).toContain(
      "whitelist_orphan",
    );
    expect(judgeCorrespondence(["a"], ["a", "b"]).named).toContain(
      "handler_unlisted",
    );
  });

  it("audit: clients carry no hardcoded color, no banned endpoint", () => {
    const dir = join(root, "public/js");
    const files = readdirSync(dir).filter(
      (f) => f.startsWith("cockpit-") && f.endsWith(".js"),
    );
    expect(files.length).toBeGreaterThan(20);
    for (const f of files) {
      const t = readFileSync(join(dir, f), "utf8");
      const ratchet = judgeColorRatchet(f, t);
      expect(ratchet.ok, ratchet.named).toBe(true);
      // The endpoint-guard client carries the banned table itself.
      if (f !== "cockpit-endpoint-guard.js")
        expect(judgeEndpointText(t).ok, f).toBe(true);
      expect(judgeTruncation(t).ok, f).toBe(true);
      const hv = judgeHoloVarDefined(f, t);
      expect(hv.ok, hv.named).toBe(true);
      const ff = judgeFirstFrameSync(f, t);
      expect(ff.ok, ff.named).toBe(true);
    }
  });

  it("audit: whitelist cockpit methods correspond to handlers, no truncation", () => {
    const wl = (UI_WHITELIST["membership-switch"] ?? []).filter((m) =>
      m.startsWith("cockpit_"),
    );
    const handlers = new Set<string>();
    for (const f of readdirSync(join(root, "src/lib"))) {
      if (!/^cockpit-ui-backends-batch\d+\.ts$/.test(f)) continue;
      const t = read(join("src/lib", f));
      expect(judgeTruncation(t).ok, f).toBe(true);
      for (const m of t.matchAll(/\n\s+(cockpit_[a-z0-9_]+):/g))
        handlers.add(m[1]);
    }
    const verdict = judgeCorrespondence(wl, [...handlers]);
    expect(verdict.ok, verdict.named).toBe(true);
    expect(judgeTruncation(read("src/lib/cockpit-ui-api-core.ts")).ok).toBe(
      true,
    );
    // No duplicated method in any column (truncated union symptom).
    for (const [col, methods] of Object.entries(UI_WHITELIST))
      expect(new Set(methods).size, col).toBe(methods.length);
  });

  it("wiring: batch10 handler and whitelist entry", () => {
    expect(read("src/lib/cockpit-ui-backends-batch10.ts")).toContain(
      "cockpit_recurrence_guard",
    );
    expect(UI_WHITELIST["membership-switch"]).toContain(
      "cockpit_recurrence_guard",
    );
  });
});

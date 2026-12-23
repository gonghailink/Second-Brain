import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { planCockpitFullscreenNav } from "../../src/lib/cockpit-fullscreen-nav-core";

// Desktop bottom six buttons must never be covered by the brain:
// config z70, CSS stacking lock on the brain face, and no cockpit
// JS layer above z70 except the transient pointer-events:none
// boot overlay that removes itself.
const css = readFileSync("public/css/main.css", "utf8");
const html = readFileSync("public/index.html", "utf8");

describe("cockpit bottom six buttons clear of brain", () => {
  it("six buttons in DOM, config says fully visible above canvas", () => {
    const ids = [...html.matchAll(/id="cockpit-panel-btn-([a-z]+)"/g)].map((m) => m[1]);
    expect(ids).toEqual(["status", "market", "medals", "theme", "nebula", "control"]);
    const r = planCockpitFullscreenNav({});
    if (!r.ok) throw new Error("expected ok");
    expect(r.nav.bottom_buttons.count).toBe(6);
    expect(r.nav.bottom_buttons.covered_by).toBe("none");
    expect(r.nav.bottom_buttons.z_index).toBe(70);
    expect(r.nav.bottom_buttons.above_canvas).toBe(true);
    expect(r.nav.bottom_buttons.pointer_events).toBe("auto");
    expect(r.price).toBeNull();
  });

  it("brain face is an isolated stacking context below buttons", () => {
    expect(css).toContain(
      "#cockpit-control-room>#cockpit-hologram-brain{isolation:isolate;z-index:2}",
    );
    expect(css).toContain("#cockpit-control-room>.cockpit-panel-buttons{z-index:70}");
    // Brain canvases stay at z0 and never eat clicks.
    expect(css).toMatch(/>canvas\{[^}]*pointer-events:none;z-index:0\}/);
    // Desktop anchor: bottom row sits 14px + safe-area from bottom.
    expect(css).toContain("bottom:calc(14px + env(safe-area-inset-bottom))");
  });

  it("no cockpit JS layer sits above z70 except self-removing boot", () => {
    const files = readdirSync("public/js").filter((f) => f.startsWith("cockpit-") && f.endsWith(".js"));
    expect(files.length).toBeGreaterThan(10);
    for (const f of files) {
      const src = readFileSync(`public/js/${f}`, "utf8");
      for (const m of src.matchAll(/z-?[iI]ndex\s*[:=]\s*["']?(\d+)/g)) {
        const z = Number(m[1]);
        if (z > 70) {
          // Only the boot overlay may exceed: pointer-events none
          // and it removes itself after the check sequence.
          expect(f).toBe("cockpit-boot-sequence.js");
          expect(src).toContain("pointer-events:none");
          expect(src).toContain("overlay.remove()");
        }
      }
    }
  });

  it("bottom-corner toggles stay below the button row", () => {
    for (const f of ["cockpit-body-motion.js", "cockpit-motion-light.js", "cockpit-reactor-ring.js"]) {
      const src = readFileSync(`public/js/${f}`, "utf8");
      const zs = [...src.matchAll(/z-index:(\d+)/g)].map((m) => Number(m[1]));
      expect(zs.length).toBeGreaterThan(0);
      expect(Math.max(...zs)).toBeLessThan(70);
    }
  });
});

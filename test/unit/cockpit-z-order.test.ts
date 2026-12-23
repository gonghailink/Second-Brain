import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  Z_BANDS,
  judgeZOrder,
  planCockpitZOrder,
} from "../../src/lib/cockpit-z-order-core";

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), "utf8");

describe("cockpit z-order", () => {
  it("bands strict ascending, price null, silent forbidden", () => {
    expect(judgeZOrder(Z_BANDS).ok).toBe(true);
    expect(judgeZOrder([["a", 5], ["b", 5]]).ok).toBe(false);
    const p = planCockpitZOrder();
    expect(p.price).toBeNull();
    expect(p.bands.glass_columns).toBeGreaterThan(p.bands.frame_scanline);
    expect(p.bands.panel_buttons).toBeGreaterThan(p.bands.glass_columns);
    expect(p.bands.opening_ceremony).toBeGreaterThan(p.bands.panel_buttons);
    expect(() => planCockpitZOrder({ silent: true })).toThrow();
  });

  it("audit: glass columns own layer, not trapped in z3 wrap", () => {
    const src = read("public/js/cockpit-reference-align.js");
    expect(src).toContain("room.appendChild(col)");
    expect(src).not.toContain("wrap.appendChild(col)");
    expect(src).toContain("z-index:40;pointer-events:none");
    expect(src).toContain("room.appendChild(head)");
  });

  it("audit: toggles/chip above glass, boot/opening topmost", () => {
    for (const f of [
      "cockpit-body-motion.js",
      "cockpit-motion-light.js",
      "cockpit-reactor-ring.js",
      "cockpit-nebula-fallback.js",
    ])
      expect(read("public/js/" + f), f).toContain("z-index:45");
    expect(read("public/js/cockpit-boot-sequence.js")).toContain("z-index:90");
    expect(read("src/lib/cockpit-body-opening-core.ts")).toContain(
      "nav.z_index + 20",
    );
    expect(read("public/css/main.css")).toContain(
      '[data-hierarchy-role="buttons"]{z-index:70}',
    );
  });
});

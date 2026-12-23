import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(p, "utf8");

describe("cockpit debug copy hidden, facade clean", () => {
  it("mount guard badge is diagnostic state, never painted", () => {
    const s = read("public/js/cockpit-mount-guard.js");
    expect(s).toContain('badge.setAttribute("data-debug-copy", "hidden")');
    expect(s).toContain("opacity:0");
    expect(s).toContain('room.setAttribute("data-mount-guard"');
    expect(s).toContain("cockpit:mount-guard");
  });
  it("nebula fallback label is diagnostic state, never painted", () => {
    const s = read("public/js/cockpit-nebula-fallback.js");
    expect(s).toContain('chip.setAttribute("data-debug-copy", "hidden")');
    expect(s).toContain("opacity:0");
    expect(s).not.toContain("text-shadow:0 1px 6px");
  });
  it("css hard-hides debug copy on every viewport", () => {
    const s = read("public/css/main.css");
    expect(s).toContain('.cockpit-mount-guard-badge[data-debug-copy="hidden"]{display:none!important}');
    expect(s).toContain('.cockpit-nebula-fallback-label[data-debug-copy="hidden"]');
  });
});

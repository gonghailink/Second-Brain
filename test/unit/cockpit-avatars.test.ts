import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Load shipped browser file exactly as served, in a sandbox global.
function loadAvatars() {
  const src = readFileSync("public/js/cockpit-avatars.js", "utf8");
  const g: any = {};
  new Function("window", "globalThis", src)(g, g);
  return g.CockpitAvatars;
}

const NOW = new Date("2026-12-23T11:30:00+08:00");

describe("cockpit dual avatars + sound wave (shipped public/js)", () => {
  it("no signal is honestly pending with a flat wave, never fake working", () => {
    const a = loadAvatars();
    const views = a.avatarsView([], NOW);
    expect(views.map((v: any) => v.seat)).toEqual(["deeprhys", "liudi"]);
    for (const v of views) {
      expect(v.state).toBe("pending");
      expect(v.label).toBe("状态待信号");
      expect(v.wave).toBe("flat");
      expect(v.activity).toBe("");
    }
  });

  it("fresh sourced working signal animates and names the activity", () => {
    const a = loadAvatars();
    const views = a.avatarsView(
      [
        {
          seat: "deeprhys", state: "working", activity: "主席带线开发",
          updated_at: "2026-12-23T11:28:00+08:00", source: "chair-anchor",
        },
        {
          seat: "liudi", state: "idle",
          updated_at: "2026-12-23T11:29:00+08:00", source: "mesh-heartbeat",
        },
      ],
      NOW,
    );
    expect(views[0]).toMatchObject({ state: "working", wave: "animated", activity: "主席带线开发", fresh: true });
    expect(views[1]).toMatchObject({ state: "idle", wave: "flat", label: "空闲" });
  });

  it("stale, unsourced, activity-less and wrong-seat signals never animate", () => {
    const a = loadAvatars();
    const seat = a.SEATS[0];
    const stale = a.presenceView(seat, {
      seat: "deeprhys", state: "working", activity: "x",
      updated_at: "2026-12-23T11:00:00+08:00", source: "s",
    }, NOW);
    expect(stale).toMatchObject({ state: "stale", wave: "flat" });
    for (const bad of [
      { seat: "deeprhys", state: "working", activity: "x", updated_at: NOW.toISOString() },
      { seat: "deeprhys", state: "working", activity: "  ", updated_at: NOW.toISOString(), source: "s" },
      { seat: "liudi", state: "working", activity: "x", updated_at: NOW.toISOString(), source: "s" },
      { seat: "deeprhys", state: "busy", activity: "x", updated_at: NOW.toISOString(), source: "s" },
      null,
    ]) {
      const v = a.presenceView(seat, bad, NOW);
      expect(v.wave).toBe("flat");
      expect(v.state).not.toBe("working");
    }
  });

  it("index.html wires the avatar host, script and wave CSS", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-avatars"');
    expect(html).toContain('src="js/cockpit-avatars.js"');
    const css = readFileSync("public/css/main.css", "utf8");
    expect(css).toContain(".cockpit-avatar-wave.is-animated");
    expect(css).toContain("prefers-reduced-motion");
  });
});

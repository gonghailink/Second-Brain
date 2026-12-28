import { describe, expect, it } from "vitest";
import client from "../../public/js/cockpit-theme-skin.js";
import {
  THEME_SKINS, decideThemeSkinSelect, planThemeSkinFace, skinBodyVars,
} from "../../src/lib/cockpit-theme-skin-core";

const off = { allowed: false, reason: "switch_off" };
const on = { allowed: true };
function fakeDb(rows: { payload: string; created_at: number }[]) {
  return {
    prepare: () => ({
      bind: () => ({ all: async () => ({ results: rows }) }),
    }),
  } as never;
}
const member = { userId: "u1", role: "member" };
const admin = { userId: "root", role: "admin" };

describe("cockpit theme skins", () => {
  it("three luxury skins named, default basic, palettes complete", () => {
    const luxury = THEME_SKINS.filter((s) => s.luxury);
    expect(luxury.map((s) => s.name_zh)).toEqual(["深空黑金", "星云紫", "极光青"]);
    expect(THEME_SKINS[0].luxury).toBe(false);
    for (const s of THEME_SKINS) {
      expect(Object.keys(s.vars)).toHaveLength(7);
      expect((client as any).validVars(s.vars)).toBe(true);
    }
  });
  it("select gate: luxury locked off, open on, admin superset, garbage refused", () => {
    expect(decideThemeSkinSelect(off, "deep_space_cyan", false).ok).toBe(true);
    const locked: any = decideThemeSkinSelect(off, "nebula_purple", false);
    expect(locked.ok).toBe(false);
    expect(locked.reason).toBe("theme_skin_locked");
    expect(locked.price).toBeNull();
    expect(decideThemeSkinSelect(on, "nebula_purple", false).ok).toBe(true);
    expect(decideThemeSkinSelect(off, "aurora_cyan", true).ok).toBe(true);
    expect(decideThemeSkinSelect(on, "hot_pink", false).ok).toBe(false);
    expect(decideThemeSkinSelect(on, 42, false).ok).toBe(false);
    expect(decideThemeSkinSelect(null, "deep_space_black_gold", false).ok).toBe(false);
  });
  it("face derives current from ledger, lapsed unlock falls back named", async () => {
    const rows = [
      { payload: JSON.stringify({ skin: "nebula_purple" }), created_at: 200 },
      { payload: JSON.stringify({ skin: "deep_space_black_gold" }), created_at: 100 },
    ];
    const open: any = await planThemeSkinFace(fakeDb(rows), member, on);
    expect(open.ok).toBe(true);
    expect(open.current_skin).toBe("nebula_purple");
    expect(open.luxury_unlocked).toBe(true);
    expect(open.skin_count).toBe(4);
    expect(open.luxury_count).toBe(3);
    expect(open.price).toBeNull();
    expect(open.purchasable).toBe(false);
    expect(open.skins.every((s: any) => !s.locked)).toBe(true);
    const lapsed: any = await planThemeSkinFace(fakeDb(rows), member, off);
    expect(lapsed.current_skin).toBe("deep_space_cyan");
    expect(lapsed.selected_skin).toBe("nebula_purple");
    expect(lapsed.fell_back_to_default).toBe(true);
    expect(lapsed.skins.filter((s: any) => s.locked)).toHaveLength(3);
    const adm: any = await planThemeSkinFace(fakeDb(rows), admin, off);
    expect(adm.current_skin).toBe("nebula_purple");
    expect(adm.unlock_reason).toBe("admin_superset_no_membership_gate");
    const fresh: any = await planThemeSkinFace(fakeDb([]), member, off);
    expect(fresh.current_skin).toBe("deep_space_cyan");
    expect(fresh.fell_back_to_default).toBe(false);
    const other: any = await planThemeSkinFace(fakeDb(rows), member, on, "u2");
    expect(other.ok).toBe(false);
    expect(other.reason).toBe("cannot_read_other_user");
  });
  it("client validator rejects tampered payloads", async () => {
    const face: any = await planThemeSkinFace(fakeDb([]), member, on);
    expect((client as any).validSkinFace(face)).toBe(true);
    expect((client as any).validSkinFace({ ...face, price: 9 })).toBe(false);
    expect((client as any).validSkinFace({ ...face, skin_count: 99 })).toBe(false);
    expect((client as any).validSkinFace({ ...face, luxury_count: 0 })).toBe(false);
    const lockedCurrent = {
      ...face, luxury_unlocked: false,
      skins: face.skins.map((s: any) => ({ ...s, locked: s.luxury })),
    };
    expect((client as any).validSkinFace(lockedCurrent)).toBe(true);
    const fakeUnlock = {
      ...face, luxury_unlocked: false,
      skins: face.skins.map((s: any) => ({ ...s, locked: false })),
    };
    expect((client as any).validSkinFace(fakeUnlock)).toBe(false);
    expect((client as any).validSkinFace(null)).toBe(false);
  });
});

describe("theme skins into single-face body", () => {
  it("body vars map accent onto holo tokens per skin", () => {
    const gold = THEME_SKINS.find((s) => s.key === "deep_space_black_gold")!;
    const purple = THEME_SKINS.find((s) => s.key === "nebula_purple")!;
    const aurora = THEME_SKINS.find((s) => s.key === "aurora_cyan")!;
    expect(skinBodyVars(gold)["--holo-cyan"]).toBe("#fbbf24");
    expect(skinBodyVars(purple)["--holo-cyan"]).toBe("#a78bfa");
    expect(skinBodyVars(aurora)["--holo-cyan"]).toBe("#34d399");
    for (const s of THEME_SKINS)
      expect((client as any).validBodyVars(skinBodyVars(s))).toBe(true);
  });
  it("face carries body mount; client applies holo vars; tamper rejected", async () => {
    const rows = [{ payload: JSON.stringify({ skin: "deep_space_black_gold" }), created_at: 1 }];
    const face: any = await planThemeSkinFace(fakeDb(rows), member, on);
    expect(face.body.mount_id).toBe("cockpit-control-room");
    expect(face.body.mode).toBe("single_face");
    expect(face.body.skin).toBe("deep_space_black_gold");
    expect(face.body.vars["--holo-cyan"]).toBe("#fbbf24");
    expect((client as any).validSkinFace(face)).toBe(true);
    const set: Record<string, string> = {};
    const root = { style: { setProperty: (k: string, v: string) => { set[k] = v; } },
      setAttribute: () => {} };
    expect((client as any).applySkin(face, root)).toBe(true);
    expect(set["--holo-cyan"]).toBe("#fbbf24");
    expect(set["--cockpit-accent"]).toBe("#fbbf24");
    const tampered = JSON.parse(JSON.stringify(face));
    tampered.body.vars["--holo-cyan"] = "#22d3ee";
    expect((client as any).validSkinFace(tampered)).toBe(false);
    const noBody = JSON.parse(JSON.stringify(face)); delete noBody.body;
    expect((client as any).validSkinFace(noBody)).toBe(false);
  });
  it("prototype skin keys and polluted stored rows never select", async () => {
    for (const k of ["toString", "constructor", "__proto__", "hasOwnProperty"]) {
      const d: any = decideThemeSkinSelect(on, k, true);
      expect(d.ok).toBe(false);
      expect(d.reason).toBe("unknown_theme_skin");
    }
    const now = Date.now();
    const rows = [
      { payload: JSON.stringify({ skin: "aurora_cyan" }), created_at: now + 86400000 },
      { payload: "null", created_at: now - 1000 },
      { payload: JSON.stringify({ skin: "toString" }), created_at: now - 2000 },
      { payload: JSON.stringify(["nebula_purple"]), created_at: now - 3000 },
      { payload: JSON.stringify({ skin: "nebula_purple", pad: "x".repeat(20000) }), created_at: now - 4000 },
      { payload: JSON.stringify({ skin: "deep_space_black_gold" }), created_at: now - 5000 },
    ];
    const face: any = await planThemeSkinFace(fakeDb(rows), member, on);
    expect(face.ok).toBe(true);
    expect(face.selected_skin).toBe("deep_space_black_gold");
    expect(face.current_skin).toBe("deep_space_black_gold");
    const badReason: any = await planThemeSkinFace(
      fakeDb([]), member, { allowed: false, reason: "x\ud800" });
    expect(badReason.unlock_reason).toBe("switch_off");
    const longReason: any = await planThemeSkinFace(
      fakeDb([]), member, { allowed: false, reason: "y".repeat(5000) });
    expect(longReason.unlock_reason).toBe("switch_off");
  });
});

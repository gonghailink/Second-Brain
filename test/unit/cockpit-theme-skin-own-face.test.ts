import { describe, expect, it } from "vitest";
import client from "../../public/js/cockpit-theme-skin.js";
import {
  decideThemeSkinSelect, planThemeSkinFace,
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

describe("cockpit theme skin own face", () => {
  it("inherited allowed/role do not impersonate unlock or admin", async () => {
    const inheritedVerdict = Object.create({ allowed: true });
    const locked: any = decideThemeSkinSelect(
      inheritedVerdict, "nebula_purple", false);
    expect(locked.ok).toBe(false);
    expect(locked.reason).toBe("theme_skin_locked");
    expect(locked.sellable).toBe(0);
    expect(locked.purchasable).toBe(false);

    const inheritedSession = Object.create({ role: "admin" });
    inheritedSession.userId = "u1";
    const face: any = await planThemeSkinFace(
      fakeDb([]), inheritedSession, off);
    expect(face.ok).toBe(true);
    expect(face.luxury_unlocked).toBe(false);
    expect(face.unlock_reason).toBe("switch_off");
    expect(face.sellable).toBe(0);

    const inheritedUser = Object.create({ userId: "u1", role: "admin" });
    const refused: any = await planThemeSkinFace(
      fakeDb([]), inheritedUser, on);
    expect(refused.ok).toBe(false);
    expect(refused.reason).toBe("cannot_read_other_user");
    expect(refused.sellable).toBe(0);
  });

  it("hidden/accessor fields read absent, getter never called", async () => {
    let calls = 0;
    const verdict: any = {};
    Object.defineProperty(verdict, "allowed", {
      enumerable: true,
      get() { calls += 1; return true; },
    });
    Object.defineProperty(verdict, "reason", {
      enumerable: false, value: "hidden_reason",
    });
    const locked: any = decideThemeSkinSelect(
      verdict, "aurora_cyan", false);
    expect(locked.ok).toBe(false);
    expect(locked.reason).toBe("theme_skin_locked");

    const session: any = { userId: "u1" };
    Object.defineProperty(session, "role", {
      enumerable: true,
      get() { calls += 1; return "admin"; },
    });
    const face: any = await planThemeSkinFace(fakeDb([]), session, verdict);
    expect(face.luxury_unlocked).toBe(false);
    expect(face.unlock_reason).toBe("switch_off");
    expect(calls).toBe(0);
    expect(JSON.stringify(face)).not.toContain("\uFFFD");
  });

  it("clean shapes unchanged, all returns carry sellable 0, client gate", async () => {
    const picked: any = decideThemeSkinSelect(on, "nebula_purple", false);
    expect(picked.ok).toBe(true);
    expect(picked.sellable).toBe(0);
    expect(picked.purchasable).toBe(false);
    const unknown: any = decideThemeSkinSelect(on, "hot_pink", false);
    expect(unknown.ok).toBe(false);
    expect(unknown.reason).toBe("unknown_theme_skin");
    expect(unknown.sellable).toBe(0);

    const face: any = await planThemeSkinFace(fakeDb([]), member, on);
    expect(face.ok).toBe(true);
    expect(face.current_skin).toBe("deep_space_cyan");
    expect(face.sellable).toBe(0);
    expect((client as any).validSkinFace(face)).toBe(true);
    expect((client as any).validSkinFace({ ...face, sellable: 1 })).toBe(false);
    const noGate = { ...face };
    delete noGate.sellable;
    expect((client as any).validSkinFace(noGate)).toBe(false);
  });
});

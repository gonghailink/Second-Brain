import { describe, expect, it } from "vitest";
import { getSoundPref, setSoundPref } from "../../src/lib/sound-pref-core";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";

const session = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const ctx = { session };

function fakeEnv() {
  const calls: { sql: string; binds: unknown[] }[] = [];
  const prefs = new Map<string, number>();
  const DB = {
    prepare(sql: string) {
      const call = { sql, binds: [] as unknown[] };
      calls.push(call);
      return {
        bind(...b: unknown[]) {
          call.binds = b;
          return this;
        },
        async first() {
          if (sql.includes("sound_prefs")) {
            const v = prefs.get(String(call.binds[0]));
            return v === undefined ? null : { sound_enabled: v };
          }
          return { ok: 1 };
        },
        async all() {
          return { results: [] };
        },
        async run() {
          if (sql.startsWith("INSERT INTO sound_prefs"))
            prefs.set(String(call.binds[0]), Number(call.binds[1]));
          return { success: true };
        },
      };
    },
  };
  return { env: { DB } as never, calls, prefs };
}

describe("sound pref core (操作音效偏好服务端记忆)", () => {
  it("defaults off, persists own row, reads back", async () => {
    const { env, prefs } = fakeEnv();
    const db = (env as { DB: never }).DB;
    expect(await getSoundPref(db, "usr-m")).toBe(false);
    expect(await setSoundPref(db, "usr-m", true)).toEqual({ sound_enabled: true });
    expect(prefs.get("usr-m")).toBe(1);
    expect(await getSoundPref(db, "usr-m")).toBe(true);
    expect(await getSoundPref(db, "usr-other")).toBe(false);
    expect(await setSoundPref(db, "usr-m", false)).toEqual({ sound_enabled: false });
    expect(await getSoundPref(db, "usr-m")).toBe(false);
  });

  it("garbage refuses pre-write, no D1 write burned", async () => {
    const { env, calls } = fakeEnv();
    const db = (env as { DB: never }).DB;
    await expect(setSoundPref(db, "usr-m", "yes")).rejects.toThrow("bad_sound_pref");
    await expect(setSoundPref(db, "usr-m", 1)).rejects.toThrow("bad_sound_pref");
    expect(calls).toHaveLength(0);
  });

  it("health whitelist + backend get/set sound pref own-row only", async () => {
    expect(UI_WHITELIST.health).toContain("get_sound_pref");
    expect(UI_WHITELIST.health).toContain("set_sound_pref");
    const { env } = fakeEnv();
    const b = buildCockpitBackends(env);
    expect(await b.health!.get_sound_pref!(ctx)).toMatchObject({
      ok: true, sound_enabled: false, scope: "own_user",
    });
    expect(await b.health!.set_sound_pref!(true, ctx)).toMatchObject({
      ok: true, sound_enabled: true, scope: "own_user",
    });
    expect(await b.health!.get_sound_pref!(ctx)).toMatchObject({ sound_enabled: true });
    await expect(b.health!.set_sound_pref!("on", ctx)).rejects.toThrow("bad_sound_pref");
  });
});

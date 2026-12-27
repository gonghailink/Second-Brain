import { describe, expect, it } from "vitest";
import {
  clearLanguagePref, getLanguagePref, resolveLanguagePref, setLanguagePref,
} from "../../src/lib/language-pref-core";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";

const session = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const ctx = { session };

function fakeEnv() {
  const calls: { sql: string; binds: unknown[] }[] = [];
  const prefs = new Map<string, string>();
  const DB = {
    prepare(sql: string) {
      const call = { sql, binds: [] as unknown[] };
      calls.push(call);
      return {
        bind(...b: unknown[]) { call.binds = b; return this; },
        async first() {
          if (sql.includes("language_prefs")) {
            const v = prefs.get(String(call.binds[0]));
            return v === undefined ? null : { ui_language: v };
          }
          return { ok: 1 };
        },
        async all() { return { results: [] }; },
        async run() {
          if (sql.startsWith("INSERT INTO language_prefs"))
            prefs.set(String(call.binds[0]), String(call.binds[1]));
          if (sql.startsWith("DELETE FROM language_prefs"))
            prefs.delete(String(call.binds[0]));
          return { success: true };
        },
      };
    },
  };
  return { env: { DB } as never, calls, prefs };
}

describe("language pref core (用户级语言一人一行)", () => {
  it("no row = null follow default, persists own row, isolated, clear resets", async () => {
    const { env, prefs } = fakeEnv();
    const db = (env as { DB: never }).DB;
    expect(await getLanguagePref(db, "usr-m")).toBeNull();
    expect(await setLanguagePref(db, "usr-m", "ja")).toEqual({ ui_language: "ja" });
    expect(prefs.get("usr-m")).toBe("ja");
    expect(await getLanguagePref(db, "usr-m")).toBe("ja");
    expect(await getLanguagePref(db, "usr-other")).toBeNull();
    expect(await setLanguagePref(db, "usr-m", "de")).toEqual({ ui_language: "de" });
    expect(await clearLanguagePref(db, "usr-m")).toEqual({ ui_language: null });
    expect(await getLanguagePref(db, "usr-m")).toBeNull();
  });

  it("garbage / non-twelve refuses pre-write, no D1 write burned", async () => {
    const { env, calls } = fakeEnv();
    const db = (env as { DB: never }).DB;
    await expect(setLanguagePref(db, "usr-m", "xx")).rejects.toThrow("bad_language_pref");
    await expect(setLanguagePref(db, "usr-m", "EN")).rejects.toThrow("bad_language_pref");
    await expect(setLanguagePref(db, "usr-m", 1)).rejects.toThrow("bad_language_pref");
    await expect(setLanguagePref(db, "usr-m", null)).rejects.toThrow("bad_language_pref");
    expect(calls).toHaveLength(0);
  });

  it("resolution own > team default > en", () => {
    expect(resolveLanguagePref("ko", "zh")).toBe("ko");
    expect(resolveLanguagePref(null, "zh")).toBe("zh");
    expect(resolveLanguagePref("xx", "yy")).toBe("en");
    expect(resolveLanguagePref(null, null)).toBe("en");
  });

  it("health whitelist + backend get/set/clear own-row only", async () => {
    expect(UI_WHITELIST.health).toContain("get_language_pref");
    expect(UI_WHITELIST.health).toContain("set_language_pref");
    expect(UI_WHITELIST.health).toContain("clear_language_pref");
    const { env } = fakeEnv();
    const b = buildCockpitBackends(env);
    expect(await b.health!.get_language_pref!(ctx)).toMatchObject({
      ok: true, ui_language: null, scope: "own_user",
    });
    expect(await b.health!.set_language_pref!("fr", ctx)).toMatchObject({
      ok: true, ui_language: "fr", scope: "own_user",
    });
    expect(await b.health!.get_language_pref!(ctx)).toMatchObject({ ui_language: "fr" });
    await expect(b.health!.set_language_pref!("xx", ctx)).rejects.toThrow("bad_language_pref");
    expect(await b.health!.clear_language_pref!(ctx)).toMatchObject({ ui_language: null });
  });
});

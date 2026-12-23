import { describe, expect, it } from "vitest";
import {
  SOUND_CUES, cueAllowed, decideSoundSettings,
  defaultSoundSettings, getSoundDesign, planSoundDesignFace,
  setSoundDesign,
} from "../../src/lib/cockpit-sound-design-core";

function fakeDb() {
  const rows = new Map<string, Record<string, unknown>>();
  return {
    rows,
    prepare(sql: string) {
      return {
        bind(...b: unknown[]) {
          return {
            async first() { return rows.get(String(b[0])) ?? null; },
            async run() {
              if (sql.startsWith("INSERT")) {
                rows.set(String(b[0]), {
                  sound_enabled: b[1], volume: b[2],
                  categories: b[3], updated_at: b[4],
                });
              }
              return {};
            },
          };
        },
        async run() {
          if (sql.includes("ADD COLUMN")) throw new Error("dup");
          return {};
        },
      };
    },
  };
}

describe("cockpit sound design", () => {
  it("catalog covers operation/ritual/notify with synthesized tones", () => {
    const cats = new Set(SOUND_CUES.map((c) => c.category));
    expect([...cats].sort()).toEqual(["notify", "operation", "ritual"]);
    expect(SOUND_CUES.length).toBeGreaterThanOrEqual(12);
    for (const cue of SOUND_CUES) {
      expect(cue.tones.length).toBeGreaterThan(0);
      for (const t of cue.tones) {
        expect(t.freq).toBeGreaterThan(50);
        expect(t.ms).toBeGreaterThan(0);
        expect(t.gain).toBeLessThanOrEqual(0.12);
      }
    }
    const keys = SOUND_CUES.map((c) => c.key);
    for (const k of ["click", "success", "error", "opening",
      "lightup_switch", "lightup_tier", "notify"]) {
      expect(keys).toContain(k);
    }
  });

  it("defaults off, volume capped, face carries catalog+settings", () => {
    const s = defaultSoundSettings();
    expect(s.enabled).toBe(false);
    expect(s.volume).toBe(40);
    const face = planSoundDesignFace(s);
    expect(face.ok).toBe(true);
    expect(face.settings.enabled).toBe(false);
    expect(face.cues.length).toBe(SOUND_CUES.length);
    expect(face.price).toBeNull();
    expect(cueAllowed(s, "click")).toBe(false);
    expect(cueAllowed({ ...s, enabled: true }, "click")).toBe(true);
    expect(cueAllowed({ ...s, enabled: true,
      categories: { ...s.categories, ritual: false } },
      "opening")).toBe(false);
    expect(cueAllowed({ ...s, enabled: true }, "nope")).toBe(false);
  });

  it("settings validation fail-closed", () => {
    expect(decideSoundSettings({ enabled: true, volume: 60,
      categories: { operation: true, ritual: false, notify: true } }).ok)
      .toBe(true);
    for (const bad of [
      { enabled: "yes", volume: 60, categories: {} },
      { enabled: true, volume: 101, categories: {} },
      { enabled: true, volume: -1, categories: {} },
      { enabled: true, volume: 1.5, categories: {} },
      { enabled: true, volume: 60, categories: { ritual: "no" } },
      { enabled: true, volume: 60, categories: { bogus: true } },
      null, "x",
    ]) {
      expect(decideSoundSettings(bad).ok).toBe(false);
    }
  });

  it("persists own settings, corrupt reads off", async () => {
    const db = fakeDb();
    expect((await getSoundDesign(db as never, "u1")).enabled).toBe(false);
    const saved = await setSoundDesign(db as never, "u1", {
      enabled: true, volume: 70,
      categories: { operation: true, ritual: true, notify: false },
    });
    expect(saved.ok).toBe(true);
    const read = await getSoundDesign(db as never, "u1");
    expect(read).toEqual({ enabled: true, volume: 70, categories: {
      operation: true, ritual: true, notify: false } });
    expect((await getSoundDesign(db as never, "u2")).enabled).toBe(false);
    db.rows.set("u3", { sound_enabled: 1, volume: 999,
      categories: "{bad", updated_at: 1 });
    expect((await getSoundDesign(db as never, "u3")).enabled).toBe(false);
    const bad = await setSoundDesign(db as never, "u1",
      { enabled: true, volume: 999, categories: {} });
    expect(bad.ok).toBe(false);
  });
});

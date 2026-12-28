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

  it("polluted stored row reads OFF, never sound-on", async () => {
    const db = fakeDb();
    // Header contract: corrupt stored values read as OFF. Each of
    // these used to read enabled=true (categories "null"/non-string
    // as all-true, string volume as ON at 40, unbounded padded
    // categories JSON parsed and kept sound on).
    const polluted: Record<string, unknown>[] = [
      { sound_enabled: 1, volume: 80, categories: "null" },
      { sound_enabled: 1, volume: 80, categories: 123 },
      { sound_enabled: 1, volume: "80", categories: "{}" },
      { sound_enabled: 1, volume: true, categories: "{}" },
      { sound_enabled: 1, volume: 80,
        categories: " ".repeat(100_000) + '{"notify":false}' },
      { sound_enabled: 1, volume: 80, categories: '["notify"]' },
      { sound_enabled: 2, volume: 80, categories: "{}" },
    ];
    for (const [i, row] of polluted.entries()) {
      db.rows.set(`p${i}`, row);
      const read = await getSoundDesign(db as never, `p${i}`);
      expect(read.enabled).toBe(false);
      expect(cueAllowed(read, "click")).toBe(false);
    }
    // Legacy additive-column row (null volume/categories) and a
    // genuine row still read through.
    db.rows.set("legacy", { sound_enabled: 1, volume: null,
      categories: null });
    expect(await getSoundDesign(db as never, "legacy")).toEqual({
      enabled: true, volume: 40, categories: {
        operation: true, ritual: true, notify: true } });
    db.rows.set("real", { sound_enabled: 1, volume: 65,
      categories: '{"operation":true,"ritual":false,"notify":true}' });
    expect((await getSoundDesign(db as never, "real")).volume).toBe(65);
  });

  it("polluted settings object never crashes or echoes raw", () => {
    // Missing categories used to throw TypeError in cueAllowed.
    expect(cueAllowed({ enabled: true, volume: 50 } as never,
      "click")).toBe(false);
    expect(cueAllowed(null as never, "click")).toBe(false);
    expect(cueAllowed({ enabled: true, volume: Number.NaN,
      categories: { operation: true, ritual: true, notify: true } },
      "click")).toBe(false);
    const face = planSoundDesignFace({ enabled: true, volume: 999,
      categories: { operation: true }, price: 999 } as never);
    expect(face.settings).toEqual(defaultSoundSettings());
    expect(face.price).toBeNull();
    // Smuggled fields / explicit null categories refused on write.
    expect(decideSoundSettings({ enabled: true, volume: 10,
      categories: {}, role: "admin" }).ok).toBe(false);
    expect(decideSoundSettings({ enabled: true, volume: 10,
      categories: null }).ok).toBe(false);
    expect(decideSoundSettings({ enabled: true, volume: 10 }).ok)
      .toBe(true);
  });
});

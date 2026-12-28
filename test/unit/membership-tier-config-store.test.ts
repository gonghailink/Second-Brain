import { describe, expect, it } from "vitest";
import {
  adminSetTierValue,
  defaultTierConfig,
} from "../../src/lib/membership-tier-config-core";
import {
  loadStoredTierConfig,
  resolveTierConfig,
  saveStoredTierConfig,
} from "../../src/lib/membership-tier-config-store";

// 数值配置持久层损坏行: a stored row whose config_json is the
// JSON literal null (or SQL NULL / a non-string) used to parse
// to null and be read as "never set" — consumers silently fell
// back to defaults and the admin route could overwrite the
// corrupt evidence. Corrupt row must fail closed, never default.
// Values stay admin-settable; price=null, sellable=0.
function dbWith(row: unknown, onRun?: (args: unknown[]) => void) {
  return {
    prepare() {
      const stmt = (args: unknown[]): any => ({
        bind: (...a: unknown[]) => stmt(a),
        first: async () => row,
        run: async () => {
          onRun?.(args);
          return { meta: { changes: 1 } };
        },
      });
      return stmt([]);
    },
  } as any;
}

describe("tier-config store corrupt row", () => {
  it("absent row still resolves to defaults", async () => {
    const r = await resolveTierConfig(dbWith(null));
    expect(r.source).toBe("default");
    expect(r.config?.tiers.medium.iot_device_quota).toBe(5);
    expect(r.config?.sellable).toBe(0);
  });

  it.each([
    ["json null literal", { config_json: "null" }],
    ["sql null", { config_json: null }],
    ["non-string number", { config_json: 123 }],
    ["non-string object", { config_json: { version: 0 } }],
    ["json array", { config_json: "[]" }],
    ["json number", { config_json: "123" }],
    ["empty string", { config_json: "" }],
  ])("corrupt row (%s) fails closed, never defaults", async (_name, row) => {
    await expect(loadStoredTierConfig(dbWith(row))).rejects.toThrow();
    const r = await resolveTierConfig(dbWith(row));
    expect(r.source).toBe("invalid");
    expect(r.config).toBeNull();
  });

  it("save refuses an invalid config before touching the db", async () => {
    let ran = false;
    const tampered: any = defaultTierConfig();
    tampered.tiers.medium.iot_device_quota = 999; // no audit entry
    await expect(
      saveStoredTierConfig(dbWith(null, () => { ran = true; }), tampered),
    ).rejects.toThrow();
    expect(ran).toBe(false);
  });

  it("save accepts a valid changed config", async () => {
    const changed = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true,
      actor: "owner",
      field: "medium:iot_device_quota",
      value: 8,
      at: new Date().toISOString(),
      reason: "生态扩容",
    });
    expect(changed.ok).toBe(true);
    if (!changed.ok) return;
    let saved: unknown[] = [];
    await saveStoredTierConfig(
      dbWith(null, (args) => { saved = args; }),
      changed.config,
    );
    expect(JSON.parse(saved[0] as string).tiers.medium.iot_device_quota).toBe(8);
    expect(saved[1]).toBe(1);
  });
});

describe("tier-config store row version integrity", () => {
  const changedJson = () => {
    const r = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "owner",
      field: "medium:iot_device_quota", value: 8,
      at: new Date().toISOString(), reason: "生态扩容",
    });
    if (!r.ok) throw new Error(r.reason);
    return r.config;
  };

  it("row version column disagreeing with config_json fails closed", async () => {
    const config = changedJson(); // version 1
    for (const version of [0, 2, "1", 1.5, null, undefined]) {
      const row = { config_json: JSON.stringify(config), version };
      await expect(loadStoredTierConfig(dbWith(row))).rejects.toThrow();
      const r = await resolveTierConfig(dbWith(row));
      expect(r.source).toBe("invalid");
      expect(r.config).toBeNull();
    }
    const ok = await resolveTierConfig(
      dbWith({ config_json: JSON.stringify(config), version: 1, updated_at: Date.now() }),
    );
    expect(ok.source).toBe("stored");
    expect(ok.config?.tiers.medium.iot_device_quota).toBe(8);
  });

  it("save refuses a malformed expected version before touching the db", async () => {
    const config = changedJson(); // version 1, legit expected 0
    for (const expected of [1, 2, -1, 0.5, Number.NaN, "0" as never]) {
      let ran = false;
      await expect(
        saveStoredTierConfig(dbWith(null, () => { ran = true; }), config, expected),
      ).rejects.toThrow();
      expect(ran).toBe(false);
    }
  });
});

describe("tier-config store row updated_at integrity", () => {
  const changedAt = (at: string) => {
    const r = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "owner",
      field: "medium:iot_device_quota", value: 8,
      at, reason: "生态扩容",
    });
    if (!r.ok) throw new Error(r.reason);
    return r.config;
  };

  it("row updated_at corrupt/backdated/future fails closed", async () => {
    const at = new Date(Date.now() - 60_000).toISOString();
    const config = changedAt(at);
    const auditMs = Date.parse(at);
    for (const updated_at of [undefined, null, "now", 1.5, -1, 0,
      auditMs - 1, Date.now() + 60 * 60 * 1000]) {
      const row = { config_json: JSON.stringify(config), version: 1, updated_at };
      await expect(loadStoredTierConfig(dbWith(row))).rejects.toThrow();
      const r = await resolveTierConfig(dbWith(row));
      expect(r.source).toBe("invalid");
      expect(r.config).toBeNull();
    }
    const ok = await resolveTierConfig(dbWith({
      config_json: JSON.stringify(config), version: 1, updated_at: auditMs,
    }));
    expect(ok.source).toBe("stored");
  });

  it("save stamps updated_at no earlier than the last audit entry", async () => {
    // Admin clock within the 5-minute future tolerance: a plain
    // Date.now() stamp would precede the audit it stores and the
    // row would then fail its own load integrity check.
    const at = new Date(Date.now() + 4 * 60 * 1000).toISOString();
    const config = changedAt(at);
    let saved: unknown[] = [];
    await saveStoredTierConfig(dbWith(null, (args) => { saved = args; }), config);
    expect(saved[2]).toBeGreaterThanOrEqual(Date.parse(at));
  });
});

describe("tier-config store canonical json integrity", () => {
  it("non-canonical stored json (duplicate keys / pretty / escapes) fails closed", async () => {
    const config = defaultTierConfig(); // version 0, audit []
    const canonical = JSON.stringify(config);
    const variants = [
      // Duplicate key: JSON.parse keeps the last, raw evidence ambiguous.
      `{"version":99,${canonical.slice(1)}`,
      // Pretty-printed: never written by saveStoredTierConfig.
      JSON.stringify(config, null, 2),
      // Unicode escape spelling of a key.
      canonical.replace('"version"', '"vers\\u0069on"'),
      // Exponent spelling of a number.
      canonical.replace('"sellable":0', '"sellable":0e0'),
    ];
    for (const config_json of variants) {
      const row = { config_json, version: 0, updated_at: Date.now() };
      await expect(loadStoredTierConfig(dbWith(row))).rejects.toThrow();
      const r = await resolveTierConfig(dbWith(row));
      expect(r.source).toBe("invalid");
      expect(r.config).toBeNull();
    }
    const ok = await resolveTierConfig(
      dbWith({ config_json: canonical, version: 0, updated_at: Date.now() }),
    );
    expect(ok.source).toBe("stored");
  });

  it("oversized stored json is refused before parse, never defaults", async () => {
    // Valid JSON, canonical spelling — only the size is wrong:
    // no save-path config (bounded tiers + bounded audit
    // entries) reaches 4MiB, so this row was not written by
    // saveStoredTierConfig and must not be parsed whole on
    // every consumer face.
    const config_json = JSON.stringify({
      version: 0,
      pad: "x".repeat(4 * 1024 * 1024),
    });
    const row = { config_json, version: 0, updated_at: Date.now() };
    await expect(loadStoredTierConfig(dbWith(row))).rejects.toThrow(
      "tier_config_stored_invalid",
    );
    const r = await resolveTierConfig(dbWith(row));
    expect(r.source).toBe("invalid");
    expect(r.config).toBeNull();
  });
});

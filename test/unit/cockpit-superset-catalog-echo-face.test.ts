import { describe, expect, it } from "vitest";
import {
  checkAdminSuperset,
  isStrictAdminSupersetCheck,
} from "../../src/lib/admin-superset-core";
import { UI_COLUMNS, UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";

const fn = async () => ({ ok: true });

function fullBackends() {
  return Object.fromEntries(
    UI_COLUMNS.map((c) => [
      c,
      Object.fromEntries(UI_WHITELIST[c].map((m) => [m, fn])),
    ]),
  );
}

describe("cockpit superset catalog echo face", () => {
  it("malformed catalog names refused whole, never echoed", () => {
    const lone = "ghost\ud800column";
    for (const catalog of [
      [...UI_COLUMNS, lone],
      [...UI_COLUMNS, "x".repeat(129)],
      [...UI_COLUMNS, ""],
      Array.from({ length: 257 }, (_, i) => `col_${i}`),
    ]) {
      const r = checkAdminSuperset(fullBackends(), catalog);
      expect(r.ok).toBe(false);
      expect(r.verified).toBe(false);
      expect(r.reason).toBe("invalid_catalog");
      expect(r.missing_catalog).toEqual([]);
      expect(JSON.stringify(r)).not.toContain("\\ud800");
    }
    // In-bound unknown name still named for diagnosis, astral kept.
    const ok = checkAdminSuperset(fullBackends(), [
      ...UI_COLUMNS,
      "ghost_\u{1f600}",
    ]);
    expect(ok.missing_catalog).toEqual(["ghost_\u{1f600}"]);
    expect(JSON.stringify(ok)).not.toContain("\ufffd");
  });

  it("strict guard rejects unbounded/lone name lists", () => {
    const good = checkAdminSuperset(fullBackends(), [...UI_COLUMNS]);
    expect(isStrictAdminSupersetCheck(good)).toBe(true);
    expect(
      isStrictAdminSupersetCheck({
        ...good,
        missing_catalog: ["bad\udc00name"],
        ok: false,
      }),
    ).toBe(false);
    expect(
      isStrictAdminSupersetCheck({
        ...good,
        missing_catalog: ["x".repeat(129)],
        ok: false,
      }),
    ).toBe(false);
  });

  it("superset_check echoes only producer roles", async () => {
    const b = buildCockpitBackends({ DB: {} } as never);
    const bad = (await b["admin-superset"]!.superset_check({
      session: { userId: "usr-a", role: "Admin\ud800", exp: 1_900_000_000 },
    })) as { role: unknown; price: unknown };
    expect(bad.role).toBeNull();
    expect(bad.price).toBeNull();
    const good = (await b["admin-superset"]!.superset_check({
      session: { userId: "usr-a", role: "member", exp: 1_900_000_000 },
    })) as { role: unknown };
    expect(good.role).toBe("member");
  });
});

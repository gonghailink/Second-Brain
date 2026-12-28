import { describe, expect, it } from "vitest";
import { planThemeSkinFace } from "../../src/lib/cockpit-theme-skin-core";

describe("cockpit theme skin future window face", () => {
  it("SQL window keeps future/text-time rows from eating LIMIT 50", async () => {
    const now = Date.now();
    const rows = [
      { payload: JSON.stringify({ skin: "nebula_purple" }), created_at: now - 1000 },
    ];
    let sql = "";
    let binds: unknown[] = [];
    const db = {
      prepare: (s: string) => {
        sql = s;
        return {
          bind: (...args: unknown[]) => {
            binds = args;
            return { all: async () => ({ results: rows }) };
          },
        };
      },
    };
    const face: any = await planThemeSkinFace(
      db as any, { userId: "u1", role: "member" }, { allowed: true });
    expect(sql).toContain("created_at > 0 AND created_at <= ?");
    expect(sql).toContain("length(payload) BETWEEN 1 AND 16384");
    expect(binds[0]).toBe("u1");
    expect(typeof binds[1]).toBe("number");
    expect(binds[1] as number).toBeGreaterThan(now);
    expect(binds[1] as number).toBeLessThanOrEqual(now + 61000);
    expect(face.current_skin).toBe("nebula_purple");
    expect(face.selected_skin).toBe("nebula_purple");
    expect(face.price).toBeNull();
    expect(face.purchasable).toBe(false);
    expect(JSON.stringify(face)).not.toContain("�");
  });
});

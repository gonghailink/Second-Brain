import { describe, expect, it } from "vitest";
import { planMatrixGroupChat } from "../../src/lib/matrix-group-chat-core";
import { GROUP_QUOTAS } from "../../src/lib/group-quota-core";
import { buildCockpitBackendsBatch10, MEMBERSHIP_ADVANCED_FEATURES } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import client from "../../public/js/membership-matrix-group-chat.js";
import { readFileSync } from "node:fs";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;

describe("matrix group chat paid, single chat free (price=null)", () => {
  it("ordinary user: single chat free, group chat off, no matrix dev/use", () => {
    const r = planMatrixGroupChat({ role: "member", entitlements: {} }) as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.single.allowed).toBe(true);
    expect(r.single.tier).toBe("basic_free");
    expect(r.group.allowed).toBe(false);
    expect(r.group.feature).toBe("matrix_social");
    expect(r.group.reason).toBe("matrix_group_paid_off");
    expect(r.group.price).toBeNull();
    expect(r.group.purchasable).toBe(false);
    expect(r.matrix_dev_use.allowed).toBe(false);
  });

  it("matrix_social entitlement opens group + dev/use; garbage fails closed; admin superset", () => {
    const r = planMatrixGroupChat({ role: "member", entitlements: { matrix_social: true } }) as any;
    expect(r.group.allowed).toBe(true);
    expect(r.matrix_dev_use.allowed).toBe(true);
    expect(r.single.allowed).toBe(true);
    const g = planMatrixGroupChat({ role: "member", entitlements: { matrix_social: "yes" } as never }) as any;
    expect(g.group.allowed).toBe(false);
    expect(g.matrix_dev_use.allowed).toBe(false);
    const a = planMatrixGroupChat({ role: "admin", entitlements: {} }) as any;
    expect(a.group.allowed).toBe(true);
    expect(a.matrix_dev_use.allowed).toBe(true);
  });

  it("backend face whitelisted, matrix_social stays advanced, member default off", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("matrix_group_chat");
    expect(MEMBERSHIP_ADVANCED_FEATURES).toContain("matrix_social");
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const r = (await b.matrix_group_chat({ session: member })) as any;
    expect(r.single.allowed).toBe(true);
    expect(r.group.allowed).toBe(false);
    expect(r.price).toBeNull();
    const ra = (await b.matrix_group_chat({ session: admin })) as any;
    expect(ra.group.allowed).toBe(true);
  });

  it("frontend validates fail-closed and renders 单聊/群聊", () => {
    const r = planMatrixGroupChat({ role: "member", entitlements: {} }) as any;
    const html = client.renderMatrixGroupChat(r);
    expect(html).toContain("单聊");
    expect(html).toContain("群聊");
    expect(html).toContain("付费");
    expect(html).toContain("价格待定");
    for (const bad of [
      { ...r, price: 9 },
      { ...r, purchasable: true },
      { ...r, single: { ...r.single, allowed: false } },
      { ...r, group: { ...r.group, price: 5 } },
      { ...r, matrix_dev_use: { ...r.matrix_dev_use, allowed: true } },
      null,
    ]) expect(() => client.validateMatrixGroupChat(bad)).toThrow("bad_matrix_group_chat_response");
    const page = readFileSync("public/index.html", "utf8");
    expect(page).toContain('id="cockpit-membership-matrix-group-chat"');
    expect(page).toContain('<script src="js/membership-matrix-group-chat.js" defer></script>');
  });
});

describe("中等群聊有限制 高级矩阵 (掌舵人 2026-12-23)", () => {
  it("普通单聊, 中等(iot)小群有限无矩阵, 高级矩阵群", () => {
    const b = planMatrixGroupChat({ role: "member", entitlements: {} }) as any;
    expect(b.current_tier).toBe("basic");
    expect(b.group.level).toBe("none"); expect(b.group.max_groups).toBe(0);
    const m = planMatrixGroupChat({ role: "member", entitlements: { iot_connect: true } }) as any;
    expect(m.current_tier).toBe("medium");
    expect(m.group.allowed).toBe(true); expect(m.group.level).toBe("limited");
    expect(m.group.max_groups).toBe(1); expect(m.group.max_members).toBe(10);
    expect(m.group.multi_ai).toBe(false); expect(m.matrix_dev_use.allowed).toBe(false);
    const a = planMatrixGroupChat({ role: "member", entitlements: { iot_connect: true, data_interface: true } }) as any;
    expect(a.current_tier).toBe("advanced");
    expect(a.group.level).toBe("matrix"); expect(a.group.multi_ai).toBe(true);
    expect(a.group.max_groups).toBe(10);
    expect(a.group.max_members).toBeGreaterThan(m.group.max_members);
    expect(a.matrix_dev_use.allowed).toBe(true);
    for (const r of [b, m, a]) for (const t of r.tiers) expect(t.max_groups).toBe(GROUP_QUOTAS[t.tier as keyof typeof GROUP_QUOTAS]);
    for (const r of [b, m, a]) { expect(r.price).toBeNull(); expect(r.purchasable).toBe(false); expect(r.tiers).toHaveLength(3); }
  });
  it("frontend renders三档限制, 中等冒充矩阵整包拒", () => {
    const m = planMatrixGroupChat({ role: "member", entitlements: { iot_connect: true } }) as any;
    const html = client.renderMatrixGroupChat(m);
    expect(html).toContain("中等"); expect(html).toContain("有限"); expect(html).toContain("高级");
    const bad = JSON.parse(JSON.stringify(m)); bad.group.multi_ai = true;
    expect(() => client.validateMatrixGroupChat(bad)).toThrow("bad_matrix_group_chat_response");
    const bad2 = JSON.parse(JSON.stringify(m)); bad2.tiers[1].max_members = 999;
    const bad3 = JSON.parse(JSON.stringify(m)); bad3.tiers[1].max_groups = -1; // 数值可设置, 负数/破单调才拒
    expect(() => client.validateMatrixGroupChat(bad3)).toThrow("bad_matrix_group_chat_response");
    const bad4 = JSON.parse(JSON.stringify(m)); bad4.tiers[2].max_groups = 0; // 高档低于中档破超集单调
    expect(() => client.validateMatrixGroupChat(bad4)).toThrow("bad_matrix_group_chat_response");
    expect(() => client.validateMatrixGroupChat(bad2)).toThrow("bad_matrix_group_chat_response");
  });
});

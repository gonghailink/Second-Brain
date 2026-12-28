import { describe, expect, it } from "vitest";
import {
  dataPackReclaimNotice, planDataPackReclaims,
} from "../../src/lib/membership-data-pack-reclaim-core";

const NOW = Date.UTC(2026, 11, 28);
const PAST = NOW - 86_400_000;

describe("data pack reclaim category dimension T3", () => {
  it("category-keyed and explicit stored class ride the reclaim plan", () => {
    const plans = planDataPackReclaims([
      { feature: "data_pack:energy", action: "grant",
        expires_at: PAST, order_id: "ord-1", category_id: "energy" },
      { feature: "data_pack:pro-bundle", action: "grant",
        expires_at: PAST, category_id: "trade" },
      { feature: "data_pack:plain", action: "grant", expires_at: PAST },
    ], NOW);
    const byPack = new Map(plans.map((p) => [p.pack, p]));
    expect(byPack.get("energy")!.category_id).toBe("energy");
    expect(byPack.get("energy")!.category_feature)
      .toBe("data_category:energy");
    expect(byPack.get("energy")!.category_label_zh).toBe("能源");
    expect(byPack.get("energy")!.summary_zh).toContain("energy（能源）");
    expect(byPack.get("pro-bundle")!.category_id).toBe("trade");
    expect(byPack.get("plain")!.category_id).toBeNull();
    for (const p of plans) {
      expect(p.sellable).toBe(0);
      expect(p.price).toBeNull();
    }
  });

  it("unverifiable stored class never echoes, reclaim still enforces", () => {
    const inherited = Object.create({ category_id: "trade" });
    Object.assign(inherited, { feature: "data_pack:pro-bundle",
      action: "grant", expires_at: PAST });
    const plans = planDataPackReclaims([
      { feature: "data_pack:energy", action: "grant",
        expires_at: PAST, category_id: "trade" },
      { feature: "data_pack:bundle2", action: "grant",
        expires_at: PAST, category_id: "nope" },
      inherited,
    ], NOW);
    expect(plans).toHaveLength(3);
    for (const p of plans) {
      expect(p.category_id).toBeNull();
      expect(p.category_feature).toBeNull();
      expect(p.summary_zh).not.toContain("（能源）");
      expect(p.summary_zh).not.toContain("（贸易）");
    }
  });

  it("notice carries producer category; inconsistent is not producer", () => {
    const base = { source: "data_pack_expired_reclaim", action: "revoke",
      pack: "pro-bundle", reclaimed_expires_at: PAST,
      notification_id: `data-pack-reclaimed:pro-bundle:${PAST}` };
    const notice: any = dataPackReclaimNotice(
      { ...base, category_id: "trade" }, NOW);
    expect(notice.category_id).toBe("trade");
    expect(notice.category_feature).toBe("data_category:trade");
    expect(notice.sellable).toBe(0);
    expect(dataPackReclaimNotice({ ...base, category_id: "nope" }, NOW))
      .toBeNull();
    const legacy: any = dataPackReclaimNotice({
      source: "data_pack_expired_reclaim", action: "revoke",
      pack: "energy", reclaimed_expires_at: PAST,
      notification_id: `data-pack-reclaimed:energy:${PAST}`,
    }, NOW);
    expect(legacy.category_id).toBe("energy");
    expect(legacy.summary_zh).toContain("energy（能源）");
  });
});

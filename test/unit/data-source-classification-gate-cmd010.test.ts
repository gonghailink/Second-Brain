// CMD20261228010 新增数据源分类闸:存量清零不等于增量
// 有闸。每加一个数据源,入册四字段必填硬闸 + 桥接或具名
// 保留二选一;未分类=0 钉进测试,闭合式 已桥+具名保留
// =总卡数。取件不只按后缀:扫 executor/semantic 全部
// *.json,展开 cards[] 嵌套卡(arxiv 漏检教训),顶层带
// source_id 的对象即卡。拒绝的卡不入台账、不计数、不进
// 桥。sellable=0、locks 0/19 不变。
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  CARD_CATEGORY_CLOSED_SET,
  validateCardClassification,
} from "../../src/lib/data-source-card-classification-core";
import {
  bridgeCardToTier,
  tierMappingForCardCategory,
} from "../../src/lib/data-card-tier-bridge-core";

// CMD005 具名保留:不许静默未桥、不许硬凑进空档位行。
// 放行条件:引文分级落字 / 需求证据 / 第二真源+许可核。
const RETAINED: Record<string, { kind: string; cards: number }> = {
  "人道灾害": { kind: "INTERNAL_ONLY", cards: 3 },
  "地理空间": { kind: "INTERNAL_ONLY", cards: 3 },
  "文化图书": { kind: "INTERNAL_ONLY", cards: 3 },
  "通用知识图谱/网页语料": { kind: "INTERNAL_ONLY", cards: 2 },
  "生物生态": { kind: "HOLD", cards: 2 },
  "新闻事件": { kind: "HOLD", cards: 1 },
};

function allCatalogueCards(): unknown[] {
  const dir = join(process.cwd(), "executor/semantic");
  const cards: unknown[] = [];
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) {
    const doc: unknown = JSON.parse(readFileSync(join(dir, f), "utf8"));
    if (!doc || typeof doc !== "object" || Array.isArray(doc)) continue;
    const rec = doc as Record<string, unknown>;
    if (Array.isArray(rec.cards)) cards.push(...rec.cards);
    // 卡判别不靠后缀:source_id + official/分类字段,且不是
    // entries 抓取结果对象(带 entries 数组)。
    else if (typeof rec.source_id === "string" &&
      ("category_primary" in rec ||
        ("official" in rec && !("entries" in rec)))) cards.push(rec);
  }
  return cards;
}

describe("CMD010 classification gate: four fields hard gate", () => {
  const base = {
    category_primary: "能源", category_secondary: null,
    geo_code: "GLOBAL", level: "indicator",
  };
  it("valid four fields pass, sellable stays 0", () => {
    for (const geo of ["GB", "EU", "GLOBAL"])
      expect(validateCardClassification(
        { ...base, geo_code: geo }).ok).toBe(true);
    expect(validateCardClassification(
      { ...base, category_secondary: "环境气候" }).ok).toBe(true);
    expect(validateCardClassification(base).sellable).toBe(0);
  });
  it("each missing/unknown field rejects by name", () => {
    const cases: Array<[Record<string, unknown>, string]> = [
      [{ ...base, category_primary: undefined },
        "unknown_category_primary"],
      [{ ...base, category_primary: "军事" },
        "unknown_category_primary"],
      [{ ...base, category_secondary: undefined },
        "unknown_category_secondary"],
      [{ ...base, category_secondary: "军事" },
        "unknown_category_secondary"],
      [{ ...base, category_secondary: "能源" },
        "unknown_category_secondary"],
      [{ ...base, geo_code: undefined }, "invalid_geo_code"],
      [{ ...base, geo_code: "global" }, "invalid_geo_code"],
      [{ ...base, geo_code: "GBR" }, "invalid_geo_code"],
      [{ ...base, level: undefined }, "invalid_level"],
      [{ ...base, level: "api" }, "invalid_level"],
    ];
    for (const [card, error] of cases) {
      const v = validateCardClassification(card);
      expect(v.ok).toBe(false);
      if (!v.ok) expect(v.error).toBe(error);
      expect(v.sellable).toBe(0);
    }
    expect(validateCardClassification(null).ok).toBe(false);
    expect(validateCardClassification({ cards: [] }).ok).toBe(false);
  });
  it("rejected card never enters the bridge", () => {
    const v = bridgeCardToTier({
      card: { ...base, category_primary: "军事" }, tier: "free",
    });
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.error).toBe("unknown_category_primary");
    expect(v.sellable).toBe(0);
  });
});

describe("CMD010 classification gate: catalogue closure", () => {
  it("unclassified=0 and bridged+retained=total over all cards", () => {
    const cards = allCatalogueCards();
    let unclassified = 0, bridged = 0, retained = 0;
    const retainedByCat = new Map<string, number>();
    for (const card of cards) {
      const v = validateCardClassification(card);
      if (!v.ok) { unclassified++; continue; }
      if (tierMappingForCardCategory(v.category_primary)) bridged++;
      else if (RETAINED[v.category_primary]) {
        retained++;
        retainedByCat.set(v.category_primary,
          (retainedByCat.get(v.category_primary) ?? 0) + 1);
      }
    }
    // 闭合式:每张卡要么已桥、要么具名保留,无静默未桥
    expect(unclassified).toBe(0);
    expect(bridged + retained).toBe(cards.length);
    expect(cards.length).toBe(214);
    expect(bridged).toBe(200);
    expect(retained).toBe(14);
    for (const [cat, spec] of Object.entries(RETAINED))
      expect(retainedByCat.get(cat)).toBe(spec.cards);
  });
  it("every closed-set category is bridged or named-retained", () => {
    for (const cat of CARD_CATEGORY_CLOSED_SET) {
      const bridged = tierMappingForCardCategory(cat) !== null;
      const retained = cat in RETAINED;
      expect(bridged !== retained).toBe(true); // 二选一,不双占
    }
    expect(CARD_CATEGORY_CLOSED_SET.length).toBe(17);
  });
  it("retained category rejects at bridge by name, portal caps", () => {
    const held = bridgeCardToTier({
      card: {
        category_primary: "生物生态", category_secondary: null,
        geo_code: "GLOBAL", level: "dataset",
      },
      tier: "free",
    });
    expect(held.ok).toBe(false);
    if (!held.ok)
      expect(held.error).toBe("card_category_not_yet_bridged");
    const portal = bridgeCardToTier({
      card: {
        category_primary: "政府公共", category_secondary: null,
        geo_code: "GB", level: "portal",
      },
      tier: "free",
    });
    expect(portal.ok).toBe(true);
    if (portal.ok) {
      expect(portal.depth).toBe("headline");
      expect(portal.deep_blocker).toBe("portal_topic_unexpanded");
      expect(portal.supply_ready).toBe(false);
      expect(portal.sellable).toBe(0);
    }
  });
});

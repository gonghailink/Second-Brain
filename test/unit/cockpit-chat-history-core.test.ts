import { describe, expect, it } from "vitest";
import {
  CHAT_HISTORY_GROUPS,
  CHAT_HISTORY_SORTS,
  chatHistoryCss,
  chatHistorySummary,
  currentChatHistoryClaim,
  planCockpitChatHistory,
  validateChatHistoryClaim,
} from "../../src/lib/cockpit-chat-history-core";

describe("cockpit chat history strict validation", () => {
  it("current claim passes, empty history, facade strictly false", () => {
    const v = validateChatHistoryClaim(currentChatHistoryClaim());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(v.defects).toEqual([]);
    expect(currentChatHistoryClaim().visible_count).toBe(0);
    expect(currentChatHistoryClaim().pinned_count).toBe(0);
    expect(currentChatHistoryClaim().accepted).toBe(false);
    expect(currentChatHistoryClaim().price).toBeNull();
    expect(chatHistorySummary(currentChatHistoryClaim()))
      .toBe("对话历史 · 暂无记录");
    expect(chatHistoryCss(currentChatHistoryClaim())).toBe("");
  });

  it("boundary values and all sort/group modes pass", () => {
    const base = currentChatHistoryClaim();
    for (const patch of [
      { max_items: 1, visible_count: 1, pinned_count: 1 },
      { max_items: 500, visible_count: 500, pinned_count: 50 },
      { item_height_px: 36 }, { item_height_px: 96 },
      { gap_px: 0 }, { gap_px: 24 }, { gap_px: 6.5 },
      { retention_days: 1 }, { retention_days: 3650 },
      { enabled: false }, { show_search: false },
      { show_timestamps: false },
      ...CHAT_HISTORY_SORTS.map((sort_mode) => ({ sort_mode })),
      ...CHAT_HISTORY_GROUPS.map((group_mode) => ({ group_mode })),
    ]) {
      expect(validateChatHistoryClaim({ ...base, ...patch }).ok).toBe(true);
    }
  });

  it("rejects out-of-range / non-integer / non-finite numbers", () => {
    const base = currentChatHistoryClaim();
    for (const patch of [
      { max_items: 0 }, { max_items: 501 }, { max_items: 10.5 },
      { visible_count: -1 }, { visible_count: 501 },
      { pinned_count: -1 }, { pinned_count: 51 },
      { item_height_px: 35 }, { item_height_px: 97 },
      { item_height_px: 56.5 },
      { gap_px: -1 }, { gap_px: 25 },
      { retention_days: 0 }, { retention_days: 3651 },
      { retention_days: 30.5 },
      { max_items: "100" }, { visible_count: true },
      { gap_px: NaN }, { retention_days: Infinity },
      { item_height_px: null }, { pinned_count: "0" },
    ]) {
      expect(validateChatHistoryClaim({ ...base, ...patch }).ok).toBe(false);
    }
  });

  it("rejects visible>pinned/max mismatches (计数不冒充)", () => {
    const base = currentChatHistoryClaim();
    expect(validateChatHistoryClaim(
      { ...base, max_items: 10, visible_count: 11 }).ok).toBe(false);
    expect(validateChatHistoryClaim(
      { ...base, visible_count: 3, pinned_count: 4 }).ok).toBe(false);
    expect(validateChatHistoryClaim(
      { ...base, visible_count: 0, pinned_count: 1 }).ok).toBe(false);
    expect(validateChatHistoryClaim(
      { ...base, max_items: 10, visible_count: 10, pinned_count: 10 }).ok)
      .toBe(true);
  });

  it("rejects non-boolean switches and non-allowlist modes", () => {
    const base = currentChatHistoryClaim();
    for (const k of ["enabled", "show_search", "show_timestamps"]) {
      for (const bad of [1, 0, "true", null, []]) {
        expect(validateChatHistoryClaim({ ...base, [k]: bad }).ok).toBe(false);
      }
    }
    for (const bad of ["popular", "RECENT", "", null, 0]) {
      expect(validateChatHistoryClaim({ ...base, sort_mode: bad }).ok)
        .toBe(false);
    }
    for (const bad of ["month", "DAY", "", null, 0]) {
      expect(validateChatHistoryClaim({ ...base, group_mode: bad }).ok)
        .toBe(false);
    }
  });

  it("rejects facade/accepted/price claims (未完成不冒充)", () => {
    const base = currentChatHistoryClaim();
    for (const patch of [
      { facade_ready: true }, { facade_ready: 1 }, { facade_ready: "false" },
      { accepted: true }, { accepted: 0 },
      { price: 0 }, { price: false }, { price: 9.9 },
    ]) {
      const v = validateChatHistoryClaim({ ...base, ...patch });
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("rejects missing, extra, homoglyph, zero-width, fullwidth keys", () => {
    const base: Record<string, unknown> = { ...currentChatHistoryClaim() };
    const missing = { ...base };
    delete missing.retention_days;
    expect(validateChatHistoryClaim(missing).ok).toBe(false);
    expect(validateChatHistoryClaim({ ...base, presented: false }).ok)
      .toBe(false);
    expect(validateChatHistoryClaim({ ...base, sent: true }).ok).toBe(false);
    const homo = { ...base };
    delete homo.accepted;
    homo["accepteԁ"] = true; // Cyrillic ԁ U+0501
    expect(validateChatHistoryClaim(homo).ok).toBe(false);
    const homoT = { ...base };
    delete homoT.retention_days;
    homoT["retenтion_days"] = 365; // Cyrillic т U+0442
    expect(validateChatHistoryClaim(homoT).ok).toBe(false);
    expect(validateChatHistoryClaim({ ...base, "gap_px​": 6 }).ok)
      .toBe(false);
    expect(validateChatHistoryClaim({ ...base, "ｇap_px": 6 }).ok).toBe(false);
  });

  it("fail-closed on non-object input, never throws", () => {
    for (const bad of [null, undefined, 42, "history", true, [],
                       [currentChatHistoryClaim()], new Date()]) {
      const v = validateChatHistoryClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    expect(chatHistorySummary(null)).toBe("");
    expect(chatHistoryCss(null)).toBe("");
  });

  it("summary/css only when valid, enabled, has records", () => {
    const claim = { ...currentChatHistoryClaim(),
                    visible_count: 12, pinned_count: 2 };
    expect(chatHistorySummary(claim)).toBe("对话历史 · 12 条 · 置顶 2 · recent");
    const css = chatHistoryCss(claim);
    expect(css).toContain("grid-auto-rows:56px");
    expect(css).toContain("row-gap:6px");
    expect(chatHistorySummary({ ...claim, enabled: false })).toBe("");
    expect(chatHistoryCss({ ...claim, enabled: false })).toBe("");
    expect(chatHistorySummary({ ...claim, visible_count: 999 })).toBe("");
  });

  it("plan strict: defaults, reducedMotion, bad opts rejected", () => {
    const plan = planCockpitChatHistory();
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.facade_ready).toBe(false);
      expect(plan.accepted).toBe(false);
      expect(plan.price).toBeNull();
      expect(plan.purchasable).toBe(false);
      expect(plan.summary).toBe("对话历史 · 暂无记录");
    }
    const still = planCockpitChatHistory({ reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) expect(still.summary).toBe("");
    const filled = planCockpitChatHistory(
      { visibleCount: 5, pinnedCount: 1, sortMode: "title" });
    expect(filled.ok).toBe(true);
    if (filled.ok) expect(filled.css).toContain("grid-auto-rows:56px");
    for (const bad of [
      { maxItems: 0 }, { visibleCount: 501 }, { pinnedCount: 1 },
      { visibleCount: 2, pinnedCount: 3 }, { itemHeightPx: 10 },
      { gapPx: "6" }, { retentionDays: 0 }, { sortMode: "popular" },
      { groupMode: "month" }, { showSearch: "yes" },
      { reducedMotion: "yes" }, { facade_ready: true },
      { accepteԁ: false },
    ] as never[]) {
      expect(planCockpitChatHistory(bad).ok).toBe(false);
    }
    expect(planCockpitChatHistory(null as never).ok).toBe(false);
  });
});

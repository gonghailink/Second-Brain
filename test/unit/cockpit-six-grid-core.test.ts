import { describe, expect, it } from "vitest";
import {
  currentSixGridClaim,
  planCockpitSixGrid,
  sixGridCells,
  validateSixGridClaim,
} from "../../src/lib/cockpit-six-grid-core";

const clone = () => JSON.parse(JSON.stringify(currentSixGridClaim()));

describe("cockpit-six-grid-core", () => {
  it("当前声明过校验, 六格按 slot 排布", () => {
    const claim = currentSixGridClaim();
    expect(validateSixGridClaim(claim).ok).toBe(true);
    const cells = sixGridCells(claim);
    expect(cells.map((c) => c.slot)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(cells.filter((c) => c.locked)).toHaveLength(2);
  });

  it("四布局逐一合法, 未知布局拒", () => {
    for (const layout of ["2x3", "3x2", "1x6", "6x1"]) {
      const c = clone(); c.layout = layout;
      expect(validateSixGridClaim(c).ok).toBe(true);
    }
    for (const layout of ["2X3", "4x2", "", 6, null]) {
      const c = clone(); c.layout = layout;
      expect(validateSixGridClaim(c).ok).toBe(false);
    }
  });

  it("边界值过, 越界/非整数/非有限拒", () => {
    const ok = clone(); ok.gap_px = 0; ok.cell_min_px = 80;
    expect(validateSixGridClaim(ok).ok).toBe(true);
    const ok2 = clone(); ok2.gap_px = 32; ok2.cell_min_px = 480;
    expect(validateSixGridClaim(ok2).ok).toBe(true);
    for (const [k, v] of [
      ["gap_px", -1], ["gap_px", 33], ["gap_px", NaN],
      ["gap_px", Infinity], ["cell_min_px", 79],
      ["cell_min_px", 481], ["cell_min_px", 160.5],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateSixGridClaim(c).ok).toBe(false);
    }
  });

  it("字符串数/boolean 冒充数与非 boolean 拒", () => {
    for (const [k, v] of [
      ["gap_px", "12"], ["cell_min_px", "160"], ["gap_px", true],
      ["enabled", 1], ["enabled", "true"], ["self_settable", 0],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateSixGridClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/price 冒充拒", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["facade_ready", 0],
      ["accepted", true], ["price", 0], ["price", "null"],
      ["price", undefined],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateSixGridClaim(c).ok).toBe(false);
    }
  });

  it("缺失/多余/同形字/零宽/全角键拒, 格级同严", () => {
    const missing = clone(); delete missing.layout;
    expect(validateSixGridClaim(missing).ok).toBe(false);
    const extra = clone(); extra.purchasable = true;
    expect(validateSixGridClaim(extra).ok).toBe(false);
    const cyr = clone(); cyr["layouт"] = "2x3"; // 西里尔 т
    expect(validateSixGridClaim(cyr).ok).toBe(false);
    const zw = clone(); zw["lay​out"] = "2x3"; // 零宽
    expect(validateSixGridClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｌayout"] = "2x3"; // 全角
    expect(validateSixGridClaim(fw).ok).toBe(false);
    const cellExtra = clone(); cellExtra.cells[0].price = 1;
    expect(validateSixGridClaim(cellExtra).ok).toBe(false);
    const cellMissing = clone(); delete cellMissing.cells[0].slot;
    expect(validateSixGridClaim(cellMissing).ok).toBe(false);
  });

  it("六格恰六/slot 覆盖不重复/内容白名单", () => {
    const five = clone(); five.cells = five.cells.slice(0, 5);
    expect(validateSixGridClaim(five).ok).toBe(false);
    const dup = clone(); dup.cells[5].slot = 1;
    expect(validateSixGridClaim(dup).ok).toBe(false);
    const badSlot = clone(); badSlot.cells[0].slot = 7;
    expect(validateSixGridClaim(badSlot).ok).toBe(false);
    const badType = clone(); badType.cells[0].content_type = "video";
    expect(validateSixGridClaim(badType).ok).toBe(false);
    const badBool = clone(); badBool.cells[0].locked = 0;
    expect(validateSixGridClaim(badBool).ok).toBe(false);
  });

  it("全藏拒, 藏锁定格冒充全开放拒", () => {
    const allHidden = clone();
    allHidden.cells.forEach((c: { visible: boolean }) => { c.visible = false; });
    expect(validateSixGridClaim(allHidden).ok).toBe(false);
    const hideLocked = clone(); hideLocked.cells[5].visible = false;
    expect(validateSixGridClaim(hideLocked).ok).toBe(false);
    const hideOpen = clone(); hideOpen.cells[0].visible = false;
    expect(validateSixGridClaim(hideOpen).ok).toBe(true);
  });

  it("非对象 fail-closed, disabled 出空排布", () => {
    for (const v of [null, undefined, 42, "x", [], true]) {
      expect(validateSixGridClaim(v).ok).toBe(false);
      expect(sixGridCells(v)).toEqual([]);
    }
    const off = clone(); off.enabled = false;
    expect(validateSixGridClaim(off).ok).toBe(true);
    expect(sixGridCells(off)).toEqual([]);
  });

  it("plan 严格: 合法规划, 坏 opts 拒", () => {
    const p = planCockpitSixGrid({ layout: "3x2", reducedMotion: true });
    expect(p.ok).toBe(true);
    expect(p.purchasable).toBe(false);
    expect(p.claim?.layout).toBe("3x2");
    expect(planCockpitSixGrid(undefined).ok).toBe(true);
    expect(planCockpitSixGrid({ layout: "9x9" }).ok).toBe(false);
    expect(planCockpitSixGrid({ selfSettable: 1 }).ok).toBe(false);
    expect(planCockpitSixGrid({ price: 1 }).ok).toBe(false);
    expect(planCockpitSixGrid({ "layouт": "2x3" }).ok).toBe(false);
    expect(planCockpitSixGrid(null).ok).toBe(false);
  });
});

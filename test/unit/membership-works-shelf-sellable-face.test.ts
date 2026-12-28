import { describe, expect, it } from "vitest";
import { planWorksShelfFace } from "../../src/lib/membership-works-shelf-face-core";
const NOW = 1_798_000_000_000;
const db = { prepare: () => ({ bind: () => ({ all: async () => ({ results: [] }) }) }) };
describe("works shelf sellable face", () => {
  it("every shape carries sellable=0 hard gate", async () => {
    const ok:any = await planWorksShelfFace(db as never,{userId:"u1",role:"user"},undefined,undefined,NOW);
    expect([ok.ok,ok.price,ok.sellable,ok.purchasable]).toEqual([true,null,0,false]);
    const badKind:any = await planWorksShelfFace(db as never,{userId:"u1",role:"user"},undefined,"video",NOW);
    expect([badKind.ok,badKind.reason,badKind.sellable,badKind.purchasable]).toEqual([false,"unknown_work_kind",0,false]);
    const other:any = await planWorksShelfFace(db as never,{userId:"u1",role:"user"},"u2",undefined,NOW);
    expect([other.ok,other.reason,other.sellable]).toEqual([false,"cannot_read_other_user",0]);
    const dirty:any = await planWorksShelfFace(db as never,{userId:"u1",role:"admin"},"bad\ud800",undefined,NOW);
    expect([dirty.ok,dirty.sellable,JSON.stringify(dirty).includes("\ufffd")]).toEqual([false,0,false]);
  });
});

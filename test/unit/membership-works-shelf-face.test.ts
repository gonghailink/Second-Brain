import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-works-shelf.js";
import { planWorksShelfFace, classifyWork } from "../../src/lib/membership-works-shelf-face-core";
import { appendAccountRecord } from "../../src/lib/membership-account-record-core";
const NOW = Date.parse("2026-12-23T00:00:00Z");
function ledger(tier="medium"){let rows:any[]=[];const add=(e:any)=>{const r:any=appendAccountRecord(rows,e);expect(r.ok).toBe(true);rows=r.ledger;};
add({accountId:"u1",kind:"register",at:"2026-12-01T00:00:00Z",tier:"free",detailZh:"注册"});
if(tier!=="free")add({accountId:"u1",kind:"upgrade",at:"2026-12-02T00:00:00Z",tier,detailZh:"升级",expiresAt:"2027-12-02T00:00:00Z"});return rows;}
const dbOf=(rows:any[],entries:any[])=>({prepare:(sql:string)=>({bind:(...a:any[])=>({all:async()=>({results:sql.includes("FROM entries")?entries:rows.filter(r=>r.account_id===a[0])})})})});
const entries=[
 {id:"e1",content:"# 季度报告\n正文不外露",tags:'["doc"]',source:"api",created_at:600},
 {id:"e2",content:"销售表",tags:'["spreadsheet","xlsx"]',source:"api",created_at:500},
 {id:"e3",content:"融资演示",tags:'["演示"]',source:"api",created_at:400},
 {id:"e4",content:"合同终稿",tags:'["pdf"]',source:"upload",created_at:300},
 {id:"e5",content:"海报",tags:'["图片"]',source:"api",created_at:200},
 {id:"e6",content:"随记",tags:"bad-json",source:"api",created_at:100},
];
describe("works shelf face",()=>{
 it("five shelves in one place, title only",async()=>{
  const r:any=await planWorksShelfFace(dbOf(ledger(),entries) as any,{userId:"u1",role:"member"},undefined,undefined,NOW);
  expect(r.ok).toBe(true);expect(r.price).toBeNull();expect(r.purchasable).toBe(false);
  expect(r.counts).toEqual({document:2,spreadsheet:1,presentation:1,pdf:1,image:1});
  expect(r.shelves.map((s:any)=>s.kind)).toEqual(["document","spreadsheet","presentation","pdf","image"]);
  expect(r.shelves[1].items[0].title).toBe("销售表");
  expect(JSON.stringify(r)).not.toContain("正文不外露");
  expect(r.total_count).toBe(6);
 });
 it("kind filter + unknown kind refused",async()=>{
  const r:any=await planWorksShelfFace(dbOf(ledger(),entries) as any,{userId:"u1",role:"member"},undefined,"pdf",NOW);
  expect(r.items.map((i:any)=>i.id)).toEqual(["e4"]);expect(r.filter_kind).toBe("pdf");
  const bad:any=await planWorksShelfFace(dbOf(ledger(),entries) as any,{userId:"u1",role:"member"},undefined,"video",NOW);
  expect(bad).toEqual({ok:false,reason:"unknown_work_kind",price:null});
 });
 it("free basic limit, other user refused, classify by source ext",async()=>{
  const many=Array.from({length:25},(_,i)=>({id:"m"+i,content:"作品"+i,tags:'["doc"]',source:"api",created_at:i}));
  const r:any=await planWorksShelfFace(dbOf(ledger("free"),many) as any,{userId:"u1",role:"member"},undefined,undefined,NOW);
  expect(r.items.length).toBe(20);expect(r.truncated).toBe(true);expect(r.total_count).toBe(25);
  const other:any=await planWorksShelfFace(dbOf(ledger(),entries) as any,{userId:"u1",role:"member"},"u2",undefined,NOW);
  expect(other.ok).toBe(false);
  expect(classifyWork('[]',"file:report.pdf")).toBe("pdf");
  expect(classifyWork('["csv"]',"api")).toBe("spreadsheet");
 });
 it("frontend renders shelves, malformed refused",async()=>{
  const r:any=await planWorksShelfFace(dbOf(ledger(),entries) as any,{userId:"u1",role:"member"},undefined,undefined,NOW);
  const html=client.renderWorksShelf(r);
  expect(html).toContain("作品架");expect(html).toContain("表格");expect(html).toContain("销售表");
  const fetchFn=async()=>({ok:true,json:async()=>({result:{...r,counts:{...r.counts,pdf:9}}})});
  await expect(client.callWorksShelf(fetchFn)).rejects.toThrow();
 });
});

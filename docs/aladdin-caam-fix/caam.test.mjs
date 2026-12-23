// CAAM 两段式解析测试（2026-12-24）运行：node --test tests/caam.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, rmSync } from "node:fs";
const src = readFileSync(new URL("../worker.js", import.meta.url), "utf8");
const tmpUrl = new URL("./.worker-caam.mjs", import.meta.url);
writeFileSync(tmpUrl, src);
const W = await import(tmpUrl);
rmSync(tmpUrl);
const { parseCAAMList, parseCAAMDetail } = W;

test("list: 筛产销标题最新一篇", () => {
  const html = `<a href="/chn/4/cate_30/con_1.html">2026年10月汽车产销情况简析</a>
  <a href="con_2.html">2026年11月汽车产销情况简析</a><a href="x.html">2026年11月行业新闻</a>`;
  const arts = parseCAAMList(html, "https://www.caam.org.cn/chn/4/cate_30/list_1.html");
  assert.equal(arts.length, 2);
  assert.equal(arts[0].month, 11);
  assert.match(arts[0].href, /con_2\.html$/);
});
test("detail: 产销双取 production/sales", () => {
  const pts = parseCAAMDetail("<p>2026年11月，汽车产销分别完成353.2万辆和342.9万辆。</p>", 2026, 11);
  assert.deepEqual(pts.map(p => [p.metric, p.value, p.ts]),
    [["caam.production_monthly", 353.2, "2026-11-01"], ["caam.sales_monthly", 342.9, "2026-11-01"]]);
});
test("detail: 累计段不冒充当月", () => {
  const html = "<p>2026年1-11月，汽车产销分别完成3000万辆和2900万辆。2026年11月，汽车产销分别完成353.2万辆和342.9万辆。</p>";
  const pts = parseCAAMDetail(html, 2026, 11);
  assert.equal(pts[1].value, 342.9);
});
test("detail: 标签隔断+备式销量", () => {
  const pts = parseCAAMDetail("<p>当月销量<span>342.9</span>万辆</p>", 2026, 11);
  assert.equal(pts.length, 1); assert.equal(pts[0].value, 342.9);
});
test("detail: 标题-only 零点", () => {
  assert.deepEqual(parseCAAMDetail("<h1>2026年11月汽车产销情况简析</h1>", 2026, 11), []);
});
test("detail: 销售汽车备式", () => {
  const pts = parseCAAMDetail("<p>11月销售汽车342.9万辆</p>", 2026, 11);
  assert.equal(pts[0].value, 342.9);
});

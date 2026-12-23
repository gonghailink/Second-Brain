// CAAC/CCMA 期次解析修复测试（2026-12-24）运行：node --test tests/caac-ccma.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, rmSync } from "node:fs";
const src = readFileSync(new URL("../worker.js", import.meta.url), "utf8");
const tmpUrl = new URL("./.worker-caac-ccma.mjs", import.meta.url);
writeFileSync(tmpUrl, src);
const W = await import(tmpUrl);
rmSync(tmpUrl);
const { parseCAACList, ccmaLock, ccmaParseAll, ccmaStripHtml, ccmaNormalize } = W;

test("caac list: MOT镜像栏目筛期次直链PDF", () => {
  const html = `<a href="./202612/P020261221548096418240.pdf">\n 中国民航2026年11月份主要生产指标统计\n</a>
  <a href="./202611/P020261123336433002345.pdf">中国民航2026年10月份主要生产指标统计</a>
  <a href="./202612/other.pdf">其他统计</a>`;
  const items = parseCAACList(html, "https://www.mot.gov.cn/shuju/tongjishuju/minhang/index.html");
  assert.equal(items.length, 2);
  assert.equal(items[1].key, 202611);
  assert.match(items[1].url, /202612\/P020261221548096418240\.pdf$/);
});
test("caac list: 空页零期", () => {
  assert.deepEqual(parseCAACList("<html>404</html>", "https://www.mot.gov.cn/"), []);
});

const core = (yoy, total = 20600) => ({
  "ccma.excavator_sales_total": total, "ccma.excavator_sales_total_yoy": yoy,
  "ccma.excavator_sales_domestic": 9393, "ccma.excavator_sales_domestic_yoy": -4.56,
  "ccma.excavator_sales_export": 11207, "ccma.excavator_sales_export_yoy": 10,
});
test("ccma lock: 镜像同比1位舍入不熔断", () => {
  const r = ccmaLock({ official: { url: "o", parsed: core(2.86) }, sina: { url: "s", parsed: core(2.9) } });
  assert.equal(r.conflict, null);
  assert.equal(r.lock, "official+mirrors");
  assert.equal(r.final["ccma.excavator_sales_total_yoy"], 2.86);
});
test("ccma lock: 台数真分歧照熔断", () => {
  const r = ccmaLock({ official: { url: "o", parsed: core(2.86) }, sina: { url: "s", parsed: core(2.86, 20700) } });
  assert.equal(r.lock, "FUSED");
  assert.equal(r.conflict.metric, "ccma.excavator_sales_total");
});
test("ccma lock: 同比真分歧超容差熔断", () => {
  const r = ccmaLock({ official: { url: "o", parsed: core(2.86) }, sina: { url: "s", parsed: core(3.4) } });
  assert.equal(r.lock, "FUSED");
});
test("ccma lock: 官方独腿过锁", () => {
  const r = ccmaLock({ official: { url: "o", parsed: core(2.86) } });
  assert.equal(r.lock, "official_only");
  assert.equal(Object.keys(r.final).length, 6);
});
test("ccma parse: 11月快报一文式核心6值", () => {
  const txt = "2026年11月，销售各类挖掘机20600台，同比增长2.86%。国内市场销量9393台，同比下降4.56%；出口量11207台，同比增长10%。";
  const p = ccmaNormalize(ccmaParseAll(ccmaStripHtml(`<p>${txt}</p>`)));
  assert.equal(p["ccma.excavator_sales_total"], 20600);
  assert.equal(p["ccma.excavator_sales_domestic_yoy"], -4.56);
  assert.equal(p["ccma.excavator_sales_export"], 11207);
});

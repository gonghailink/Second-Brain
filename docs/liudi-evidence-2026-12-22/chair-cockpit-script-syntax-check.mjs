// 主席亲手件：驾驶舱内嵌脚本语法检查（只编译不执行，不碰 DOM/localStorage）
// 六线并行追加 section，任一节脚本写错都会拖垮整页；本件逐块编译定位坏块。
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

export function checkScripts(html) {
  const blocks = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)];
  const bad = [];
  let line = 1, scanned = 0;
  blocks.forEach((m, i) => {
    for (let j = scanned; j < m.index; j++) if (html[j] === '\n') line++;
    scanned = m.index;
    try { new vm.Script(m[1]); }
    catch (e) { bad.push({ block: i, line, error: String(e.message).slice(0, 160) }); }
  });
  return { scriptBlocks: blocks.length, badCount: bad.length, bad: bad.slice(0, 20), productionReady: false };
}

assert.equal(checkScripts('<script>var a=1;</script>').badCount, 0);
assert.equal(checkScripts('<script>var a=;</script>').badCount, 1);

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, 'mothership-cockpit-slice.html'), 'utf8');
const result = { checkedAt: new Date().toISOString(), chairBuilt: true, cockpitBytes: Buffer.byteLength(html, 'utf8'), ...checkScripts(html) };
writeFileSync(join(here, 'chair-cockpit-script-syntax-evidence-2026-12-22.json'), JSON.stringify(result, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(result, null, 2));

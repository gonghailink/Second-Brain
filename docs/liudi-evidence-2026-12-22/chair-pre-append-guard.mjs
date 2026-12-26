// 主席亲手件：驾驶舱追加前守卫（六线追加新节前必过，防重复门牌号/坏脚本再积）
// 用法：node chair-pre-append-guard.mjs <拟用section-id> [拟追加脚本文件]
// 判定：id 已存在→拒；脚本语法坏→拒；带连字符裸键→拒并点名；
//       本体闭合标签提前/缺失/尾部未收尾/section 开闭不平→拒（2026-12-26 装入，S1 liudi-guard-close-s1-1226）。
// 过=exit0，拒=exit2。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

export function closureProblems(cockpitHtml) {
  // 只对整文档（含 <html）查闭合；片段探针不冒充整文档。
  if (!/<html\b/i.test(cockpitHtml)) return [];
  const problems = [];
  const count = re => [...cockpitHtml.matchAll(re)].length;
  const htmlOpen = count(/<html\b/gi), htmlClose = count(/<\/html\s*>/gi);
  const bodyOpen = count(/<body\b/gi), bodyClose = count(/<\/body\s*>/gi);
  const secOpen = count(/<section\b/gi), secClose = count(/<\/section\s*>/gi);
  if (htmlClose > 1) problems.push(`premature-close:html x${htmlClose}`);
  if (htmlClose === 0) problems.push('missing-close:html');
  if (bodyOpen === 0) problems.push('missing-open:body');
  if (bodyClose > 1) problems.push(`premature-close:body x${bodyClose}`);
  if (bodyClose === 0) problems.push('missing-close:body');
  if (htmlOpen > 1) problems.push(`duplicate-open:html x${htmlOpen}`);
  if (bodyOpen > 1) problems.push(`duplicate-open:body x${bodyOpen}`);
  if (secOpen !== secClose) problems.push(`section-unbalanced:${secOpen}/${secClose}`);
  const firstHtmlClose = cockpitHtml.search(/<\/html\s*>/i);
  if (firstHtmlClose >= 0) {
    const after = cockpitHtml.slice(firstHtmlClose).replace(/^<\/html\s*>/i, '');
    if (after.trim()) problems.push('content-after-html-close');
  }
  if (!/<\/body\s*>\s*<\/html\s*>\s*$/i.test(cockpitHtml)) problems.push('tail-not-closed');
  return problems;
}

export function guard(cockpitHtml, proposedId, scriptText = '') {
  const problems = [...closureProblems(cockpitHtml)];
  if (!proposedId) problems.push('missing-id');
  else if (cockpitHtml.includes(`id="${proposedId}"`)) problems.push(`duplicate-id:${proposedId}`);
  const hyphenKeys = [...scriptText.matchAll(/[{,]\s*([A-Za-z_$][\w$]*-[\w$-]*)\s*:/g)].map(m => m[1]);
  if (hyphenKeys.length) problems.push(`hyphen-bare-keys:${hyphenKeys.join(',')}`);
  if (scriptText) {
    try { new vm.Script(scriptText); }
    catch (e) { problems.push(`script-syntax:${String(e.message).slice(0, 100)}`); }
  }
  return { pass: problems.length === 0, problems };
}

assert.equal(guard('<section id="a">', 'a').pass, false);
assert.equal(guard('<section id="a">', 'b', 'var v={ok:false};').pass, true);
assert.equal(guard('', 'b', 'var v={sixty-firstProven:false};').pass, false);
const healthy = '<html><body><section id="a"></section></body></html>';
assert.equal(guard(healthy, 'b').pass, true);
assert.equal(guard('<html><body></body></html><section id="x"></section>', 'b').pass, false);
assert.equal(guard('<html><body><section id="a"></section>', 'b').pass, false);
assert.equal(guard('<html><body><section id="a"></body></html>', 'b').pass, false);
assert.ok(closureProblems('<html><body></body></html></body></html>').includes('premature-close:body x2'));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const here = dirname(fileURLToPath(import.meta.url));
  const html = readFileSync(join(here, 'mothership-cockpit-slice.html'), 'utf8');
  const scriptText = process.argv[3] ? readFileSync(process.argv[3], 'utf8') : '';
  const r = guard(html, process.argv[2], scriptText);
  console.log(JSON.stringify(r));
  if (!r.pass) process.exitCode = 2;
}

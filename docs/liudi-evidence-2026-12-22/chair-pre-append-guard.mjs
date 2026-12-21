// 主席亲手件：驾驶舱追加前守卫（六线追加新节前必过，防重复门牌号/坏脚本再积）
// 用法：node chair-pre-append-guard.mjs <拟用section-id> [拟追加脚本文件]
// 判定：id 已存在→拒；脚本语法坏→拒；带连字符裸键→拒并点名。过=exit0，拒=exit2。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

export function guard(cockpitHtml, proposedId, scriptText = '') {
  const problems = [];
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

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const here = dirname(fileURLToPath(import.meta.url));
  const html = readFileSync(join(here, 'mothership-cockpit-slice.html'), 'utf8');
  const scriptText = process.argv[3] ? readFileSync(process.argv[3], 'utf8') : '';
  const r = guard(html, process.argv[2], scriptText);
  console.log(JSON.stringify(r));
  if (!r.pass) process.exitCode = 2;
}

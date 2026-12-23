// 主席亲手件 v2：驾驶舱完整性检查 + 重复门牌号定位证据
// 并行六线同改一文件，防重复 section id / 结构破损。只读检查，不改驾驶舱本体；
// productionReady 恒 false，不冒充上线。重复只定位不偷删，修复顺序待指挥官裁。
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';

export function checkCockpit(html) {
  const matches = [...html.matchAll(/<section[^>]*\bid="([^"]+)"/g)];
  const byId = new Map();
  let line = 1, scanned = 0;
  for (const m of matches) {
    for (let i = scanned; i < m.index; i++) if (html[i] === '\n') line++;
    scanned = m.index;
    if (!byId.has(m[1])) byId.set(m[1], []);
    byId.get(m[1]).push(line);
  }
  const duplicates = [...byId.entries()]
    .filter(([, lines]) => lines.length > 1)
    .map(([id, lines]) => ({ id, n: lines.length, lines }));
  const openSections = (html.match(/<section\b/g) ?? []).length;
  const closeSections = (html.match(/<\/section>/g) ?? []).length;
  return {
    bytes: Buffer.byteLength(html, 'utf8'),
    sectionIds: matches.length,
    uniqueSectionIds: byId.size,
    duplicates,
    openSections,
    closeSections,
    sectionDelta: closeSections - openSections,
    balanced: openSections === closeSections,
    productionReady: false,
  };
}

// 自测：重复 id 必须抓出且带行号；不平衡结构必须判不平
const t = checkCockpit('<section id="a"></section>\n<section id="a"></section>\n<section id="b"></section>');
assert.equal(t.sectionIds, 3);
assert.deepEqual(t.duplicates, [{ id: 'a', n: 2, lines: [1, 2] }]);
assert.equal(t.balanced, true);
assert.equal(checkCockpit('<section id="x">').balanced, false);
assert.equal(checkCockpit('<section id="x"></section></section>').sectionDelta, 1);

const here = dirname(fileURLToPath(import.meta.url));
const cockpitPath = join(here, 'mothership-cockpit-slice.html');
const html = readFileSync(cockpitPath, 'utf8');
const result = {
  checkedAt: new Date().toISOString(),
  chairBuilt: true,
  ...checkCockpit(html),
  fileBytes: statSync(cockpitPath).size,
  selfTest: 'pass',
  fixPolicy: 'duplicates located only; no silent deletion; repair order pending commander ruling',
};
const evidencePath = join(here, 'chair-cockpit-integrity-evidence-2026-12-22.json');
writeFileSync(evidencePath, JSON.stringify(result, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(result, null, 2));
console.log('evidence:', evidencePath);
if (result.duplicates.length > 0 || !result.balanced) process.exitCode = 2;

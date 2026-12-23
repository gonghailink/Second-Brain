// CMD202612220013 办理件：星图索引对齐仓内驾驶舱 slice 重建（自包含复跑件）
// 用法：node chair-star-index-rebuild.mjs [--check]
// 分类口径与 cockpit-star-search-enhance-core 一致（标题/id 关键词顺序匹配）。
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';

const CATEGORIES = [
  ['duanshi', /军师|duanshi/], ['erp', /ERP|erp-/], ['ai-call', /AI通话|ai-call/],
  ['collection', /采集|sansuo|83源/], ['semantic', /语义|semantic/],
  ['backup', /备份|backup|truepack/], ['cockpit', /驾驶舱|cockpit|指线|star/],
];
export function categorize(star) {
  const text = `${star?.title ?? ''} ${star?.id ?? ''}`;
  for (const [key, match] of CATEGORIES) if (match.test(text)) return key;
  return 'other';
}
export function buildStars(html) {
  const stars = [];
  for (const m of html.matchAll(/<section[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)(?=<section\b|$)/g)) {
    const title = (m[2].match(/<h[23][^>]*>([^<]+)<\/h[23]>/)?.[1] ?? '').trim();
    stars.push({ id: m[1], title, category: categorize({ id: m[1], title }) });
  }
  return stars;
}
export function cockpitHash(html) {
  return createHash('sha256').update(html, 'utf8').digest('hex').slice(0, 16);
}
assert.equal(categorize({ id: 'duanshi-x', title: '军师' }), 'duanshi');
assert.equal(categorize({ id: 'erp-x', title: 'ERP' }), 'erp');
assert.equal(buildStars('<section id="a"><h2>甲</h2></section><section id="b"><h2>乙</h2></section>').length, 2);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const here = dirname(fileURLToPath(import.meta.url));
  const html = readFileSync(join(here, 'mothership-cockpit-slice.html'), 'utf8');
  const indexPath = join(here, 'chair-star-index-2026-12-22.json');
  const old = existsSync(indexPath) ? JSON.parse(readFileSync(indexPath, 'utf8')) : null;
  const stars = buildStars(html);
  const stale = !old || old.cockpitHash !== cockpitHash(html) || old.starCount !== stars.length;
  if (process.argv.includes('--check')) {
    console.log(JSON.stringify({ stale, starCount: stars.length, cockpitBytes: Buffer.byteLength(html, 'utf8'), cockpitHash: cockpitHash(html) }));
    process.exitCode = stale ? 2 : 0;
  } else {
    const categoryCounts = Object.fromEntries([...CATEGORIES.map(([k]) => k), 'other'].map(k => [k, 0]));
    for (const s of stars) categoryCounts[s.category]++;
    const index = {
      builtAt: new Date().toISOString(), chairBuilt: true, rebuiltBy: 'chair-star-index-rebuild-cmd013',
      cockpitBytes: Buffer.byteLength(html, 'utf8'), cockpitHash: cockpitHash(html),
      starCount: stars.length, titledCount: stars.filter(s => s.title).length,
      categoryCounts, stars, productionReady: false,
    };
    writeFileSync(indexPath, JSON.stringify(index, null, 2) + '\n', 'utf8');
    console.log(JSON.stringify({ rebuilt: true, wasStale: stale, oldStarCount: old?.starCount ?? null, starCount: index.starCount, titledCount: index.titledCount, categoryCounts, cockpitBytes: index.cockpitBytes, cockpitHash: index.cockpitHash }));
  }
}

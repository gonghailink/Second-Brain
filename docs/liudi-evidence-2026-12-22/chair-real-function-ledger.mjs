// 主席亲手件：停刷模板后真功能台账（从开关账抽 04:19 后交付，逐件列名不报件数）
// James 只看疗效：台账只列真功能名+证据状态，模板闸交付单独标红计数。
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';

export function classify(item) {
  return /巡检|申诉|再销案|重开|识别评测|同意闸|对账闸|证据-/.test(item) ? 'template' : 'real';
}
assert.equal(classify('军师流水线四层合判'), 'real');
assert.equal(classify('八十二次申诉复核仲裁'), 'template');

const lines = readFileSync(join(process.env.HOME, 'hooks/state/switch-ledger.jsonl'), 'utf8')
  .trim().split('\n').map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
const since = 1797884400; // 2026-12-22 04:20 停刷模板
const deliveries = lines.filter(e => Number(e.ts) >= since && e.action === '交付');
const real = deliveries.filter(e => classify(e.item ?? '') === 'real');
const template = deliveries.filter(e => classify(e.item ?? '') === 'template');
const ledger = {
  builtAt: new Date().toISOString(), chairBuilt: true, sinceTs: since,
  realCount: real.length, templateCount: template.length,
  realItems: real.map(e => ({ slot: e.slot, item: e.item })),
  templateItems: template.map(e => ({ slot: e.slot, item: e.item })),
  productionReady: false,
};
const here = dirname(fileURLToPath(import.meta.url));
writeFileSync(join(here, 'chair-real-function-ledger-2026-12-22.json'), JSON.stringify(ledger, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ ...ledger, realItems: ledger.realItems.slice(-12) }, null, 2));

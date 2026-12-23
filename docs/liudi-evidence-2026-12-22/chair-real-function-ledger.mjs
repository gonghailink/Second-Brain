// 主席亲手件：停刷模板后真功能台账（从开关账抽 04:19 后交付，逐件列名不报件数）
// CMD202612220013 补证据层：每条带 ts/status/evidence 原始路径/解析后路径/字节/存在性/verify。
// 证据文件不在仓内时如实标 evidenceExists=false，不垫数；productionReady=false，不自销账。
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, basename, relative } from 'node:path';
import assert from 'node:assert/strict';

export function classify(item) {
  return /巡检|申诉|再销案|重开|识别评测|同意闸|对账闸|证据-/.test(item) ? 'template' : 'real';
}
assert.equal(classify('军师流水线四层合判'), 'real');
assert.equal(classify('八十二次申诉复核仲裁'), 'template');

const HOME = process.env.HOME;
export function resolveEvidence(p) {
  if (!p || typeof p !== 'string') return null;
  const candidates = [
    p.replace(/^~\//, HOME + '/'),
    join(HOME, 'workspace', p),
    join(HOME, p),
    join(HOME, 'workspace/nexus-prime/comms-methods', basename(p)),
    join(HOME, 'workspace/goals/mothership-cockpit-development/files', basename(p)),
    join(HOME, 'workspace/nexus-prime/nexus-search/semantic-prototype', basename(p)),
  ];
  for (const c of candidates) if (existsSync(c) && statSync(c).isFile()) return c;
  return null;
}
export function evidenceLayer(e) {
  const resolved = resolveEvidence(e.evidence);
  return {
    ts: Number(e.ts) || null, slot: e.slot ?? null, item: e.item ?? null,
    status: e.status ?? null,
    evidence: e.evidence ?? null,
    evidenceResolved: resolved ? relative(HOME, resolved) : null,
    evidenceExists: Boolean(resolved),
    evidenceBytes: resolved ? statSync(resolved).size : null,
    verify: e.verify ?? e.tests ?? null,
  };
}

const lines = readFileSync(join(HOME, 'hooks/state/switch-ledger.jsonl'), 'utf8')
  .trim().split('\n').map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
const since = 1797884400; // 2026-12-22 04:20 停刷模板
const deliveries = lines.filter(e => Number(e.ts) >= since && e.action === '交付');
const real = deliveries.filter(e => classify(e.item ?? '') === 'real').map(evidenceLayer);
const template = deliveries.filter(e => classify(e.item ?? '') === 'template').map(evidenceLayer);
const all = [...real, ...template];
const ledger = {
  builtAt: new Date().toISOString(), chairBuilt: true, sinceTs: since,
  rebuiltFor: 'CMD202612220013',
  realCount: real.length, templateCount: template.length,
  evidenceSummary: {
    total: all.length,
    withEvidencePath: all.filter(x => x.evidence).length,
    evidenceResolved: all.filter(x => x.evidenceExists).length,
    evidenceUnresolved: all.filter(x => x.evidence && !x.evidenceExists).length,
    withoutEvidencePath: all.filter(x => !x.evidence).length,
    withVerify: all.filter(x => x.verify).length,
  },
  realItems: real, templateItems: template,
  productionReady: false,
};
const here = dirname(fileURLToPath(import.meta.url));
writeFileSync(join(here, 'chair-real-function-ledger-2026-12-22.json'), JSON.stringify(ledger, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ builtAt: ledger.builtAt, realCount: ledger.realCount, templateCount: ledger.templateCount, evidenceSummary: ledger.evidenceSummary }, null, 2));

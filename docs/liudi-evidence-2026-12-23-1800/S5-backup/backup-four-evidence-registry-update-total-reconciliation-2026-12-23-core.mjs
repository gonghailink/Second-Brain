// 接口卡五栏：归件=器官backup｜功能=备份四证登记更新总对账包(13个登记更新台逐台真调用build+validate/五件套在位/真事件与四证映射总对账,只读本地)｜输入=13台上游核心真调用+status/evidence/page/verify实盘｜输出=总对账投影JSON+一页md(逐台判定/四证0/4/真事件合计)｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不真写、不解密、不碰凭证、不部署不发送。
import { writeFileSync, readFileSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url));
// 真缺口:13个登记更新台逐台交付后无总对账面——哪台属哪证、真事件是否全0、
// 上游validate是否仍全过、五件套是否齐、四证是否仍0/4,无一处实算汇总,
// 指挥官验收须逐开13包拼数。本件只读聚合真调用,不复制判定、不改上游本体。
// 四证=排期实跑/网盘真写(异地)/解密复验/报警挂载;支撑台不冒充任一证。
export const DESKS = [
  { id: 'schedule-evidence', proof: 'schedule', build: 'buildDryRun', validate: 'validateDryRun' },
  { id: 'netdisk-sync', proof: 'offsite', build: 'buildDryRun', validate: 'validateDryRun' },
  { id: 'offsite-replica', proof: 'offsite', build: 'buildUpdate', validate: 'validateUpdate' },
  { id: 'heartbeat', proof: 'offsite', build: 'buildUpdate', validate: 'validateUpdate' },
  { id: 'immutable-replica', proof: 'offsite', build: 'buildUpdate', validate: 'validateUpdate' },
  { id: 'decrypt-reverify', proof: 'decrypt', build: 'buildDryRun', validate: 'validateDryRun' },
  { id: 'restore-drill', proof: 'decrypt', build: 'buildDryRun', validate: 'validateDryRun' },
  { id: 'alert-mount', proof: 'alert', build: 'buildUpdate', validate: 'validateUpdate' },
  { id: 'missing-day', proof: 'alert', build: 'buildDryRun', validate: 'validateDryRun', reg: 'register' },
  { id: 'four-evidence-subpieces', proof: 'support', build: 'buildUpdate', validate: 'validateUpdate' },
  { id: 'pack-integrity', proof: 'support', build: null, validate: 'validateReport', reg: 'register' },
  { id: 'retention-candidate', proof: 'support', build: 'buildUpdate', validate: 'validateUpdate' },
  { id: 'audit-export', proof: 'support', build: 'buildUpdate', validate: 'validateUpdate' },
];
const stem = d => `backup-${d.id}-${d.reg ?? 'registry'}-update-dryrun`;
const filesOf = d => ({
  core: `${stem(d)}-2026-12-23-core.mjs`,
  verify: `verify-${stem(d)}-2026-12-23.mjs`,
  status: `${stem(d)}-status-2026-12-23.json`,
  page: `${stem(d)}-page-2026-12-23.md`,
  evidence: `${stem(d)}-evidence-2026-12-23.md`,
});
const judgementOf = s => s.judgement ?? s.judgment ?? s.verdict ?? s.summary?.judgement
  ?? (s.summary?.scheduleProven === false ? 'schedule-unproven-streak-0' : null)
  ?? (s.summary?.offsiteItem ? 'offsite-' + s.summary.offsiteItem : null)
  ?? (s.projectionSummary?.fourEvidenceDecryptItem ? 'decrypt-' + s.projectionSummary.fourEvidenceDecryptItem : null)
  ?? (s.projectionSummary?.fourEvidenceRestoreItem ? 'restore-' + s.projectionSummary.fourEvidenceRestoreItem : null)
  ?? (typeof s.summary?.open === 'number' ? `missing-open-${s.summary.open}` : null);
const trueEventsOf = s => s.trueEvents ?? s.realEvents ?? s.real?.applied ?? s.appliedCount
  ?? (Array.isArray(s.events) ? s.events.length : null);
export async function buildTotal() {
  const rows = [];
  for (const d of DESKS) {
    const f = filesOf(d);
    const present = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, existsSync(join(HERE, v))]));
    const bytes = Object.values(f).reduce((a, v) => a + (existsSync(join(HERE, v)) ? statSync(join(HERE, v)).size : 0), 0);
    const status = present.status ? JSON.parse(readFileSync(join(HERE, f.status), 'utf8')) : null;
    let validateErrs = null, rebuiltJudgement = null;
    const mod = await import('./' + f.core);
    if (d.build && typeof mod[d.build] === 'function') {
      const built = mod[d.build]();
      rebuiltJudgement = judgementOf(built);
      const v = mod[d.validate](built);
      validateErrs = Array.isArray(v) ? v : (v?.errors ?? v?.errs ?? []);
    } else if (status) {
      const v = mod[d.validate](status);
      validateErrs = Array.isArray(v) ? v : (v?.errors ?? v?.errs ?? []);
    }
    rows.push({
      id: d.id, proof: d.proof, present, fiveSet: Object.values(present).every(Boolean), bytes,
      operator: status?.operator ?? null,
      judgement: status ? judgementOf(status) : null, rebuiltJudgement,
      trueEvents: status ? trueEventsOf(status) : null,
      fourEvidence: status?.fourEvidence ?? status?.overall ?? null,
      validateErrs, validateOk: Array.isArray(validateErrs) && validateErrs.length === 0,
      flags: status ? ['executed', 'remoteWritten', 'deleted', 'deployed', 'accepted', 'sent', 'decrypted', 'credentialTouched']
        .filter(k => status[k] === true) : ['no-status'],
      ruling: status?.ruling ?? null,
    });
  }
  const byProof = {};
  for (const p of ['schedule', 'offsite', 'decrypt', 'alert', 'support']) {
    const rs = rows.filter(r => r.proof === p);
    byProof[p] = { desks: rs.length, fiveSet: rs.filter(r => r.fiveSet).length,
      validateOk: rs.filter(r => r.validateOk).length, satisfied: 0 };
  }
  const fingerprint = createHash('sha256').update(rows.map(r => `${r.id}:${r.judgement}:${r.trueEvents}`).join('|')).digest('hex').slice(0, 12);
  return {
    kind: 'backup-four-evidence-registry-update-total-reconciliation', date: '2026-12-23', operator: 'liudi-s5',
    desks: rows.length, fiveSetComplete: rows.filter(r => r.fiveSet).length,
    validateOk: rows.filter(r => r.validateOk).length,
    totalBytes: rows.reduce((a, r) => a + r.bytes, 0),
    trueEventsKnown: rows.filter(r => r.trueEvents !== null).length,
    trueEventsSum: rows.reduce((a, r) => a + (r.trueEvents ?? 0), 0),
    byProof, rows, fingerprint,
    fourEvidence: '0/4', satisfiedCount: 0,
    judgement: 'registry-update-desks-complete-four-evidence-none-satisfied',
    boundary: '总对账齐≠四证齐(仍0/4)≠已验收≠真写/解密/挂载已发生;真事件全0,模拟不冒充真证据',
    executed: false, remoteWritten: false, deleted: false, deployed: false, accepted: false,
    sent: false, decrypted: false, credentialTouched: false, ruling: null,
  };
}
export function validateTotal(d) {
  const errs = [];
  if (d.desks !== 13) errs.push('台数非13');
  if (d.fiveSetComplete !== 13) errs.push('五件套未齐13/13');
  if (d.validateOk !== 13) errs.push('上游validate未全过');
  if (d.trueEventsSum !== 0) errs.push('真事件冒充已发生');
  if (d.fourEvidence !== '0/4' || d.satisfiedCount !== 0) errs.push('四证冒充');
  if (d.rows.some(r => r.operator !== 'liudi-s5')) errs.push('操作人不一');
  if (d.rows.some(r => r.flags.length)) errs.push('上游执行旗冒充');
  if (d.rows.some(r => r.ruling !== null)) errs.push('上游冒充已裁');
  for (const p of ['schedule', 'offsite', 'decrypt', 'alert'])
    if (!d.byProof[p] || d.byProof[p].satisfied !== 0) errs.push('证面冒充:' + p);
  if (d.executed || d.remoteWritten || d.deleted || d.deployed || d.accepted || d.sent
    || d.decrypted || d.credentialTouched || d.ruling !== null) errs.push('冒充已执行/验收/已裁');
  return errs;
}
export function renderPage(d) {
  const lines = d.rows.map(r => `- ${r.id}(${r.proof}) 判定=${r.judgement} 真事件=${r.trueEvents} validate=${r.validateOk ? '过' : '红'}`).join('\n');
  return `# 备份四证登记更新总对账一页 2026-12-23（未发送,待指挥官验收）\n\n13台五件套${d.fiveSetComplete}/13、上游validate过${d.validateOk}/13、真事件合计${d.trueEventsSum}、四证${d.fourEvidence}。\n${lines}\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--send', '--delete', '--decrypt', '--mount', '--write-remote'].includes(x))) { console.error('拒绝:总对账只读本地'); process.exit(2); }
  const d = await buildTotal();
  const errs = validateTotal(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-four-evidence-registry-update-total-reconciliation-status-2026-12-23.json'), JSON.stringify(d, null, 2));
    writeFileSync(join(HERE, 'backup-four-evidence-registry-update-total-reconciliation-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ desks: d.desks, fiveSet: d.fiveSetComplete, validateOk: d.validateOk, trueEventsSum: d.trueEventsSum, byProof: d.byProof, judgement: d.judgement, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  if (errs.length) process.exit(1);
  process.exitCode = 1; // 四证0/4报警态
}

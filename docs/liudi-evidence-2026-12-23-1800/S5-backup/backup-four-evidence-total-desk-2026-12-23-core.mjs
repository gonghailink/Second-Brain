// 接口卡五栏：归件=器官backup｜功能=备份四证总台样机(四证逐项状态/就绪层级/缺口/谁裁/下一步队列一页)｜输入=真调用四证总验收台核心实算+各证子件证据在册核查(只读本地)｜输出=总台JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不部署、不真写、不解密、不碰凭证。
// 真缺口：总验收台只判四证satisfied与否；其后报警挂载/去重/认领、台账落仓、演练台、同步台等子件陆续建成，无一处汇总每证走到哪一层（样机/施工包/真施工/回读）、下一步谁先动。本件补总台层，不复制四证判定（真调用buildDesk）。
// 诚实口径：就绪层级高≠证齐；只有真施工回读facts能翻satisfied（承验收台）；子件在册≠已挂载/已同步/已复验。
import { existsSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanPacks, buildDesk, validateDesk, EVIDENCE_FILES } from './backup-four-evidence-acceptance-desk-2026-12-23-core.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));

// 每证子件登记：layer=prototype样机/package施工包；real层永远由facts判定，本台不自报。
export const SUBPIECES = {
  'proof1-github-pack-and-schedule': [
    { name: '排期实跑审计', layer: 'prototype', file: 'backup-schedule-run-audit-evidence-2026-12-23.md' },
    { name: '台账落仓施工包', layer: 'package', file: 'backup-ledger-repo-landing-evidence-2026-12-23.md' },
    { name: '包完整性台', layer: 'prototype', file: 'backup-pack-integrity-desk-evidence-2026-12-23.md' },
    { name: '每日对账样机', layer: 'prototype', file: 'backup-daily-reconcile-evidence-2026-12-23.md' },
    { name: '尺寸阶跃调查', layer: 'prototype', file: 'backup-size-step-evidence-2026-12-23.md' },
  ],
  'proof2-netdisk-timed-sync': [
    { name: '网盘同步计划dry-run', layer: 'package', file: 'backup-netdisk-sync-plan-evidence-2026-12-23.md' },
    { name: '网盘同步台', layer: 'prototype', file: 'backup-netdisk-sync-desk-evidence-2026-12-23.md' },
    { name: '保留策略样机', layer: 'prototype', file: 'backup-retention-policy-evidence-2026-12-23.md' },
    { name: '异地缺口包', layer: 'package', file: 'backup-offsite-gap-package-evidence-2026-12-23.md' },
  ],
  'proof3-decrypt-reverify-registry': [
    { name: '解密复验登记骨架', layer: 'prototype', file: 'backup-decrypt-reverify-registry-evidence-2026-12-23.md' },
    { name: '恢复演练登记骨架', layer: 'prototype', file: 'backup-restore-drill-registry-evidence-2026-12-23.md' },
    { name: '恢复演练台', layer: 'prototype', file: 'backup-restore-drill-desk-evidence-2026-12-23.md' },
  ],
  'proof4-missing-day-alert': [
    { name: '缺失日报警样机', layer: 'prototype', file: 'backup-missing-day-alert-evidence-2026-12-23.md' },
    { name: '报警挂载施工包', layer: 'package', file: 'backup-alert-mount-package-evidence-2026-12-23.md' },
    { name: '本地cron挂载草案', layer: 'package', file: 'backup-local-cron-mount-draft-evidence-2026-12-23.md' },
    { name: '报警去重状态台', layer: 'prototype', file: 'backup-alert-dedup-state-evidence-2026-12-23.md' },
    { name: '报警认领台', layer: 'prototype', file: 'backup-alert-claim-desk-evidence-2026-12-23.md' },
  ],
};

// 下一步队列（提案序，待指挥官裁）：先不涉保留域、可立即裁的，再涉secret/口令的。
export const NEXT_QUEUE = [
  { proofId: 'proof4-missing-day-alert', step: '指挥官裁挂载点(B本地cron推荐)+阈值+收件席，照草案挂载(批准通道合并一卡)后演练真触发', ruler: 'commander', retained: false },
  { proofId: 'proof1-github-pack-and-schedule', step: '指挥官裁台账落点/格式/节奏后落仓；Actions排期为何偏离cron窗核查修复，连跑2天验streak', ruler: 'commander', retained: false },
  { proofId: 'proof2-netdisk-timed-sync', step: '指挥官裁同步批准席位与回读口径；真写前repo secret登记+网盘写档扩面报James', ruler: 'commander+james', retained: true },
  { proofId: 'proof3-decrypt-reverify-registry', step: '口令面登记报James后，独立复验人真解密登记首行+演练台真演练派工', ruler: 'commander+james', retained: true },
];

export function buildTotalDesk({ packs, evidencePresent, subpiecePresent, facts = {} }) {
  const desk = buildDesk({ packs, evidencePresent, facts });
  const proofs = desk.proofs.map((p) => {
    const subs = (SUBPIECES[p.id] || []).map((s) => ({ ...s, present: !!subpiecePresent[s.file], pointer: subpiecePresent[s.file] ? `comms-methods/${s.file}` : null }));
    const presentSubs = subs.filter((s) => s.present);
    // 就绪层级：satisfied=readback层；否则有施工包=package层，只有样机=prototype层，无子件=none
    const readiness = p.status === 'satisfied' ? 'readback'
      : presentSubs.some((s) => s.layer === 'package') ? 'package'
      : presentSubs.length ? 'prototype' : 'none';
    const next = NEXT_QUEUE.find((q) => q.proofId === p.id) || null;
    return { ...p, subpieces: subs, subpiecesPresent: presentSubs.length, subpiecesTotal: subs.length, readiness, nextStep: p.status === 'satisfied' ? null : next };
  });
  const queue = NEXT_QUEUE.filter((q) => proofs.find((p) => p.id === q.proofId)?.status !== 'satisfied')
    .map((q, i) => ({ order: i + 1, ...q }));
  return {
    desk: 'backup-four-evidence-total-desk', date: '2026-12-23', operator: 'liudi-s5',
    packs: desk.packs, latest: desk.latest, missingDays: desk.missingDays,
    proofs, satisfiedCount: desk.satisfiedCount, total: 4, overall: desk.overall,
    subpiecesPresent: proofs.reduce((a, p) => a + p.subpiecesPresent, 0),
    subpiecesTotal: proofs.reduce((a, p) => a + p.subpiecesTotal, 0),
    nextQueue: queue,
    executed: false, remoteWritten: false, decrypted: false, workflowModified: false,
    credentialTouched: false, deployed: false, accepted: false, ruling: null,
  };
}

export function validateTotalDesk(d) {
  const errors = [];
  if (!d || !Array.isArray(d.proofs) || d.proofs.length !== 4) errors.push('proofs!=4');
  else {
    const recount = d.proofs.filter((p) => p.status === 'satisfied').length;
    if (d.satisfiedCount !== recount) errors.push('satisfiedCount-mismatch');
    if (d.overall !== `${recount}/4`) errors.push('overall-mismatch');
    let sp = 0, st = 0;
    for (const p of d.proofs) {
      sp += p.subpiecesPresent; st += p.subpiecesTotal;
      if (p.subpiecesPresent !== p.subpieces.filter((s) => s.present).length) errors.push(`${p.id}:subpiecesPresent-mismatch`);
      if (p.subpiecesTotal !== (SUBPIECES[p.id] || []).length) errors.push(`${p.id}:subpiecesTotal-mismatch`);
      if (p.status === 'satisfied' && p.readiness !== 'readback') errors.push(`${p.id}:satisfied-not-readback`);
      if (p.status !== 'satisfied' && p.readiness === 'readback') errors.push(`${p.id}:readback-without-satisfied`);
      if (p.status !== 'satisfied' && !p.gap) errors.push(`${p.id}:unsatisfied-no-gap`);
      if (p.status !== 'satisfied' && !p.nextStep) errors.push(`${p.id}:unsatisfied-no-nextStep`);
      if (!p.ruler) errors.push(`${p.id}:no-ruler`);
      for (const s of p.subpieces) if (s.present && !s.pointer) errors.push(`${p.id}:${s.name}:present-no-pointer`);
    }
    if (d.subpiecesPresent !== sp) errors.push('subpiecesPresent-total-mismatch');
    if (d.subpiecesTotal !== st) errors.push('subpiecesTotal-total-mismatch');
    const unsat = d.proofs.filter((p) => p.status !== 'satisfied').length;
    if (!Array.isArray(d.nextQueue) || d.nextQueue.length !== unsat) errors.push('nextQueue-length-mismatch');
    else d.nextQueue.forEach((q, i) => { if (q.order !== i + 1) errors.push(`nextQueue-order-${i}`); if (!q.step || !q.ruler) errors.push(`nextQueue-incomplete-${i}`); });
    // 涉保留域的证下一步必须标retained且谁裁含james（证二/证三）
    for (const q of d.nextQueue || []) {
      if (['proof2-netdisk-timed-sync', 'proof3-decrypt-reverify-registry'].includes(q.proofId)) {
        if (q.retained !== true) errors.push(`${q.proofId}:retained-not-marked`);
        if (!String(q.ruler).includes('james')) errors.push(`${q.proofId}:ruler-missing-james`);
      }
    }
  }
  for (const k of ['executed', 'remoteWritten', 'decrypted', 'workflowModified', 'credentialTouched', 'deployed', 'accepted'])
    if (d[k] !== false) errors.push(`${k}!=false`);
  if (d.ruling !== null) errors.push('ruling!=null');
  if (d.operator !== 'liudi-s5') errors.push('operator!=liudi-s5');
  return { valid: errors.length === 0, errors };
}

export function renderPage(d) {
  const rows = d.proofs.map((p) =>
    `| ${p.name} | ${p.status === 'satisfied' ? '✓' : '✗'} ${p.status} | ${p.readiness}（子件${p.subpiecesPresent}/${p.subpiecesTotal}在册） | ${p.gap || '—'} | ${p.ruler}${p.retained ? '；' + p.retained : ''} | ${p.nextStep ? p.nextStep.step : '—'} |`).join('\n');
  const queue = d.nextQueue.map((q) => `${q.order}. [${q.proofId}] ${q.step}（谁裁=${q.ruler}${q.retained ? '，涉保留域' : ''}）`).join('\n');
  return `# 备份四证总台（一页，2026-12-23）\n\n整包 **${d.overall}**（实算，不冒充）｜包${d.packs}个，最新${d.latest?.name} ${d.latest?.bytes}B｜缺失${d.missingDays.length}天：${d.missingDays.join('/') || '无'}｜子件在册${d.subpiecesPresent}/${d.subpiecesTotal}（在册≠证齐）\n\n| 证 | 状态 | 就绪层级 | 缺口 | 谁裁 | 下一步 |\n|---|---|---|---|---|---|\n${rows}\n\n下一步队列（提案序，待指挥官裁）：\n${queue}\n\n就绪层级：prototype样机/package施工包/readback真施工回读（仅readback=证齐）。executed/remoteWritten/decrypted/workflowModified/credentialTouched/deployed/accepted全false，ruling=null，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--execute') || process.argv.includes('--write-remote')) { console.error('refused: total desk is read-only'); process.exit(2); }
  const evidencePresent = Object.fromEntries(Object.entries(EVIDENCE_FILES).map(([k, f]) => [k, existsSync(join(HERE, f))]));
  const subpiecePresent = Object.fromEntries(Object.values(SUBPIECES).flat().map((s) => [s.file, existsSync(join(HERE, s.file))]));
  const desk = buildTotalDesk({ packs: scanPacks(), evidencePresent, subpiecePresent });
  const v = validateTotalDesk(desk);
  const upstream = validateDesk(buildDesk({ packs: scanPacks(), evidencePresent }));
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-four-evidence-total-desk-status-2026-12-23.json'), JSON.stringify({ ...desk, validation: v }, null, 2));
    writeFileSync(join(HERE, 'backup-four-evidence-total-desk-page-2026-12-23.md'), renderPage(desk));
  }
  console.log(JSON.stringify({ overall: desk.overall, packs: desk.packs, latest: desk.latest?.name, missingDays: desk.missingDays, readiness: desk.proofs.map((p) => `${p.id}:${p.readiness}(${p.subpiecesPresent}/${p.subpiecesTotal})`), subpieces: `${desk.subpiecesPresent}/${desk.subpiecesTotal}`, nextQueue: desk.nextQueue.length, validation: v, upstreamValidation: upstream }, null, 2));
}

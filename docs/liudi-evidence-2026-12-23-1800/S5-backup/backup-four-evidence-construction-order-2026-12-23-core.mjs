// 接口卡五栏：归件=器官backup｜功能=备份四证施工序总包(四证施工序/依赖/谁裁/回读总清单)｜输入=真调用四证总台实算+证一至证四施工包在册核查(只读本地)｜输出=施工序JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不部署、不真写、不解密、不碰凭证。
// 真缺口：总台只给下一步队列4项，证一排期核查包/证二写档前置包/证三解密登记包/证四挂载验收包建成后，四证从裁定到真施工到回读的完整施工序、步间依赖、保留域闸位置、回读总清单无一处成文——指挥官裁了也不知先动哪步、哪步卡哪步。本包补总序层，不复制四证判定（真调用buildTotalDesk）。
// 诚实口径：施工序齐≠已裁≠已施工≠四证齐；每步status恒pending，保留域步（secret/口令/网盘写档/workflow）谁裁必含James，批准≠执行。
import { existsSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanPacks, EVIDENCE_FILES } from './backup-four-evidence-acceptance-desk-2026-12-23-core.mjs';
import { buildTotalDesk, validateTotalDesk, SUBPIECES } from './backup-four-evidence-total-desk-2026-12-23-core.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));

// 各证施工包证据（总台之后建成，逐件核在册）
export const PROOF_PACKAGES = {
  'proof1-github-pack-and-schedule': 'backup-proof1-schedule-check-package-evidence-2026-12-23.md',
  'proof2-netdisk-timed-sync': 'backup-proof2-netdisk-write-preapply-evidence-2026-12-23.md',
  'proof3-decrypt-reverify-registry': 'backup-proof3-decrypt-registry-package-evidence-2026-12-23.md',
  'proof4-missing-day-alert': 'backup-proof4-alert-mount-acceptance-evidence-2026-12-23.md',
};

// 施工序（提案序，待指挥官裁）：裁定波→保留域闸→真施工→回读总验收。
// deps=前置步id；retained=涉保留域（钱/凭证/secret/口令/网盘写档/workflow改动）谁裁必含james。
export const STEPS = [
  { id: 'S01', proofId: 'proof4-missing-day-alert', phase: 'ruling', step: '指挥官裁挂载点(B本地cron推荐)+阈值+收件席+RB清单口径', ruler: 'commander', retained: false, deps: [] },
  { id: 'S02', proofId: 'proof1-github-pack-and-schedule', phase: 'ruling', step: '指挥官裁台账落点/格式/节奏+排期容差/连跑口径+漂移处置', ruler: 'commander', retained: false, deps: [] },
  { id: 'S03', proofId: 'proof2-netdisk-timed-sync', phase: 'ruling', step: '指挥官裁写档清单A3/A6/A8+批准席位分离+回滚/RB口径', ruler: 'commander', retained: false, deps: [] },
  { id: 'S04', proofId: 'proof3-decrypt-reverify-registry', phase: 'ruling', step: '指挥官裁登记落点/格式/隔离流程/RB+独立复验人指定', ruler: 'commander', retained: false, deps: [] },
  { id: 'S05', proofId: 'proof2-netdisk-timed-sync', phase: 'retained-gate', step: 'James放行A1写档范围(仅NexusPrime/brain-cold/只加不删不覆写)+A2 repo secret登记面', ruler: 'james', retained: true, deps: ['S03'] },
  { id: 'S06', proofId: 'proof3-decrypt-reverify-registry', phase: 'retained-gate', step: 'James放行口令面登记(github-actions-secret/james-designated)+真解密放行', ruler: 'james', retained: true, deps: ['S04'] },
  { id: 'S07', proofId: 'proof4-missing-day-alert', phase: 'construction', step: '照草案挂载本地cron(批准通道合并一卡)+演练四景+去重六景', ruler: 'commander', retained: false, deps: ['S01'] },
  { id: 'S08', proofId: 'proof1-github-pack-and-schedule', phase: 'construction', step: '台账LEDGER.jsonl落仓(每包commit同附行)+缺失3天逐日留痕', ruler: 'commander', retained: false, deps: ['S02'] },
  { id: 'S09', proofId: 'proof1-github-pack-and-schedule', phase: 'construction', step: 'Actions排期偏离核查修复+连跑2天验streak(workflow/secret改动走批准通道保留域)', ruler: 'commander+james', retained: true, deps: ['S02'] },
  { id: 'S10', proofId: 'proof2-netdisk-timed-sync', phase: 'construction', step: '手动试点同步最新2份(只加不删不覆写)+回读三同验收', ruler: 'commander', retained: false, deps: ['S03', 'S05'] },
  { id: 'S11', proofId: 'proof3-decrypt-reverify-registry', phase: 'construction', step: '独立复验人隔离真解密登记首行(entries>=30+明文哈希+销毁残留0)', ruler: 'commander', retained: false, deps: ['S04', 'S06'] },
  { id: 'S12', proofId: 'proof2-netdisk-timed-sync', phase: 'construction', step: 'workflow加同步步定时跑+失败报警+连跑2包回读', ruler: 'commander+james', retained: true, deps: ['S10'] },
  { id: 'S13', proofId: 'proof3-decrypt-reverify-registry', phase: 'construction', step: '恢复演练台真演练(隔离五项+抽查+回滚登记)+连跑2包', ruler: 'commander', retained: false, deps: ['S11'] },
  { id: 'S14', proofId: 'all', phase: 'readback', step: '四证回读总验收32项逐项过+总台复跑overall翻4/4才记齐', ruler: 'commander', retained: false, deps: ['S07', 'S08', 'S09', 'S12', 'S13'] },
];

// 回读总清单：每证RB1-RB8承各证施工包，合计32项，未施工前全pending。
export const READBACK = Object.keys(PROOF_PACKAGES).flatMap((proofId) =>
  Array.from({ length: 8 }, (_, i) => ({ proofId, item: `RB${i + 1}`, status: 'pending-not-constructed' })));

export function topoWaves(steps) {
  const byId = new Map(steps.map((s) => [s.id, s]));
  const depth = new Map();
  const visit = (id, stack) => {
    if (depth.has(id)) return depth.get(id);
    if (stack.has(id)) throw new Error(`cycle:${id}`);
    stack.add(id);
    const d = byId.get(id).deps.length ? 1 + Math.max(...byId.get(id).deps.map((x) => visit(x, stack))) : 0;
    stack.delete(id); depth.set(id, d); return d;
  };
  steps.forEach((s) => visit(s.id, new Set()));
  const waves = [];
  for (const s of steps) { const d = depth.get(s.id); (waves[d] ||= []).push(s.id); }
  return { waves, criticalPath: waves.length };
}

export function buildOrder({ totalDesk, packagePresent }) {
  const { waves, criticalPath } = topoWaves(STEPS);
  const waveOf = Object.fromEntries(waves.flatMap((w, i) => w.map((id) => [id, i + 1])));
  return {
    package: 'backup-four-evidence-construction-order', date: '2026-12-23', operator: 'liudi-s5',
    overall: totalDesk.overall, satisfiedCount: totalDesk.satisfiedCount, total: 4,
    packs: totalDesk.packs, latest: totalDesk.latest, missingDays: totalDesk.missingDays,
    proofPackages: Object.entries(PROOF_PACKAGES).map(([proofId, file]) => ({
      proofId, file, present: !!packagePresent[file], pointer: packagePresent[file] ? `comms-methods/${file}` : null,
    })),
    steps: STEPS.map((s) => ({ ...s, wave: waveOf[s.id], status: 'pending' })),
    waves, criticalPath,
    retainedSteps: STEPS.filter((s) => s.retained).map((s) => s.id),
    readback: READBACK, readbackTotal: READBACK.length, readbackPassed: 0,
    executed: false, remoteWritten: false, decrypted: false, workflowModified: false,
    credentialTouched: false, mounted: false, deployed: false, accepted: false, ruling: null,
  };
}

export function validateOrder(o) {
  const errors = [];
  if (!o || !Array.isArray(o.steps) || o.steps.length !== STEPS.length) errors.push('steps-length');
  else {
    const ids = new Set(o.steps.map((s) => s.id));
    if (ids.size !== o.steps.length) errors.push('duplicate-step-id');
    const pos = Object.fromEntries(o.steps.map((s, i) => [s.id, i]));
    for (const s of o.steps) {
      if (!s.step || !s.ruler || !s.proofId) errors.push(`${s.id}:incomplete`);
      if (s.status !== 'pending') errors.push(`${s.id}:status!=pending`);
      for (const d of s.deps) {
        if (!ids.has(d)) errors.push(`${s.id}:dep-missing-${d}`);
        else if (pos[d] >= pos[s.id]) errors.push(`${s.id}:dep-not-before-${d}`);
      }
      if (s.retained && !String(s.ruler).includes('james')) errors.push(`${s.id}:retained-ruler-missing-james`);
      if (!s.retained && String(s.ruler) === 'james') errors.push(`${s.id}:james-without-retained`);
    }
    try {
      const { waves, criticalPath } = topoWaves(o.steps);
      if (JSON.stringify(waves) !== JSON.stringify(o.waves)) errors.push('waves-mismatch');
      if (criticalPath !== o.criticalPath) errors.push('criticalPath-mismatch');
    } catch (e) { errors.push(String(e.message)); }
    const retained = o.steps.filter((s) => s.retained).map((s) => s.id);
    if (JSON.stringify(retained) !== JSON.stringify(o.retainedSteps)) errors.push('retainedSteps-mismatch');
    // 四证每证至少一裁定步一施工步；末步必为回读总验收且依赖全部施工末端
    for (const pid of Object.keys(PROOF_PACKAGES)) {
      if (!o.steps.some((s) => s.proofId === pid && s.phase === 'ruling')) errors.push(`${pid}:no-ruling-step`);
      if (!o.steps.some((s) => s.proofId === pid && s.phase === 'construction')) errors.push(`${pid}:no-construction-step`);
    }
    const last = o.steps[o.steps.length - 1];
    if (last.phase !== 'readback') errors.push('last-step-not-readback');
  }
  if (!Array.isArray(o.readback) || o.readback.length !== 32) errors.push('readback!=32');
  else {
    for (const pid of Object.keys(PROOF_PACKAGES))
      if (o.readback.filter((r) => r.proofId === pid).length !== 8) errors.push(`${pid}:readback!=8`);
    if (o.readback.some((r) => r.status !== 'pending-not-constructed')) errors.push('readback-status-not-pending');
  }
  if (o.readbackTotal !== 32 || o.readbackPassed !== 0) errors.push('readback-counts');
  if (!Array.isArray(o.proofPackages) || o.proofPackages.length !== 4) errors.push('proofPackages!=4');
  else for (const p of o.proofPackages) if (p.present && !p.pointer) errors.push(`${p.proofId}:present-no-pointer`);
  if (o.overall !== `${o.satisfiedCount}/4`) errors.push('overall-mismatch');
  for (const k of ['executed', 'remoteWritten', 'decrypted', 'workflowModified', 'credentialTouched', 'mounted', 'deployed', 'accepted'])
    if (o[k] !== false) errors.push(`${k}!=false`);
  if (o.ruling !== null) errors.push('ruling!=null');
  if (o.operator !== 'liudi-s5') errors.push('operator!=liudi-s5');
  return { valid: errors.length === 0, errors };
}

export function renderPage(o) {
  const rows = o.steps.map((s) =>
    `| ${s.id} | 波${s.wave} | ${s.phase} | ${s.proofId} | ${s.step} | ${s.deps.join(',') || '—'} | ${s.ruler}${s.retained ? '（保留域）' : ''} |`).join('\n');
  return `# 备份四证施工序总包（一页，2026-12-23）\n\n整包 **${o.overall}**（实算，不冒充）｜包${o.packs}个，最新${o.latest?.name} ${o.latest?.bytes}B｜缺失${o.missingDays.length}天：${o.missingDays.join('/') || '无'}｜施工包在册${o.proofPackages.filter((p) => p.present).length}/4｜回读总清单${o.readbackPassed}/${o.readbackTotal}过（未施工全pending）\n\n施工序${o.steps.length}步/${o.waves.length}波，关键路径${o.criticalPath}波；保留域步${o.retainedSteps.join('/')}谁裁必含James。波内可并行，波间依赖写死：\n\n| 步 | 波 | 阶段 | 证 | 内容 | 依赖 | 谁裁 |\n|---|---|---|---|---|---|---|\n${rows}\n\n施工序齐≠已裁≠已施工≠四证齐。executed/remoteWritten/decrypted/workflowModified/credentialTouched/mounted/deployed/accepted全false，ruling=null，待指挥官验收不自销账；保留域（secret/口令/网盘写档/workflow）升James。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (['--execute', '--write-remote', '--decrypt', '--mount'].some((f) => process.argv.includes(f))) {
    console.error('refused: construction order package is read-only'); process.exit(2);
  }
  const evidencePresent = Object.fromEntries(Object.entries(EVIDENCE_FILES).map(([k, f]) => [k, existsSync(join(HERE, f))]));
  const subpiecePresent = Object.fromEntries(Object.values(SUBPIECES).flat().map((s) => [s.file, existsSync(join(HERE, s.file))]));
  const totalDesk = buildTotalDesk({ packs: scanPacks(), evidencePresent, subpiecePresent });
  const packagePresent = Object.fromEntries(Object.values(PROOF_PACKAGES).map((f) => [f, existsSync(join(HERE, f))]));
  const order = buildOrder({ totalDesk, packagePresent });
  const v = validateOrder(order);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-four-evidence-construction-order-status-2026-12-23.json'), JSON.stringify({ ...order, validation: v }, null, 2));
    writeFileSync(join(HERE, 'backup-four-evidence-construction-order-page-2026-12-23.md'), renderPage(order));
  }
  console.log(JSON.stringify({
    overall: order.overall, packs: order.packs, latest: order.latest?.name, missingDays: order.missingDays,
    proofPackages: `${order.proofPackages.filter((p) => p.present).length}/4`,
    steps: order.steps.length, waves: order.waves, criticalPath: order.criticalPath,
    retainedSteps: order.retainedSteps, readback: `${order.readbackPassed}/${order.readbackTotal}`,
    validation: v, upstreamValidation: validateTotalDesk(totalDesk),
  }, null, 2));
}

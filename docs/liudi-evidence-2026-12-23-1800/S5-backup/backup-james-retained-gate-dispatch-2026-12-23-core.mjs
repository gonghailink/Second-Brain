// 接口卡五栏：归件=器官backup｜功能=备份James保留闸派单包(S05/S06保留项逐项/证据/回执格式)｜输入=真调用施工序STEPS(S05/S06保留步)+证二写档前置包A1/A2+证三口令面边界+首波四裁排除面(只读本地)｜输出=派单包JSON+一页md+James回执校验器｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不部署、不派单、不真写、不解密、不碰凭证。
// 真缺口：首波四裁派单包只覆盖波1指挥官四裁(S01-S04),保留域两步S05(A1写档范围+A2 secret登记面)/S06(口令面登记+真解密放行)在四裁单内只作"排除面"一句带过——James真要放行时逐项放什么、证据在哪、回执怎样填才算放行完解锁S10/S11,无一处派单成文,回执台解锁判定也只到ready-for-james-retained-gate为止。本包补保留闸派单层,真调用上游不复制口径。
// 诚实口径：派单包齐≠已派单≠James已放行≠可真写/真解密;两闸谁裁恒james,指挥官/六弟回执整拒;放行批准≠执行,S10/S11仍须批准通道与席位分离;本包不含任何凭证值,回执只记面名不记值;四证仍0/4。
import { existsSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEPS, topoWaves } from './backup-four-evidence-construction-order-2026-12-23-core.mjs';
import { SHEETS as WAVE1_SHEETS } from './backup-first-wave-ruling-dispatch-2026-12-23-core.mjs';
import { APPLICATION_CHECKLIST, APPROVAL_SEATS } from './backup-proof2-netdisk-write-preapply-2026-12-23-core.mjs';
import { PASSPHRASE_BOUNDARY, ISOLATION_FLOW } from './backup-proof3-decrypt-registry-package-2026-12-23-core.mjs';
import { scanPacks } from './backup-four-evidence-acceptance-desk-2026-12-23-core.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const A1 = APPLICATION_CHECKLIST.find((a) => a.id === 'A1');
const A2 = APPLICATION_CHECKLIST.find((a) => a.id === 'A2');
const OPTS = ['approve-proposal', 'approve-with-changes', 'reject', 'defer'];

// 两闸逐项放行单：proposal承上游施工包原文口径,options=James可选裁法,unlocks=放行后解锁步(仍须上游指挥官裁齐)。
export const GATE_SHEETS = [
  {
    stepId: 'S05', proofId: 'proof2-netdisk-timed-sync', title: '证二写档保留闸(James放行)',
    dependsOn: 'S03', unlocks: ['S10'],
    evidence: ['backup-proof2-netdisk-write-preapply-evidence-2026-12-23.md', 'backup-netdisk-sync-plan-evidence-2026-12-23.md', 'backup-first-wave-ruling-dispatch-evidence-2026-12-23.md'],
    items: [
      { id: 'S05-1', item: 'A1写档范围定版', proposal: A1.item + ';范围外零写入,扩范围须James另单放行', sourceRef: 'proof2 APPLICATION_CHECKLIST A1', options: OPTS },
      { id: 'S05-2', item: 'A2 repo secret登记面', proposal: A2.item + ';登记动作走批准通道,回执与台账只记面名', sourceRef: 'proof2 APPLICATION_CHECKLIST A2', options: OPTS },
      { id: 'S05-3', item: '放行效力边界', proposal: '本闸放行只解锁S10手动试点(且须S03指挥官裁齐),批准≠执行;试点只加不删不覆写,delete/overwrite恒0;定时同步S12另走保留闸', sourceRef: 'construction-order S05/S10/S12', options: OPTS },
      { id: 'S05-4', item: '凭证纪律确认', proposal: '凭证值永不进聊天/文件/日志/回执,只在合法面进程内存取用;疑似泄露先吊销后留痕报James;只因真故轮换,不按日历轮换', sourceRef: 'proof2 APPROVAL_SEATS reserved-approver=james', options: OPTS },
    ],
    excludedFromGate: 'A3/A6/A8与席位分离归S03指挥官裁,不在本闸;本闸过不等于指挥官席位已指定',
  },
  {
    stepId: 'S06', proofId: 'proof3-decrypt-reverify-registry', title: '证三解密保留闸(James放行)',
    dependsOn: 'S04', unlocks: ['S11'],
    evidence: ['backup-proof3-decrypt-registry-package-evidence-2026-12-23.md', 'backup-first-wave-ruling-dispatch-evidence-2026-12-23.md', 'backup-ruling-receipt-desk-evidence-2026-12-23.md'],
    items: [
      { id: 'S06-1', item: '口令面登记', proposal: '唯一合法面=' + PASSPHRASE_BOUNDARY.allowedSurfaces.join('/') + ';其余面(本地席位/聊天面/普通CI日志面)解密整拒;登记只记面名', sourceRef: 'proof3 PASSPHRASE_BOUNDARY', options: OPTS },
      { id: 'S06-2', item: '真解密放行', proposal: ISOLATION_FLOW[0].detail + ';隔离面真解密只算entries与明文sha256,明文不出隔离面,销毁残留非零整单作废', sourceRef: 'proof3 ISOLATION_FLOW step1/4/6', options: OPTS },
      { id: 'S06-3', item: '放行效力边界', proposal: '本闸放行只解锁S11隔离真解密登记首行(且须S04指挥官裁齐+独立复验人写名),批准≠已解密;连跑2包与演练S13另序', sourceRef: 'construction-order S06/S11/S13', options: OPTS },
      { id: 'S06-4', item: '凭证纪律确认', proposal: PASSPHRASE_BOUNDARY.rules.join(';'), sourceRef: 'proof3 PASSPHRASE_BOUNDARY.rules', options: OPTS },
    ],
    excludedFromGate: '登记格式/隔离流程/复验人指定归S04指挥官裁,不在本闸;本闸过不等于复验人已指定',
  },
];

// James回执格式：逐闸一封,逐项齐才算放行完;与波1回执同构但ruler恒james。
export const GATE_RECEIPT_SCHEMA = {
  fields: ['sheetId', 'ruler', 'decision', 'itemDecisions', 'conditions', 'ruledAt', 'letterRef'],
  decisionEnum: ['approve', 'approve-with-changes', 'reject', 'defer'],
  itemDecisionEnum: OPTS,
  rules: [
    'ruler恒james(保留域),指挥官/六弟回执整拒不冒充放行',
    'itemDecisions逐项齐全不重不漏,逐项decision在枚举内',
    '整闸approve须逐项全approve-proposal;有改/拒/缓整闸不得报approve',
    'approve-with-changes/reject/defer逐项须带note写清改什么/为何拒/等什么',
    'conditions可空数组,非空逐条字符串;条件未满足前解锁步仍blocked',
    'ruledAt与letterRef必填,无信件/口令引用不算放行',
    '回执禁带任何凭证值字段(secret/passphrase/token/password/key/plaintext/credential),只记面名',
    '放行批准≠执行:解锁步仍须批准通道、席位分离与上游指挥官裁齐',
  ],
};
const FORBIDDEN_RECEIPT_KEYS = ['secret', 'passphrase', 'token', 'password', 'key', 'plaintext', 'credential'];

export function validateGateReceipt(sheet, r) {
  const errors = [];
  if (!r || typeof r !== 'object') return { valid: false, errors: ['receipt-not-object'] };
  if (r.sheetId !== sheet.stepId) errors.push('sheetId-mismatch');
  if (r.ruler !== 'james') errors.push('ruler!=james-retained-gate');
  if (!GATE_RECEIPT_SCHEMA.decisionEnum.includes(r.decision)) errors.push('decision-enum');
  for (const k of Object.keys(r)) if (FORBIDDEN_RECEIPT_KEYS.includes(k.toLowerCase())) errors.push(`forbidden-credential-field:${k}`);
  if (!Array.isArray(r.itemDecisions)) errors.push('itemDecisions-not-array');
  else {
    const want = sheet.items.map((i) => i.id);
    const got = r.itemDecisions.map((d) => d?.itemId);
    if (JSON.stringify([...got].sort()) !== JSON.stringify([...want].sort())) errors.push('itemDecisions-not-complete');
    if (new Set(got).size !== got.length) errors.push('itemDecisions-duplicate');
    for (const d of r.itemDecisions) {
      if (!OPTS.includes(d?.decision)) errors.push(`${d?.itemId}:decision-enum`);
      if (d?.decision && d.decision !== 'approve-proposal' && !String(d.note || '').trim()) errors.push(`${d.itemId}:note-required`);
      for (const k of Object.keys(d || {})) if (FORBIDDEN_RECEIPT_KEYS.includes(k.toLowerCase())) errors.push(`${d.itemId}:forbidden-credential-field:${k}`);
    }
    if (r.decision === 'approve' && r.itemDecisions.some((d) => d.decision !== 'approve-proposal')) errors.push('approve-with-nonapprove-items');
    if (r.decision === 'approve-with-changes' && !r.itemDecisions.some((d) => d.decision === 'approve-with-changes')) errors.push('approve-with-changes-no-changed-item');
  }
  if (!Array.isArray(r.conditions) || r.conditions.some((c) => typeof c !== 'string' || !c.trim())) errors.push('conditions-invalid');
  if (!String(r.ruledAt || '').trim()) errors.push('ruledAt-required');
  if (!String(r.letterRef || '').trim()) errors.push('letterRef-required');
  for (const k of ['executed', 'accepted', 'deployed', 'remoteWritten', 'decrypted']) if (r[k] === true) errors.push(`${k}-claim-forbidden`);
  return { valid: errors.length === 0, errors };
}

export function buildGateDispatch({ evidencePresent, packs }) {
  const { waves } = topoWaves(STEPS);
  const waveOf = Object.fromEntries(waves.flatMap((w, i) => w.map((id) => [id, i + 1])));
  const sheets = GATE_SHEETS.map((s) => {
    const step = STEPS.find((x) => x.id === s.stepId);
    const upstream = WAVE1_SHEETS.find((x) => x.stepId === s.dependsOn);
    return {
      ...s, wave: waveOf[s.stepId], phase: step?.phase, stepText: step?.step,
      ruler: step?.ruler, retained: step?.retained, deps: step?.deps,
      upstreamExcludedRetained: upstream?.excludedRetained ?? null,
      evidencePointers: s.evidence.map((f) => ({ file: f, present: !!evidencePresent[f], pointer: evidencePresent[f] ? `comms-methods/${f}` : null })),
      itemCount: s.items.length, status: 'pending-james-ruling', receipt: null,
    };
  });
  return {
    package: 'backup-james-retained-gate-dispatch', date: '2026-12-23', operator: 'liudi-s5',
    sheets, sheetCount: sheets.length,
    itemTotal: sheets.reduce((n, s) => n + s.itemCount, 0),
    ruledCount: 0,
    packs: packs?.length ?? null, latest: packs?.length ? packs[packs.length - 1] : null,
    receiptSchema: GATE_RECEIPT_SCHEMA,
    executed: false, dispatched: false, remoteWritten: false, decrypted: false,
    credentialTouched: false, deployed: false, accepted: false, ruling: null,
  };
}

export function validateGateDispatch(d) {
  const errors = [];
  if (!Array.isArray(d.sheets) || d.sheets.length !== 2) errors.push('sheets!=2');
  else {
    if (JSON.stringify(d.sheets.map((s) => s.stepId)) !== JSON.stringify(['S05', 'S06'])) errors.push('sheet-ids!=S05,S06');
    for (const s of d.sheets) {
      const step = STEPS.find((x) => x.id === s.stepId);
      if (!step || step.phase !== 'retained-gate' || step.retained !== true) errors.push(`${s.stepId}:not-retained-gate-step`);
      if (s.ruler !== 'james' || s.retained !== true) errors.push(`${s.stepId}:ruler/retained`);
      if (JSON.stringify(s.deps) !== JSON.stringify([s.dependsOn])) errors.push(`${s.stepId}:deps!=[${s.dependsOn}]`);
      const unlockStep = STEPS.find((x) => x.id === s.unlocks[0]);
      if (!unlockStep || !unlockStep.deps.includes(s.stepId)) errors.push(`${s.stepId}:unlock-not-downstream`);
      if (s.status !== 'pending-james-ruling' || s.receipt !== null) errors.push(`${s.stepId}:status/receipt-not-pending`);
      if (!s.items?.length || s.itemCount !== s.items.length) errors.push(`${s.stepId}:items`);
      const wantIds = GATE_SHEETS.find((g) => g.stepId === s.stepId)?.items.map((i) => i.id);
      if (JSON.stringify((s.items || []).map((i) => i.id)) !== JSON.stringify(wantIds)) errors.push(`${s.stepId}:item-ids-drift`);
      for (const it of s.items || []) {
        if (!it.item || !it.proposal || !it.sourceRef) errors.push(`${it.id}:incomplete`);
        if (JSON.stringify(it.options) !== JSON.stringify(OPTS)) errors.push(`${it.id}:options`);
      }
      if (!s.excludedFromGate) errors.push(`${s.stepId}:excludedFromGate-missing`);
      if (!s.upstreamExcludedRetained) errors.push(`${s.stepId}:upstream-exclusion-not-cited`);
      for (const p of s.evidencePointers || []) if (p.present && !p.pointer) errors.push(`${s.stepId}:${p.file}:present-no-pointer`);
    }
  }
  // 上游口径对版:A1/A2仍james未就绪,口令面仍两合法面,reserved-approver仍james
  if (!A1 || A1.ruler !== 'james' || A1.ready !== false) errors.push('upstream-A1-drift');
  if (!A2 || A2.ruler !== 'james' || A2.ready !== false) errors.push('upstream-A2-drift');
  if (JSON.stringify(PASSPHRASE_BOUNDARY.allowedSurfaces) !== JSON.stringify(['github-actions-secret', 'james-designated'])) errors.push('upstream-surfaces-drift');
  if (APPROVAL_SEATS.find((x) => x.seat === 'reserved-approver')?.holder !== 'james') errors.push('upstream-reserved-approver-drift');
  if (d.itemTotal !== (d.sheets || []).reduce((n, s) => n + (s.itemCount || 0), 0)) errors.push('itemTotal-mismatch');
  if (d.ruledCount !== 0) errors.push('ruledCount!=0');
  for (const k of ['executed', 'dispatched', 'remoteWritten', 'decrypted', 'credentialTouched', 'deployed', 'accepted'])
    if (d[k] !== false) errors.push(`${k}!=false`);
  if (d.ruling !== null) errors.push('ruling!=null');
  if (d.operator !== 'liudi-s5') errors.push('operator!=liudi-s5');
  return { valid: errors.length === 0, errors };
}

export function renderGatePage(d) {
  const secs = d.sheets.map((s) => {
    const rows = s.items.map((i) => `| ${i.id} | ${i.item} | ${i.proposal} | ${i.sourceRef} |`).join('\n');
    const ev = s.evidencePointers.map((p) => `${p.present ? '✓' : '✗缺'} comms-methods/${p.file}`).join('；');
    return `## ${s.stepId} ${s.title}（波${s.wave}，依赖${s.dependsOn}指挥官裁齐才到本闸，放行解锁${s.unlocks.join('/')}）\n\n证据：${ev}\n\n| 项 | 放行什么 | 提案口径 | 出处 |\n|---|---|---|---|\n${rows}\n\n不在本闸：${s.excludedFromGate}。上游排除面原文：${s.upstreamExcludedRetained}\n`;
  }).join('\n');
  return `# 备份James保留闸派单包（一页，2026-12-23）\n\n两闸共${d.itemTotal}项逐项放行，已裁${d.ruledCount}/2；包${d.packs}个，最新${d.latest?.name} ${d.latest?.bytes}B。谁裁恒James，指挥官/六弟回执整拒；回执逐项齐+letterRef才算放行，禁带任何凭证值。\n\n${secs}\n派单包齐≠已派单≠James已放行≠可真写/真解密。executed/dispatched/remoteWritten/decrypted/credentialTouched/deployed/accepted全false，ruling=null，待指挥官验收不自销账；真放行后施工仍走批准通道。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (['--execute', '--dispatch', '--send', '--decrypt', '--write-remote', '--mount'].some((f) => process.argv.includes(f))) {
    console.error('refused: james retained gate dispatch package is read-only, no dispatch'); process.exit(2);
  }
  const files = [...new Set(GATE_SHEETS.flatMap((s) => s.evidence))];
  const evidencePresent = Object.fromEntries(files.map((f) => [f, existsSync(join(HERE, f))]));
  const d = buildGateDispatch({ evidencePresent, packs: scanPacks() });
  const v = validateGateDispatch(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-james-retained-gate-dispatch-status-2026-12-23.json'), JSON.stringify({ ...d, validation: v }, null, 2));
    writeFileSync(join(HERE, 'backup-james-retained-gate-dispatch-page-2026-12-23.md'), renderGatePage(d));
  }
  console.log(JSON.stringify({
    sheets: d.sheets.map((s) => ({ stepId: s.stepId, wave: s.wave, deps: s.deps, unlocks: s.unlocks, items: s.itemCount,
      evidence: s.evidencePointers.map((p) => `${p.present ? 'present' : 'MISSING'}:${p.file}`) })),
    itemTotal: d.itemTotal, ruledCount: d.ruledCount, packs: d.packs, latest: d.latest, validation: v,
  }, null, 2));
}

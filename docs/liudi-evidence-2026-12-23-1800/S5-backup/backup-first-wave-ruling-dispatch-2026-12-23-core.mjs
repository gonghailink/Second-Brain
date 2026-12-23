// 接口卡五栏：归件=器官backup｜功能=备份首波四裁派单包(四裁逐项裁定单/证据指针/谁裁/回执格式)｜输入=真调用四证施工序总包波1四步S01-S04+各证施工包证据在册核查(只读本地)｜输出=派单包JSON+一页md+回执校验器｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不部署、不真写、不解密、不挂载、不碰凭证。
// 真缺口：施工序总包定波1四裁并行(S01证四挂载裁/S02证一台账排期裁/S03证二席位裁/S04证三格式复验人裁)，但每裁逐项裁什么、证据在哪、回执怎样填才算裁完解锁下一步，无一处派单成文——指挥官收到只有步名一句，裁了也无从逐项对版。本包补派单层，真调用施工序STEPS/topoWaves不复制步表。
// 诚实口径：派单包齐≠已派单≠已裁≠可施工；四裁谁裁全commander，保留域不在波1(S03的A1写档范围/A2 secret面归S05 James、S04口令面归S06 James，派单单内明示排除不偷渡)；回执批准≠执行，真施工仍走批准通道。
import { existsSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEPS, topoWaves, PROOF_PACKAGES } from './backup-four-evidence-construction-order-2026-12-23-core.mjs';
import { scanPacks } from './backup-four-evidence-acceptance-desk-2026-12-23-core.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));

// 四裁逐项裁定项：proposal=施工包提案原文口径(承各证证据)，options=指挥官可选裁法，unlocks=裁过解锁的施工序步。
export const SHEETS = [
  {
    stepId: 'S01', proofId: 'proof4-missing-day-alert', title: '证四报警挂载裁',
    evidence: ['backup-alert-mount-package-evidence-2026-12-23.md', 'backup-local-cron-mount-draft-evidence-2026-12-23.md', 'backup-proof4-alert-mount-acceptance-evidence-2026-12-23.md'],
    items: [
      { id: 'S01-1', item: '挂载点', proposal: 'B六弟本地cron先行(07:30 Asia/Shanghai,stale>1天即抓不碰secret)+A workflow失败步作第二层', options: ['approve-proposal', 'approve-with-changes', 'reject', 'defer'] },
      { id: 'S01-2', item: '阈值与去重升级', proposal: 'stale>1天/近7天缺失/尺寸比0.8-1.25,去重24h同kind只报一次,未ack连串3次或24h升level1、72h升level2', options: ['approve-proposal', 'approve-with-changes', 'reject', 'defer'] },
      { id: 'S01-3', item: '收件席', proposal: '指挥官首收查排期+六弟同收复扫,James仅stale>=3天或指挥官24h未ack升级收', options: ['approve-proposal', 'approve-with-changes', 'reject', 'defer'] },
      { id: 'S01-4', item: '挂载回读验收RB1-RB8', proposal: '裁定在册/cron实存回读/演练四景/去重六景/真触发首报闭环/ok连跑2日零信/升级闸/连跑2日不回退才记证四satisfied', options: ['approve-proposal', 'approve-with-changes', 'reject', 'defer'] },
      { id: 'S01-5', item: '真挂载时点与批准通道', proposal: '裁后照草案挂载,批准通道合并一张卡,回滚撤cron一条', options: ['approve-proposal', 'approve-with-changes', 'reject', 'defer'] },
    ],
    excludedRetained: 'A第二层workflow失败步的secret登记归保留域升James,不在本裁内',
    unlocks: ['S07'],
  },
  {
    stepId: 'S02', proofId: 'proof1-github-pack-and-schedule', title: '证一台账与排期裁',
    evidence: ['backup-ledger-repo-landing-evidence-2026-12-23.md', 'backup-proof1-schedule-check-package-evidence-2026-12-23.md'],
    items: [
      { id: 'S02-1', item: '台账落点与格式', proposal: '仓backups/LEDGER.jsonl,JSONL append-only,schema=backup-ledger/v1,事件7类,哈希链,禁凭证字段,订正只append correction', options: ['approve-proposal', 'approve-with-changes', 'reject', 'defer'] },
      { id: 'S02-2', item: '台账更新节奏', proposal: '每包commit同附pack-landed行/每日06:00查缺失留痕报警/同步复验演练同变更append/每周回读审计漂移逐名', options: ['approve-proposal', 'approve-with-changes', 'reject', 'defer'] },
      { id: 'S02-3', item: '台账回读RB1-RB8', proposal: '文件在位/包行数相等/名字节sha256三同/链重算/缺失逐日有行/无禁字段/新包同commit带行连跑2天(RB8 workflow+secret升James)', options: ['approve-proposal', 'approve-with-changes', 'reject', 'defer'] },
      { id: 'S02-4', item: '排期容差与连跑口径', proposal: 'cron 30 21 * * * UTC=北京05:30,±60分钟窗内算排期实跑,手动dispatch不计,连跑2个北京日期无缺口逐包窗内作者brain-backup-bot且Actions event=schedule success逐日对commit,缺一streak清零', options: ['approve-proposal', 'approve-with-changes', 'reject', 'defer'] },
      { id: 'S02-5', item: '漂移处置与Actions核查派工', proposal: '晚/早偏离与缺包日逐包登记查Actions(commander),容差重校须攒>=7日延迟分布不事后放宽洗白,Actions event面本地不可见待指挥官侧核派工', options: ['approve-proposal', 'approve-with-changes', 'reject', 'defer'] },
    ],
    excludedRetained: 'workflow禁用/secret缺失修复与台账RB8归保留域升James(S09),不在本裁内',
    unlocks: ['S08', 'S09'],
  },
  {
    stepId: 'S03', proofId: 'proof2-netdisk-timed-sync', title: '证二写档席位裁',
    evidence: ['backup-proof2-netdisk-write-preapply-evidence-2026-12-23.md'],
    items: [
      { id: 'S03-1', item: 'A3 workflow加同步步', proposal: 'workflow加同步步+批准通道合并一卡(施工在S12,本裁只定口径)', options: ['approve-proposal', 'approve-with-changes', 'reject', 'defer'] },
      { id: 'S03-2', item: 'A6定时节奏与失败报警', proposal: '定时同步节奏+失败报警挂载口径(与证四报警面衔接)', options: ['approve-proposal', 'approve-with-changes', 'reject', 'defer'] },
      { id: 'S03-3', item: 'A8手动试点批', proposal: '手动试点同步最新2份只加不删不覆写+回读三同,试点过才进定时(S10依赖S03+S05)', options: ['approve-proposal', 'approve-with-changes', 'reject', 'defer'] },
      { id: 'S03-4', item: '批准席位五席分离', proposal: 'proposer=liudi-s5/approver=commander自批整拒/reserved-approver=james,executor与readback-verifier由指挥官指定且须分离,批准≠执行', options: ['approve-proposal', 'approve-with-changes', 'reject', 'defer'] },
      { id: 'S03-5', item: '回滚5触发与回读RB1-RB8', proposal: '哈希不符停写隔离/误传删除双放行另单/凭证疑泄先吊销报James/连败禁用回手动/漂移冻结;RB清单实读至连跑2包定时报警生效才记证二satisfied', options: ['approve-proposal', 'approve-with-changes', 'reject', 'defer'] },
    ],
    excludedRetained: 'A1写档范围定版+A2 repo secret登记面归S05 James放行,不在本裁内,本裁过不解锁真写',
    unlocks: ['S05'],
  },
  {
    stepId: 'S04', proofId: 'proof3-decrypt-reverify-registry', title: '证三解密登记裁',
    evidence: ['backup-proof3-decrypt-registry-package-evidence-2026-12-23.md'],
    items: [
      { id: 'S04-1', item: '登记落点与格式', proposal: 'backups/DECRYPT-REGISTRY.jsonl,schema=backup-decrypt-registry/v1,事件4类,verified须entries>=30/plainSha256/verifier/passphraseSurface/verifiedAt,哈希链,禁字段9个整拒', options: ['approve-proposal', 'approve-with-changes', 'reject', 'defer'] },
      { id: 'S04-2', item: '隔离流程7步', proposal: '放行→选包钉哈希登记pending→隔离面就绪(生产写关外网关明文仅隔离区)→真解密只算entries与明文哈希→登记结果→销毁明文残留非零作废→回读验收', options: ['approve-proposal', 'approve-with-changes', 'reject', 'defer'] },
      { id: 'S04-3', item: '独立复验人指定', proposal: '复验人独立于producer,由指挥官指定席位(回执须写名),自验整拒', options: ['approve-proposal', 'approve-with-changes', 'reject', 'defer'] },
      { id: 'S04-4', item: '回读验收RB1-RB8', proposal: '文件在位/最新包pass行密文三同/entries>=30且复验独立/合法面无禁字段/链重算/销毁残留0/连跑2新包pass/口令面放行记录在册(RB8 James)', options: ['approve-proposal', 'approve-with-changes', 'reject', 'defer'] },
    ],
    excludedRetained: '口令面登记(github-actions-secret/james-designated)+真解密放行归S06 James,不在本裁内,本裁过不解锁真解密',
    unlocks: ['S06'],
  },
];

// 回执格式：指挥官逐裁回一封，逐项裁定齐才算裁完；approve-with-changes/reject/defer逐项须带note。
export const RECEIPT_SCHEMA = {
  fields: ['sheetId', 'ruler', 'decision', 'itemDecisions', 'conditions', 'ruledAt', 'letterRef'],
  decisionEnum: ['approve', 'approve-with-changes', 'reject', 'defer'],
  itemDecisionEnum: ['approve-proposal', 'approve-with-changes', 'reject', 'defer'],
  rules: [
    'ruler恒commander(波1四裁),他人回执整拒',
    'itemDecisions逐项齐全不重不漏,逐项decision在枚举内',
    '整裁approve须逐项全approve-proposal;有改/拒/缓整裁不得报approve',
    'approve-with-changes/reject/defer逐项须带note写清改什么/为何拒/等什么',
    'conditions可空数组,非空逐条字符串',
    'ruledAt与letterRef必填,无信件引用不算裁',
    '回执批准≠执行:解锁步仍须批准通道与保留域闸',
  ],
};

export function validateReceipt(sheet, r) {
  const errors = [];
  if (!r || typeof r !== 'object') return { valid: false, errors: ['receipt-not-object'] };
  if (r.sheetId !== sheet.stepId) errors.push('sheetId-mismatch');
  if (r.ruler !== 'commander') errors.push('ruler!=commander');
  if (!RECEIPT_SCHEMA.decisionEnum.includes(r.decision)) errors.push('decision-enum');
  if (!Array.isArray(r.itemDecisions)) errors.push('itemDecisions-not-array');
  else {
    const want = sheet.items.map((i) => i.id);
    const got = r.itemDecisions.map((d) => d?.itemId);
    if (JSON.stringify([...got].sort()) !== JSON.stringify([...want].sort())) errors.push('itemDecisions-not-complete');
    if (new Set(got).size !== got.length) errors.push('itemDecisions-duplicate');
    for (const d of r.itemDecisions) {
      if (!RECEIPT_SCHEMA.itemDecisionEnum.includes(d?.decision)) errors.push(`${d?.itemId}:decision-enum`);
      if (d?.decision && d.decision !== 'approve-proposal' && !String(d.note || '').trim()) errors.push(`${d.itemId}:note-required`);
    }
    if (r.decision === 'approve' && r.itemDecisions.some((d) => d.decision !== 'approve-proposal')) errors.push('approve-with-nonapprove-items');
    if (r.decision === 'approve-with-changes' && !r.itemDecisions.some((d) => d.decision === 'approve-with-changes')) errors.push('approve-with-changes-no-changed-item');
  }
  if (!Array.isArray(r.conditions) || r.conditions.some((c) => typeof c !== 'string' || !c.trim())) errors.push('conditions-invalid');
  if (!String(r.ruledAt || '').trim()) errors.push('ruledAt-required');
  if (!String(r.letterRef || '').trim()) errors.push('letterRef-required');
  for (const k of ['executed', 'accepted', 'deployed']) if (r[k] === true) errors.push(`${k}-claim-forbidden`);
  return { valid: errors.length === 0, errors };
}

export function buildDispatch({ evidencePresent, packs }) {
  const { waves } = topoWaves(STEPS);
  const wave1 = waves[0];
  const sheets = SHEETS.map((s) => {
    const step = STEPS.find((x) => x.id === s.stepId);
    return {
      ...s, wave: 1, phase: step?.phase, stepText: step?.step, ruler: step?.ruler, retained: step?.retained,
      evidencePointers: s.evidence.map((f) => ({ file: f, present: !!evidencePresent[f], pointer: evidencePresent[f] ? `comms-methods/${f}` : null })),
      itemCount: s.items.length, status: 'pending-ruling', receipt: null,
    };
  });
  return {
    package: 'backup-first-wave-ruling-dispatch', date: '2026-12-23', operator: 'liudi-s5',
    wave1, dispatchMode: 'parallel-four-sheets', sheets,
    totalItems: sheets.reduce((a, s) => a + s.itemCount, 0),
    ruledCount: 0, receiptSchema: RECEIPT_SCHEMA,
    packs: packs?.length ?? null, latest: packs?.length ? packs[packs.length - 1] : null,
    proofPackages: PROOF_PACKAGES,
    executed: false, dispatched: false, remoteWritten: false, decrypted: false, mounted: false,
    workflowModified: false, credentialTouched: false, deployed: false, accepted: false, ruling: null,
  };
}

export function validateDispatch(d) {
  const errors = [];
  if (!Array.isArray(d.sheets) || d.sheets.length !== 4) errors.push('sheets!=4');
  else {
    if (JSON.stringify(d.sheets.map((s) => s.stepId)) !== JSON.stringify(['S01', 'S02', 'S03', 'S04'])) errors.push('sheet-ids');
    if (JSON.stringify(d.wave1) !== JSON.stringify(['S01', 'S02', 'S03', 'S04'])) errors.push('wave1-mismatch');
    const itemIds = new Set();
    for (const s of d.sheets) {
      if (s.ruler !== 'commander') errors.push(`${s.stepId}:ruler!=commander`);
      if (s.retained !== false) errors.push(`${s.stepId}:wave1-retained`);
      if (s.phase !== 'ruling') errors.push(`${s.stepId}:phase!=ruling`);
      if (s.status !== 'pending-ruling' || s.receipt !== null) errors.push(`${s.stepId}:status-not-pending`);
      if (!s.excludedRetained || !String(s.excludedRetained).includes('James')) errors.push(`${s.stepId}:excludedRetained-missing-james`);
      if (!Array.isArray(s.unlocks) || !s.unlocks.length) errors.push(`${s.stepId}:unlocks-empty`);
      for (const u of s.unlocks || []) {
        const target = STEPS.find((x) => x.id === u);
        if (!target) errors.push(`${s.stepId}:unlock-unknown-${u}`);
        else if (!target.deps.includes(s.stepId)) errors.push(`${s.stepId}:unlock-not-dependent-${u}`);
      }
      if (!s.evidencePointers?.length) errors.push(`${s.stepId}:evidence-empty`);
      for (const e of s.evidencePointers || []) if (e.present && !e.pointer) errors.push(`${s.stepId}:evidence-no-pointer`);
      for (const i of s.items) {
        if (itemIds.has(i.id)) errors.push(`duplicate-item-${i.id}`);
        itemIds.add(i.id);
        if (!i.item || !i.proposal || !Array.isArray(i.options) || i.options.length !== 4) errors.push(`${i.id}:incomplete`);
      }
      if (s.itemCount !== s.items.length) errors.push(`${s.stepId}:itemCount-mismatch`);
      const canonical = SHEETS.find((x) => x.stepId === s.stepId);
      if (JSON.stringify(s.items.map((i) => i.id)) !== JSON.stringify(canonical.items.map((i) => i.id)))
        errors.push(`${s.stepId}:items-not-canonical`);
    }
    if (d.totalItems !== itemIds.size) errors.push('totalItems-mismatch');
  }
  if (d.ruledCount !== 0) errors.push('ruledCount!=0');
  if (JSON.stringify(d.receiptSchema?.fields) !== JSON.stringify(RECEIPT_SCHEMA.fields)) errors.push('receiptSchema-fields');
  for (const k of ['executed', 'dispatched', 'remoteWritten', 'decrypted', 'mounted', 'workflowModified', 'credentialTouched', 'deployed', 'accepted'])
    if (d[k] !== false) errors.push(`${k}!=false`);
  if (d.ruling !== null) errors.push('ruling!=null');
  if (d.operator !== 'liudi-s5') errors.push('operator!=liudi-s5');
  return { valid: errors.length === 0, errors };
}

export function renderPage(d) {
  const blocks = d.sheets.map((s) => {
    const items = s.items.map((i) => `| ${i.id} | ${i.item} | ${i.proposal} |`).join('\n');
    const ev = s.evidencePointers.map((e) => e.pointer || `${e.file}(缺)`).join('；');
    return `## ${s.stepId} ${s.title}（谁裁=${s.ruler}，裁过解锁${s.unlocks.join('/')}）\n\n证据指针：${ev}\n\n保留域排除：${s.excludedRetained}\n\n| 项 | 裁什么 | 提案口径 |\n|---|---|---|\n${items}\n`;
  }).join('\n');
  return `# 备份首波四裁派单包（一页，2026-12-23）\n\n波1四裁并行派单，逐项共${d.totalItems}项，已裁${d.ruledCount}/4。包${d.packs}个，最新${d.latest?.name} ${d.latest?.bytes}B。四证仍0/4，派单包齐≠已派单≠已裁≠可施工。\n\n${blocks}\n## 回执格式（逐裁一封）\n\n字段：${RECEIPT_SCHEMA.fields.join(' / ')}；整裁枚举：${RECEIPT_SCHEMA.decisionEnum.join(' / ')}；逐项枚举：${RECEIPT_SCHEMA.itemDecisionEnum.join(' / ')}。\n\n${RECEIPT_SCHEMA.rules.map((r) => `- ${r}`).join('\n')}\n\nexecuted/dispatched/remoteWritten/decrypted/mounted/workflowModified/credentialTouched/deployed/accepted全false，ruling=null，待指挥官验收不自销账。\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (['--execute', '--dispatch', '--send', '--decrypt', '--mount', '--write-remote'].some((f) => process.argv.includes(f))) {
    console.error('refused: first-wave ruling dispatch package is read-only'); process.exit(2);
  }
  const files = [...new Set(SHEETS.flatMap((s) => s.evidence))];
  const evidencePresent = Object.fromEntries(files.map((f) => [f, existsSync(join(HERE, f))]));
  const d = buildDispatch({ evidencePresent, packs: scanPacks() });
  const v = validateDispatch(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-first-wave-ruling-dispatch-status-2026-12-23.json'), JSON.stringify({ ...d, validation: v }, null, 2));
    writeFileSync(join(HERE, 'backup-first-wave-ruling-dispatch-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({
    wave1: d.wave1, sheets: d.sheets.map((s) => `${s.stepId}:${s.itemCount}项→解锁${s.unlocks.join('/')}`),
    totalItems: d.totalItems, ruledCount: d.ruledCount, packs: d.packs, latest: d.latest,
    evidencePresent: `${Object.values(evidencePresent).filter(Boolean).length}/${files.length}`, validation: v,
  }, null, 2));
}

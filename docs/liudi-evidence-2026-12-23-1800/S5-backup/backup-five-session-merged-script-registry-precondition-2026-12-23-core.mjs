// 接口卡五栏：归件=器官backup｜功能=备份五场合并脚本登记前置包(五场各一合并脚本规格登记/指纹/完整性闸,只读本地)｜输入=真调用合并计划sessionPlan/cardGate/CARD_SURFACES+批准通道WRITE_PLANS/countCards/precheck+施工序STEPS｜输出=脚本登记册投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不写真脚本落盘执行、不弹卡、不真写、不碰凭证。
// 真缺口:合并计划只定一场一卡,批准通道precheck只收mergedScriptReady布尔——五场脚本各须写死哪些写步/快照/回滚/回读/幂等、规格指纹怎样钉、登记后规格漂移怎样挡、哪场脚本登记齐才喂开卡闸,无一处实算;脚本未写死逐条跑正是逐张弹卡事故。本包补脚本规格登记层,不复制上游判定,规格为提案待指挥官裁。
// 诚实口径:登记册齐≠脚本已写≠已登记≠已弹卡≠已施工;真登记在册0时五场全blocked;S09/S12保留域James席,规格只记面名不记凭证值。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEPS } from './backup-four-evidence-construction-order-2026-12-23-core.mjs';
import { WRITE_PLANS, countCards, precheck } from './backup-construction-approved-channel-2026-12-23-core.mjs';
import { CARD_SURFACES, CARD_STEPS, sessionPlan, cardGate, buildPlan, validatePlan } from './backup-approval-card-merge-plan-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
// 五场脚本规格(提案待裁):S07/S08写步真引WRITE_PLANS;S09/S10/S12提案写步,每场单mergeGroup=1卡
const PROPOSAL_WRITES = {
  S09: [{ id: 'S09-W1', do: 'workflow排期核查修复改动一次提交(面名workflow-secret,不记值)', card: true, mergeGroup: 's09-workflow-secret' },
        { id: 'S09-W2', do: '回读workflow表达式与secret面名在册(不读值)', card: false, mergeGroup: null }],
  S10: [{ id: 'S10-W1', do: '网盘手动试点同步最新2份只加不删不覆写', card: true, mergeGroup: 's10-netdisk-write' },
        { id: 'S10-W2', do: '回读三同(名+字节+sha)与本地对版', card: false, mergeGroup: null }],
  S12: [{ id: 'S12-W1', do: 'workflow加同步步定时跑+失败报警一次提交(依赖S10先行)', card: true, mergeGroup: 's12-workflow-sync' },
        { id: 'S12-W2', do: '回读workflow同步步与报警面在册', card: false, mergeGroup: null }],
};
export function scriptSpec(id) {
  const plan = WRITE_PLANS[id];
  const writes = plan ? plan.writes : PROPOSAL_WRITES[id];
  const spec = {
    scriptId: `merged-script-${id.toLowerCase()}-2026-12-23`, session: `one-card-${id}`, step: id,
    title: STEPS.find(s => s.id === id).step, surface: CARD_SURFACES[id].surface,
    retained: CARD_SURFACES[id].retained, rulerSeat: CARD_SURFACES[id].retained ? 'james' : 'commander',
    writes, downloads: 0, unmergeable: 0,
    snapshot: plan ? '施工前快照:本地生成物/现态指纹留存' : `施工前快照:${CARD_SURFACES[id].surface}现态指纹留存`,
    rollback: plan ? plan.rollback : ['未执行:规格弃置零痕迹', '已执行不符:按快照整场回滚(再一张卡开工前说清)', '回滚后对应证记unsatisfied不冒充'],
    readback: plan ? plan.readback : ['回读面名/计数/指纹与规格逐项对版', '不符整场判失败不部分销账'],
    idempotency: '同规格指纹重复登记拒;执行重跑先查现态已达目标则零写步退出',
    announce: `点1张卡/${id} ${STEPS.find(s => s.id === id).step}/合并脚本一次execute`,
    status: 'proposal-awaiting-commander-ruling',
  };
  spec.cards = countCards(spec).cards;
  spec.specHash = sha(JSON.stringify({ ...spec, specHash: undefined })).slice(0, 16);
  return spec;
}
export const SPECS = Object.fromEntries(CARD_STEPS.map(id => [id, scriptSpec(id)]));
const FORBIDDEN_KEYS = /token|secret_value|password|passphrase|credential_value|api[_-]?key/i;
// 规格完整性闸:逐名拒
export function validateSpec(spec) {
  const errs = [];
  if (!CARD_STEPS.includes(spec.step)) errs.push(`unknown-step:${spec.step}`);
  else if (spec.surface !== CARD_SURFACES[spec.step].surface) errs.push('surface-mismatch');
  if (spec.retained && spec.rulerSeat !== 'james') errs.push('retained-seat-not-james');
  if (!spec.writes?.some(w => w.card)) errs.push('no-card-write');
  if (countCards(spec).cards !== 1) errs.push(`cards-not-one:${countCards(spec).cards}`);
  if (spec.downloads > 0) errs.push('downloads-unmerged');
  if (!spec.snapshot) errs.push('snapshot-missing');
  if (!spec.rollback?.length) errs.push('rollback-missing');
  if (!spec.readback?.length) errs.push('readback-missing');
  if (!spec.idempotency) errs.push('idempotency-missing');
  if (FORBIDDEN_KEYS.test(JSON.stringify(spec.writes))) errs.push('credential-key-in-spec');
  const expect = sha(JSON.stringify({ ...spec, specHash: undefined })).slice(0, 16);
  if (spec.specHash !== expect) errs.push('spec-hash-drift');
  return errs;
}
// 登记闸:登记事件须指挥官回执引用+规格指纹对版+登记席≠裁席;登记齐的场才喂cardGate mergedScriptsReady(逐场计,非全有全无)
export function registerScripts(events = []) {
  const registered = {}, invalid = [];
  const seenHash = new Set();
  for (const e of events) {
    const spec = SPECS[e.step];
    const bad = [];
    if (!spec) bad.push('unknown-step');
    else {
      if (e.specHash !== spec.specHash) bad.push('hash-drift');
      if (!e.letterRef) bad.push('letter-ref-missing');
      if (e.registrar === spec.rulerSeat) bad.push('registrar-equals-ruler');
      if (registered[e.step]) bad.push('duplicate-registration');
      if (seenHash.has(e.specHash)) bad.push('duplicate-hash');
      if (FORBIDDEN_KEYS.test(JSON.stringify(e))) bad.push('credential-key');
    }
    if (bad.length) invalid.push({ step: e.step, reasons: bad });
    else { registered[e.step] = e; seenHash.add(e.specHash); }
  }
  return { registered, registeredSteps: Object.keys(registered), invalid };
}
export async function buildRegistry() {
  const plan = await buildPlan();
  const sessions = sessionPlan().sessions;
  const rows = CARD_STEPS.map(id => ({ step: id, session: sessions.find(s => s.steps[0] === id).session,
    scriptId: SPECS[id].scriptId, surface: SPECS[id].surface, retained: SPECS[id].retained,
    writes: SPECS[id].writes.length, cardWrites: SPECS[id].writes.filter(w => w.card).length,
    cards: SPECS[id].cards, specHash: SPECS[id].specHash, specErrs: validateSpec(SPECS[id]),
    upstreamPrecheck: WRITE_PLANS[id] ? precheck({ stepId: id, rulingApproved: false, localVerified: true, mergedScriptReady: false, jamesOnline: true, isNight: false, rollbackReady: true }).verdict : null,
    registered: false }));
  const R = (stepId, ruler = 'commander') => ({ stepId, ruler, decision: 'approved', letterRef: 'SIM-ONLY', simOnly: true });
  const allR = STEPS.map(s => R(s.id, s.phase === 'retained-gate' ? 'james' : 'commander'));
  const reg = ids => registerScripts(ids.map(id => ({ step: id, specHash: SPECS[id].specHash, letterRef: 'SIM-ONLY', registrar: 'liudi-s5' })));
  const sc = (name, receipts, regIds) => {
    const r = reg(regIds);
    // 逐场喂闸:已登记场mergedScriptsReady=true,其余false——用cardGate全量近似后逐场修正
    const g = cardGate(receipts, { mergedScriptsReady: true });
    const ready = g.rows.filter(row => row.verdict.startsWith('ready') && r.registeredSteps.includes(row.id)).length;
    return { name, registered: r.registeredSteps.length, invalid: r.invalid.length, readyCards: ready };
  };
  const scenarios = [
    sc('no-registration', allR, []),
    sc('all-five-registered', allR, CARD_STEPS),
    sc('s07s08-registered-only', allR, ['S07', 'S08']),
    sc('registered-no-receipt', [], CARD_STEPS),
    sc('duplicate-registration', allR, ['S07', 'S07']),
  ];
  const drift = registerScripts([{ step: 'S07', specHash: 'deadbeefdeadbeef', letterRef: 'SIM-ONLY', registrar: 'liudi-s5' }]);
  const fingerprint = sha(rows.map(r => `${r.step}:${r.specHash}`).join('|')).slice(0, 12);
  return {
    kind: 'backup-five-session-merged-script-registry-precondition', date: '2026-12-23', operator: 'liudi-s5', organ: 'backup',
    rows, specCount: rows.length, specErrTotal: rows.reduce((a, r) => a + r.specErrs.length, 0),
    totalCards: rows.reduce((a, r) => a + r.cards, 0), retainedSpecs: rows.filter(r => r.retained).length,
    registeredOnFile: 0, readyCardsNow: 0, upstreamPlanErrs: validatePlan(plan),
    scenarios, driftInvalid: drift.invalid.length, fingerprint, fourEvidence: '0/4',
    judgement: 'script-specs-mapped-awaiting-registration-receipts',
    boundary: '登记册齐≠脚本已写≠已登记≠已弹卡≠已施工≠四证齐(仍0/4);五场各一脚本规格提案待裁,登记后指纹漂移整拒',
    executed: false, scriptWritten: false, registered: false, cardShown: false, mounted: false,
    remoteWritten: false, workflowModified: false, credentialTouched: false, deployed: false,
    accepted: false, sent: false, ruling: null,
  };
}
export function validateRegistry(d) {
  const errs = [];
  if (d.rows.map(r => r.step).join(',') !== 'S07,S08,S09,S10,S12') errs.push('五场集漂移');
  if (d.specErrTotal !== 0 || d.totalCards !== 5 || d.rows.some(r => r.cards !== 1)) errs.push('规格完整性/一卡一场漂移');
  if (new Set(d.rows.map(r => r.specHash)).size !== 5) errs.push('指纹不唯一');
  if (d.retainedSpecs !== 2) errs.push('保留域规格非2');
  if (d.registeredOnFile !== 0 || d.readyCardsNow !== 0) errs.push('真状态冒充');
  if (d.upstreamPlanErrs.length) errs.push('上游validate红');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  if (sc['all-five-registered']?.readyCards !== 5) errs.push('五登记就绪非5');
  if (sc['no-registration']?.readyCards !== 0 || sc['registered-no-receipt']?.readyCards !== 0) errs.push('双闸冒充');
  if (sc['s07s08-registered-only']?.readyCards !== 2) errs.push('逐场喂闸非2');
  if (sc['duplicate-registration']?.invalid !== 1 || d.driftInvalid !== 1) errs.push('重复/漂移未挡');
  if (d.executed || d.scriptWritten || d.registered || d.cardShown || d.accepted || d.ruling !== null) errs.push('冒充已写/登记/弹卡/验收/已裁');
  return errs;
}
export function renderPage(d) {
  return `# 备份五场合并脚本登记前置一页 2026-12-23（未发送,待指挥官验收）\n\n五场规格${d.specCount}件各1卡合计${d.totalCards}卡、规格错${d.specErrTotal}、保留域规格${d.retainedSpecs}、真登记在册${d.registeredOnFile}、现ready卡${d.readyCardsNow}、四证${d.fourEvidence}。\n${d.boundary}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--execute', '--show-card', '--register', '--write-script', '--mount', '--send'].includes(x))) { console.error('拒绝:脚本登记前置包只读本地不弹卡不真写'); process.exit(2); }
  const d = await buildRegistry();
  const errs = validateRegistry(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-five-session-merged-script-registry-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 2));
    writeFileSync(join(HERE, 'backup-five-session-merged-script-registry-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ rows: d.rows.map(r => `${r.step}:${r.cards}卡:${r.specHash}`), scenarios: d.scenarios, judgement: d.judgement, fingerprint: d.fingerprint, validateErrs: errs }, null, 2));
  if (errs.length) process.exit(1);
  process.exitCode = 1; // 四证0/4报警态
}

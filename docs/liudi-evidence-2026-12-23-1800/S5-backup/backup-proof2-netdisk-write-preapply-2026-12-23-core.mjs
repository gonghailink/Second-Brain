// 接口卡五栏：归件=器官backup｜功能=备份证二网盘写档前置包(写档申请清单/批准席位/回滚/回读验收,补证二package层)｜输入=真调用网盘同步计划+同步台核心+本地backups只读清单｜输出=前置包JSON+校验判定｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不部署、不真写网盘、不碰凭证值。
// 真缺口：证二已有同步计划dry-run+同步台样机,但写档怎样申请、谁批、写坏怎样退、写后怎样验无成文施工序;写档一放行无前置包可走。本包补package层,不复制计划/差异逻辑(真调用planSync/validatePlan/diffManifests)。
// 诚实口径：前置包齐≠已申请≠已批≠网盘已写≠证二齐(四证仍0/4);网盘写档范围+repo secret属保留域升James,真写走批准通道;本包不含任何凭证值。
import { scanLocal, planSync, validatePlan, KNOWN_REMOTE, REMOTE_DIR, KEEP_LATEST } from './backup-netdisk-sync-plan-2026-12-23-core.mjs';
import { diffManifests } from './backup-netdisk-sync-desk-2026-12-23-core.mjs';

export const OPERATOR = 'liudi-s5';
export const FORBIDDEN_KEYS = ['passphrase', 'secret', 'token', 'password', 'plaintext', 'key', 'credential'];

// 写档申请清单(提案,待指挥官裁;涉保留域项升James):每项带就绪态,未就绪逐名不冒充。
export const APPLICATION_CHECKLIST = [
  { id: 'A1', item: '写档范围定版:仅' + REMOTE_DIR + '/ 目录、仅 brain-YYYY-MM-DD.json.gpg、只加不删不覆写', ruler: 'james', ready: false, note: '写档范围扩权属保留域' },
  { id: 'A2', item: 'repo secret登记面确认(只记面名不记值)', ruler: 'james', ready: false, note: '凭证登记保留域,值永不进文件/聊天/日志' },
  { id: 'A3', item: 'workflow加同步步施工序与批准通道合并一卡', ruler: 'commander', ready: false, note: '改workflow走批准通道,不连环弹卡' },
  { id: 'A4', item: '同步目标集口径:最新' + KEEP_LATEST + '份+旧份retain-no-delete', ruler: 'commander', ready: true, note: '承同步计划dry-run已实算' },
  { id: 'A5', item: '哈希冲突处置:同名哈希不一致停写报指挥官,永不覆写', ruler: 'commander', ready: true, note: '承计划conflict-refuse-overwrite' },
  { id: 'A6', item: '定时同步节奏与失败报警挂载(证四联动)', ruler: 'commander', ready: false, note: '节奏未定版前只手动试点' },
  { id: 'A7', item: '回滚方案与回读验收清单过目', ruler: 'commander', ready: true, note: '本包ROLLBACK+RB清单' },
  { id: 'A8', item: '试点批:先手动同步最新2份→回读→再裁定时', ruler: 'commander', ready: false, note: '试点不过不进定时' },
];

// 批准席位(提案):制单/批准/执行/回读四席分离,自批整拒;保留域两项James终批。
export const APPROVAL_SEATS = [
  { seat: 'proposer', role: '制单:出同步计划dry-run+差异清单', holder: 'liudi-s5' },
  { seat: 'approver', role: '批准:计划过目,≠proposer', holder: 'commander' },
  { seat: 'reserved-approver', role: '保留域终批:写档范围+secret登记面', holder: 'james' },
  { seat: 'executor', role: '执行:批准后照计划只加上传,批准≠执行', holder: 'pending-commander-designation' },
  { seat: 'readback-verifier', role: '回读:独立核网盘清单哈希,≠executor', holder: 'pending-commander-designation' },
];

// 回滚(提案):只加不删架构下回滚=停写+隔离,不删已传份(删须另行双放行)。
export const ROLLBACK = [
  { trigger: '试点回读哈希不符', action: '停定时/停后续写,问题份隔离标注,不覆写不删除,报指挥官查因', ruler: 'commander' },
  { trigger: '误传非目标文件', action: '停写,清单逐名登记;删除须指挥官+James双放行另单执行', ruler: 'commander+james' },
  { trigger: '写档凭证疑似泄露', action: '先吊销后留痕,停写,报James;新登记保留域', ruler: 'james' },
  { trigger: 'workflow同步步故障连败', action: '禁用同步步回手动试点态,备份主路不受影响,修后重走批准通道', ruler: 'commander' },
  { trigger: '网盘清单与本地漂移扩大', action: '冻结写档,差异四类逐名对账,裁定后才恢复', ruler: 'commander' },
];

// 回读验收RB1-RB8(提案,待指挥官裁)
export const READBACK_CHECKS = [
  { id: 'RB1', check: '网盘' + REMOTE_DIR + '/ 清单实读,最新' + KEEP_LATEST + '份在位' },
  { id: 'RB2', check: '最新2份名/字节/sha256与本地逐一三同' },
  { id: 'RB3', check: '旧份retain未删未改(12-17首包哈希对版)' },
  { id: 'RB4', check: '无计划外文件,delete/overwrite计数恒0' },
  { id: 'RB5', check: '写档范围未越界:目录外零写入' },
  { id: 'RB6', check: '登记行落账:计划/批准/执行/回读四席与时刻在册,无凭证值' },
  { id: 'RB7', check: '连跑2个新包各同步+回读过(指挥官裁,防一次侥幸)' },
  { id: 'RB8', check: '定时同步挂载与失败报警生效(证四联动)才记证二satisfied' },
];

export function buildPackage(backupsDir) {
  const packs = scanLocal(backupsDir);
  const plan = planSync(packs);
  const diff = diffManifests(packs);
  const readyCount = APPLICATION_CHECKLIST.filter((a) => a.ready).length;
  return {
    package: 'backup-proof2-netdisk-write-preapply', date: '2026-12-23', operator: OPERATOR,
    checklist: APPLICATION_CHECKLIST, approvalSeats: APPROVAL_SEATS,
    rollback: ROLLBACK, readbackChecks: READBACK_CHECKS,
    dryRun: {
      packs: packs.length, latestPack: packs.at(-1)?.file, latestBytes: packs.at(-1)?.bytes,
      knownRemote: KNOWN_REMOTE.map((r) => r.file),
      planSummary: plan.summary, planValid: validatePlan(plan).valid === true,
      diff: { missingRemote: diff.missingRemote, hashConflict: diff.hashConflict.length, verified: diff.verified, extraRemote: diff.extraRemote.map((e) => e.file) },
      checklistReady: `${readyCount}/${APPLICATION_CHECKLIST.length}`,
      proof2Item: 'unsatisfied', // 网盘仍停12-17,未真写不翻证
    },
    readinessBefore: 'prototype', readinessAfter: 'package',
    executed: false, remoteWritten: false, deleted: false, credentialTouched: false, deployed: false, accepted: false, ruling: null,
  };
}

export function validatePackage(p) {
  const errors = [];
  if (!p || p.operator !== OPERATOR) errors.push('operator!=liudi-s5');
  if (!Array.isArray(p?.checklist) || p.checklist.length !== 8) errors.push('checklist!=8');
  else p.checklist.forEach((a, i) => { if (a.id !== `A${i + 1}` || !a.item || !a.ruler || typeof a.ready !== 'boolean') errors.push(`checklist-${i}-incomplete`); });
  // 保留域两项(A1写档范围/A2 secret面)必须ruler=james且未就绪不冒充已批
  for (const id of ['A1', 'A2']) {
    const a = p?.checklist?.find((x) => x.id === id);
    if (a?.ruler !== 'james') errors.push(`${id}-ruler!=james`);
    if (a?.ready !== false) errors.push(`${id}-falsely-ready`);
  }
  if (!Array.isArray(p?.approvalSeats) || p.approvalSeats.length !== 5) errors.push('approvalSeats!=5');
  else {
    const by = Object.fromEntries(p.approvalSeats.map((s) => [s.seat, s.holder]));
    if (by.proposer === by.approver) errors.push('proposer==approver');
    if (by['reserved-approver'] !== 'james') errors.push('reserved-approver!=james');
    if (by.executor === by['readback-verifier'] && by.executor !== 'pending-commander-designation') errors.push('executor==verifier');
  }
  if (!Array.isArray(p?.rollback) || p.rollback.length !== 5) errors.push('rollback!=5');
  else p.rollback.forEach((r, i) => { if (!r.trigger || !r.action || !r.ruler) errors.push(`rollback-${i}-incomplete`); });
  if (!Array.isArray(p?.readbackChecks) || p.readbackChecks.length !== 8) errors.push('readbackChecks!=8');
  else p.readbackChecks.forEach((c, i) => { if (c.id !== `RB${i + 1}` || !c.check) errors.push(`rb-${i}-incomplete`); });
  if (p?.dryRun?.planValid !== true) errors.push('dryRun-plan-invalid');
  if ((p?.dryRun?.planSummary?.delete ?? -1) !== 0 || (p?.dryRun?.planSummary?.overwrite ?? -1) !== 0) errors.push('plan-delete-overwrite-nonzero');
  if (p?.dryRun?.proof2Item !== 'unsatisfied') errors.push('proof2-falsely-satisfied');
  if (p?.readinessAfter !== 'package') errors.push('readinessAfter!=package');
  for (const k of ['executed', 'remoteWritten', 'deleted', 'credentialTouched', 'deployed', 'accepted'])
    if (p?.[k] !== false) errors.push(`${k}!=false`);
  if (p?.ruling !== null) errors.push('ruling!=null');
  const walk = (o) => { if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (FORBIDDEN_KEYS.includes(k) && v !== false) errors.push(`forbidden-key-present:${k}`); walk(v); } };
  walk(p);
  return { valid: errors.length === 0, errors };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--execute') || process.argv.includes('--write')) { console.error('refused: preapply package only, no netdisk write'); process.exit(2); }
  const dir = process.argv[2] ?? `${process.env.HOME}/workspace/repos/Second-Brain/backups`;
  const pkg = buildPackage(dir);
  console.log(JSON.stringify({ package: pkg, validation: validatePackage(pkg) }, null, 2));
}

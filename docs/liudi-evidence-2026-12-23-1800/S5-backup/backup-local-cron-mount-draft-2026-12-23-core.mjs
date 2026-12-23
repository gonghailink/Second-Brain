// 接口卡五栏：归件=器官backup｜功能=备份本地cron挂载草案包(cron表达式/脚本入口/去重状态/回滚步骤,只做草案)｜输入=报警挂载施工包B-local-cron推荐+缺失日报警样机evaluate+真backups目录扫描｜输出=挂载草案JSON+去重状态机演练结果｜唯一操作人=liudi-s5,验收=指挥官,不自销账不部署不真挂载不发送不改workflow不碰凭证。
import fs from 'node:fs';
import path from 'node:path';
import { scanPacks, evaluate, DEFAULT_THRESHOLDS } from './backup-missing-day-alert-2026-12-23-core.mjs';
import { RECOMMENDED, THRESHOLDS } from './backup-alert-mount-package-2026-12-23-core.mjs';

// 草案口径(待指挥官裁):备份排期北京05:30应入仓,07:30查一次留2h宽限;
// 每日一次即够(stale阈值1天),不加密频次——必要的重复才留,不必要的砍。
export const CRON_DRAFT = {
  jobName: 'backup-missing-day-alert-local',
  expr: '30 7 * * *',
  timezone: 'Asia/Shanghai',
  cadence: 'daily',
  rationale: '排期05:30入仓后2h查;每日一次,stale>1天/近7天缺失/尺寸异动任一命中才报',
  scriptEntry: {
    command: 'node',
    script: 'workspace/nexus-prime/comms-methods/backup-missing-day-alert-2026-12-23-core.mjs',
    args: ['workspace/repos/Second-Brain/backups', '<today YYYY-MM-DD Asia/Shanghai>'],
    readOnly: true, timeoutSec: 120, overlapPolicy: 'skip-if-running(单例锁)',
    exitCodes: { 0: '扫描完成(有无报警看JSON alerts)', 2: '--execute被拒(样机恒拒真执行)' },
  },
  stateFile: 'hooks/state/backup-alert-cron-state.json',
  lockFile: 'hooks/state/backup-alert-cron.lock',
  draftLetterDir: 'workspace/nexus-prime/comms-methods/',
  onAlert: '生成报警草案→查去重状态→未重复才发信指挥官+六弟同收;stale>=3天或24h未ack升级James(只报事实)',
  onOk: '只更新状态lastOkAt,不发信不刷屏',
};

export const STATE_SCHEMA = {
  version: 1,
  fields: ['lastRunAt', 'lastOkAt', 'lastAlertKeys', 'consecutiveAlertDays', 'ackedKeys'],
  lastAlertKeys: '{ "<kind>:<detail>": "<ISO首次报告时刻>" } 同key 24h内抑制重复',
  ackedKeys: '指挥官ack过的key不再升级;新detail产生新key照常报',
};

const HOUR = 3600000;
export const alertKey = (a) => `${a.kind}:${a.detail}`;

// 去重状态机(纯函数演练,不写状态文件):report/suppress-duplicate/escalate/ok
export function decide(state, result, nowIso, opts = {}) {
  const dedupeHours = opts.dedupeHours ?? THRESHOLDS.dedupeHours ?? 24;
  const escalateAfterHours = opts.escalateAfterHours ?? THRESHOLDS.escalateAfterHours ?? 24;
  const now = Date.parse(nowIso);
  const s = { version: 1, lastRunAt: null, lastOkAt: null, lastAlertKeys: {}, consecutiveAlertDays: 0, ackedKeys: [], ...state };
  s.lastRunAt = nowIso;
  if (result.ok) {
    return { action: 'ok', reportKeys: [], suppressedKeys: [], escalateKeys: [],
      newState: { ...s, lastOkAt: nowIso, consecutiveAlertDays: 0 } };
  }
  const reportKeys = [], suppressedKeys = [], escalateKeys = [];
  for (const a of result.alerts) {
    const k = alertKey(a);
    const first = s.lastAlertKeys[k];
    const acked = s.ackedKeys.includes(k);
    if (!first) { reportKeys.push(k); s.lastAlertKeys[k] = nowIso; }
    else if (!acked && now - Date.parse(first) >= escalateAfterHours * HOUR) escalateKeys.push(k);
    else if (now - Date.parse(first) < dedupeHours * HOUR) suppressedKeys.push(k);
    else if (!acked) reportKeys.push(k); // 超去重窗未ack:再报一次
    else suppressedKeys.push(k); // 已ack:抑制
  }
  if ((result.staleDays ?? 0) >= 3 && reportKeys.length + escalateKeys.length === 0)
    escalateKeys.push(...result.alerts.map(alertKey).filter((k) => !s.ackedKeys.includes(k)));
  const action = escalateKeys.length ? 'escalate' : reportKeys.length ? 'report' : 'suppress-duplicate';
  return { action, reportKeys, suppressedKeys, escalateKeys,
    newState: { ...s, consecutiveAlertDays: s.consecutiveAlertDays + 1 } };
}

export function parseCronExpr(expr) {
  const f = expr.trim().split(/\s+/);
  if (f.length !== 5) return { valid: false, errs: ['fields!=5'] };
  const ranges = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 7]];
  const errs = [];
  f.forEach((part, i) => {
    for (const seg of part.split(',')) {
      const m = seg.match(/^(\*|\d+)(?:-(\d+))?(?:\/(\d+))?$/);
      if (!m) { errs.push(`field${i}:${seg}`); continue; }
      const [lo, hi] = ranges[i];
      for (const v of [m[1], m[2]].filter((x) => x && x !== '*').map(Number))
        if (v < lo || v > hi) errs.push(`field${i}-range:${v}`);
      if (m[3] && Number(m[3]) < 1) errs.push(`field${i}-step`);
    }
  });
  return { valid: errs.length === 0, errs, minute: f[0], hour: f[1] };
}

export const MOUNT_STEPS_DRAFT = [
  '指挥官裁:挂载点B+表达式30 7 * * * Asia/Shanghai+阈值/收件席(承报警挂载施工包)',
  '批准通道预检:本地cron创建合并一张卡,开工前一次说清',
  '创建cron job backup-missing-day-alert-local(本草案未创建)',
  '回读job表达式/时区/下次运行时刻与草案逐字对版',
  '演练:合成stale景注入,草案生成+去重抑制+升级三景全过,sent恒false于演练',
  '首个真运行回读:扫描数与missing-day样机对版,ok不发信/报警才发',
  '指挥官验收后才记四证报警项;未验收前仍unsatisfied',
];
export const ROLLBACK_STEPS = [
  '停用并删除cron job backup-missing-day-alert-local(按名精确删,不动其它job)',
  '回读job列表确认该名不存在,下次运行时刻消失',
  '状态文件backup-alert-cron-state.json归档保留不删(去重/ack历史是对账证据)',
  '已生成报警草案与已发信件保留不删,只加不删',
  '回滚后报警面回到未挂载态,四证报警项记unsatisfied,不冒充',
  '重新挂载须指挥官再裁,不自动恢复',
];

export function drillDedupe() {
  const alert = { ok: false, staleDays: 2, alerts: [{ kind: 'stale', detail: '最新包2026-12-20距今2天>阈值1天' }] };
  const okR = { ok: true, staleDays: 0, alerts: [] };
  const d1 = decide({}, alert, '2026-12-23T07:30:00+08:00');
  const d2 = decide(d1.newState, alert, '2026-12-23T19:30:00+08:00'); // 12h后同key
  const d3 = decide(d1.newState, alert, '2026-12-24T07:31:00+08:00'); // 24h+未ack
  const acked = { ...d1.newState, ackedKeys: d1.reportKeys };
  const d4 = decide(acked, alert, '2026-12-24T07:31:00+08:00');
  const d5 = decide(d1.newState, okR, '2026-12-24T07:30:00+08:00');
  const stale3 = decide(acked, { ...alert, staleDays: 3 }, '2026-12-23T08:30:00+08:00');
  return [
    { id: 'first-report', action: d1.action, pass: d1.action === 'report' && d1.reportKeys.length === 1 },
    { id: 'dedupe-12h-suppress', action: d2.action, pass: d2.action === 'suppress-duplicate' && d2.suppressedKeys.length === 1 },
    { id: 'unacked-24h-escalate', action: d3.action, pass: d3.action === 'escalate' && d3.escalateKeys.length === 1 },
    { id: 'acked-suppress', action: d4.action, pass: d4.action === 'suppress-duplicate' },
    { id: 'ok-resets', action: d5.action, pass: d5.action === 'ok' && d5.newState.consecutiveAlertDays === 0 && !!d5.newState.lastOkAt },
    { id: 'acked-stale3-suppressed-commander-handling', action: stale3.action, pass: stale3.action === 'suppress-duplicate' },
  ];
}

export function buildDraft(dir, today = '2026-12-23', home = process.env.HOME) {
  const real = evaluate(scanPacks(dir), today, THRESHOLDS);
  const drills = drillDedupe();
  const scriptAbs = path.join(home, CRON_DRAFT.scriptEntry.script);
  return {
    package: 'backup-local-cron-mount-draft', date: today, operator: 'liudi-s5',
    basedOn: { mountOption: RECOMMENDED, thresholds: THRESHOLDS, defaultThresholds: DEFAULT_THRESHOLDS },
    cron: CRON_DRAFT, exprCheck: parseCronExpr(CRON_DRAFT.expr),
    scriptEntryExists: fs.existsSync(scriptAbs),
    stateSchema: STATE_SCHEMA, mountStepsDraft: MOUNT_STEPS_DRAFT, rollbackSteps: ROLLBACK_STEPS,
    acceptance: ['表达式/时区回读对版', '演练去重三景(首报/抑制/升级)全过', '首真运行扫描对版', 'ok不发信', '回滚按名删job回读不存在'],
    realScan: { packs: real.packs, latest: real.latest, staleDays: real.staleDays, missing: real.missing, alerts: real.alerts, ok: real.ok },
    drills, drillPass: drills.every((d) => d.pass),
    mounted: false, cronCreated: false, sent: false, executed: false,
    workflowModified: false, credentialTouched: false, accepted: false,
    fourEvidenceAlertItem: 'unsatisfied', // 草案齐≠已挂载,四证仍0/4
  };
}

export function validateDraft(p) {
  const errs = [];
  if (p.operator !== 'liudi-s5') errs.push('operator');
  if (p.basedOn.mountOption !== 'B-local-cron') errs.push('mount-option-drift');
  if (!p.exprCheck.valid) errs.push('expr-invalid');
  if (p.cron.expr !== '30 7 * * *' || p.cron.timezone !== 'Asia/Shanghai') errs.push('expr-drift');
  if (!p.scriptEntryExists) errs.push('script-entry-missing');
  if (!p.cron.scriptEntry.readOnly) errs.push('script-not-readonly');
  if (p.rollbackSteps.length < 5 || !p.rollbackSteps[0].includes(p.cron.jobName)) errs.push('rollback-incomplete');
  if (!p.drillPass) errs.push('drill-not-pass');
  if (p.mounted || p.cronCreated || p.sent || p.executed || p.workflowModified || p.credentialTouched || p.accepted) errs.push('boundary-flag');
  if (p.fourEvidenceAlertItem !== 'unsatisfied') errs.push('four-evidence-overclaim');
  return { valid: errs.length === 0, errs };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--execute') || process.argv.includes('--mount')) { console.error('refused: draft only, never mounts or sends'); process.exit(2); }
  const dir = process.argv[2] ?? path.join(process.env.HOME, 'workspace/repos/Second-Brain/backups');
  const p = buildDraft(dir, process.argv[3] ?? '2026-12-23');
  console.log(JSON.stringify({ ...p, validation: validateDraft(p) }, null, 1));
}

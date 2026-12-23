// 接口卡五栏：归件=器官backup｜功能=备份报警挂载施工包(挂载点选项/阈值/收件席/演练触发验收,只读本地)｜输入=缺失日报警样机evaluate+真backups目录扫描｜输出=挂载施工包JSON+演练验收结果｜唯一操作人=liudi-s5,验收=指挥官,不自销账不部署不改workflow不发送不碰凭证。
import path from 'node:path';
import { scanPacks, evaluate, draftAlertLetter, DEFAULT_THRESHOLDS } from './backup-missing-day-alert-2026-12-23-core.mjs';

export const MOUNT_OPTIONS = [
  { id: 'A-workflow-failure-step', name: 'workflow失败步', where: 'brain-backup.yml末步 if: failure()', pros: '排期真跑失败当场报,零额外定时', cons: '排期根本没跑(当前streak=0)时不触发,治不了静默漏包', needsSecret: true, needsWorkflowEdit: true, coversSilentMiss: false },
  { id: 'B-local-cron', name: '六弟本地cron', where: '本地定时跑missing-day-alert脚本,草案落开关账+信件', pros: '排期没跑也抓得到(stale>1天),不依赖Actions,不碰secret', cons: '六弟席停摆时同停,须与门铃看守互保活', needsSecret: false, needsWorkflowEdit: false, coversSilentMiss: true },
  { id: 'C-gw-cron', name: 'gw总线cron', where: 'gw定时调只读扫描端点', pros: '云端常驻不随席位停摆', cons: '扫描端点未建未登记,施工量最大', needsSecret: true, needsWorkflowEdit: false, coversSilentMiss: true },
  { id: 'D-sentinel-patrol', name: '哨兵巡检并入', where: 'mesh哨兵巡检加备份新鲜度一项', pros: '复用现有巡检与升级链', cons: '哨兵已有漏计误报史,报警可信度须先修', needsSecret: false, needsWorkflowEdit: false, coversSilentMiss: true },
];
export const RECOMMENDED = 'B-local-cron'; // 先B治静默漏包,A作第二层补失败步;C/D待端点/误报修好再议。提案口径待指挥官裁。
export const THRESHOLDS = { ...DEFAULT_THRESHOLDS, dedupeHours: 24, escalateAfterHours: 24 };
export const RECIPIENTS = [
  { seat: 'commander', role: '首收:查Actions排期/裁修复', when: '报警触发即收' },
  { seat: 'liudi', role: '同收:本地复扫对账,防误报', when: '报警触发即收' },
  { seat: 'james', role: '升级收:仅stale>=3天或指挥官24h未 ack', when: '升级条件命中', retainedDomain: '只报事实不索凭证' },
];

export function drill(today = '2026-12-23') {
  // 演练触发验收:合成三景注入,期望草案生成且sent恒false;正常景期望无报警。
  const mk = (date, bytes) => ({ date, file: `brain-${date}.json.gpg`, bytes });
  const scenes = [
    { id: 'drill-stale', packs: [mk('2026-12-20', 500000)], expectAlert: 'stale' },
    { id: 'drill-missing', packs: [mk('2026-12-21', 500000), mk('2026-12-23', 501000)], expectAlert: 'missing-recent' },
    { id: 'drill-size', packs: [mk('2026-12-22', 789266), mk('2026-12-23', 505182)], expectAlert: 'size-anomaly' },
    { id: 'drill-ok', packs: [mk('2026-12-22', 528000), mk('2026-12-23', 528796)], expectAlert: null },
  ];
  return scenes.map((s) => {
    const r = evaluate(s.packs, today, THRESHOLDS);
    const kinds = r.alerts.map((a) => a.kind);
    const pass = s.expectAlert ? kinds.includes(s.expectAlert) && !!draftAlertLetter(r) : r.ok && draftAlertLetter(r) === null;
    return { id: s.id, expectAlert: s.expectAlert, kinds, pass, sent: r.sent };
  });
}

export function buildPackage(dir, today = '2026-12-23') {
  const real = evaluate(scanPacks(dir), today, THRESHOLDS);
  const drills = drill(today);
  return {
    package: 'backup-alert-mount', date: today, operator: 'liudi-s5',
    options: MOUNT_OPTIONS, recommended: RECOMMENDED, secondLayer: 'A-workflow-failure-step',
    thresholds: THRESHOLDS, recipients: RECIPIENTS,
    constructionOrder: ['指挥官裁挂载点(B先行+A第二层)与阈值', '本地cron挂载(批准通道,合并一张卡)', '演练触发验收四景全过', '真触发首报回读(草案→信件→ack)', 'workflow失败步第二层(secret登记升James)'],
    rollback: '撤本地cron一条+删失败步一commit;报警只加不删历史草案',
    acceptance: ['演练四景pass且sent=false', '真目录扫描与missing-day样机对版', '去重24h内同kind只报一次', '升级条件stale>=3或24h未ack才报James'],
    realScan: { packs: real.packs, latest: real.latest, staleDays: real.staleDays, missing: real.missing, alerts: real.alerts, ok: real.ok },
    drills, drillPass: drills.every((d) => d.pass && d.sent === false),
    mounted: false, sent: false, executed: false, workflowModified: false, credentialTouched: false, accepted: false,
    fourEvidenceAlertItem: 'unsatisfied', // 施工包齐≠已挂载,四证仍0/4
  };
}

export function validatePackage(p) {
  const errs = [];
  if (p.operator !== 'liudi-s5') errs.push('operator');
  if (!MOUNT_OPTIONS.some((o) => o.id === p.recommended)) errs.push('recommended-unknown');
  if (p.options.length !== 4) errs.push('options-count');
  if (!p.options.find((o) => o.id === 'B-local-cron')?.coversSilentMiss) errs.push('silent-miss-uncovered');
  if (p.thresholds.staleDays !== 1 || p.thresholds.missingLookbackDays !== 7) errs.push('thresholds-drift');
  if (!p.recipients.some((r) => r.seat === 'commander') || !p.recipients.some((r) => r.seat === 'james')) errs.push('recipients');
  if (!p.drillPass) errs.push('drill-not-pass');
  if (p.mounted || p.sent || p.executed || p.workflowModified || p.credentialTouched || p.accepted) errs.push('boundary-flag');
  if (p.fourEvidenceAlertItem !== 'unsatisfied') errs.push('four-evidence-overclaim');
  return { valid: errs.length === 0, errs };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--execute')) { console.error('refused: construction package only, never mounts or sends'); process.exit(2); }
  const dir = process.argv[2] ?? path.join(process.env.HOME, 'workspace/repos/Second-Brain/backups');
  const p = buildPackage(dir, process.argv[3] ?? '2026-12-23');
  console.log(JSON.stringify({ ...p, validation: validatePackage(p) }, null, 1));
}

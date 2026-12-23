// 接口卡五栏：归件=器官backup｜功能=备份保留策略样机(留存天数/旧包清单/清理须放行闸/只加不删四景,只读本地不删)｜输入=本地backups清单(文件名日期/字节)+保留策略提案(留存天数/保底份数)+清理放行凭据｜输出=保留判定JSON(保留/旧包候选/受保护)+清理计划(未放行整拒,放行也只出计划不执行)+校验｜唯一操作人=liudi-s5,验收=指挥官,不自销账不部署不删除不碰凭证值。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const OPERATOR = 'liudi-s5';
// 提案口径(待指挥官裁,未定版):留存30天+保底最新2份永不入候选。删除属保留域,清理须指挥官+James双放行。
export const POLICY = { retainDays: 30, keepLatestFloor: 2, minRetainDays: 7, ruler: 'commander+james', finalized: false };

const DAY = 86400000;
export function packDate(file) {
  const m = /^brain-(\d{4})-(\d{2})-(\d{2})\.json\.gpg$/.exec(file || '');
  if (!m) return null;
  const d = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  return Number.isNaN(d) ? null : d;
}
export function scanLocal(dir) {
  const packs = [];
  for (const name of fs.readdirSync(dir)) {
    if (packDate(name) === null) continue;
    packs.push({ file: name, bytes: fs.statSync(path.join(dir, name)).size });
  }
  return packs.sort((a, b) => a.file.localeCompare(b.file));
}

// 景一+二:留存天数判定+旧包清单。保底最新N份受保护,哪怕超期也不入候选。
export function assessRetention(packs, today, policy = POLICY) {
  if (!packs?.length) return { ok: false, error: '本地无包' };
  if (!Number.isInteger(policy.retainDays) || policy.retainDays < policy.minRetainDays)
    return { ok: false, error: `留存天数须>=${policy.minRetainDays}(防误删近包),提案${policy.retainDays}整拒` };
  if (!Number.isInteger(policy.keepLatestFloor) || policy.keepLatestFloor < 1)
    return { ok: false, error: '保底份数须>=1' };
  const todayMs = typeof today === 'string' ? Date.parse(today + 'T00:00:00Z') : today;
  const sorted = [...packs].sort((a, b) => a.file.localeCompare(b.file));
  const floor = new Set(sorted.slice(-policy.keepLatestFloor).map((p) => p.file));
  const rows = sorted.map((p) => {
    const ageDays = Math.floor((todayMs - packDate(p.file)) / DAY);
    let verdict, reason;
    if (ageDays < 0) { verdict = 'flag-future-dated'; reason = '包日期在未来,异常只标记不入候选'; }
    else if (floor.has(p.file)) { verdict = 'keep-floor'; reason = `保底最新${policy.keepLatestFloor}份,永不入清理候选`; }
    else if (ageDays <= policy.retainDays) { verdict = 'keep-retain-window'; reason = `包龄${ageDays}天<=留存${policy.retainDays}天`; }
    else { verdict = 'candidate-old'; reason = `包龄${ageDays}天>留存${policy.retainDays}天,入旧包清单(只清单不删)`; }
    return { file: p.file, bytes: p.bytes, ageDays, verdict, reason };
  });
  const candidates = rows.filter((r) => r.verdict === 'candidate-old');
  return {
    ok: true, operator: OPERATOR, policy: { ...policy }, today: new Date(todayMs).toISOString().slice(0, 10),
    totalPacks: rows.length, rows,
    summary: {
      keepFloor: rows.filter((r) => r.verdict === 'keep-floor').length,
      keepWindow: rows.filter((r) => r.verdict === 'keep-retain-window').length,
      candidateOld: candidates.length,
      candidateBytes: candidates.reduce((s, r) => s + r.bytes, 0),
      futureDated: rows.filter((r) => r.verdict === 'flag-future-dated').length,
      delete: 0, executed: false,
    },
    candidates: candidates.map((r) => r.file),
    boundary: '旧包清单≠已清理≠可删;删除属保留域,清理须指挥官+James双放行,本样机永不执行删除',
  };
}

// 景三:清理须放行闸。双放行缺一整拒;双齐也只出计划,executed恒false(真删另走批准通道施工)。
export function planCleanup(assessment, approval = {}) {
  if (!assessment?.ok) return { ok: false, error: '无有效保留判定', executed: false, delete: 0 };
  const missing = [];
  if (!approval.commander) missing.push('指挥官放行');
  if (!approval.james) missing.push('James放行(删除保留域)');
  if (missing.length)
    return { ok: false, refused: true, error: `清理未放行,缺:${missing.join('+')},整拒不删`, candidates: assessment.candidates, executed: false, delete: 0 };
  return {
    ok: true, approvedPlan: true, executed: false, delete: 0,
    wouldRemove: assessment.candidates, wouldReclaimBytes: assessment.summary.candidateBytes,
    note: '双放行齐也只出计划:真删须另行批准通道施工+删前哈希登记+删后回读,本样机不执行',
  };
}

// 景四:只加不删校验——计划里出现delete执行/候选含受保护包/冒充已执行,整拒。
export function validateAssessment(a) {
  const errs = [];
  if (!a?.ok) return ['判定无效'];
  if (a.operator !== OPERATOR) errs.push('唯一操作人不对');
  if (a.summary.executed !== false || a.summary.delete !== 0) errs.push('冒充已执行/已删除');
  const floor = new Set(a.rows.filter((r) => r.verdict === 'keep-floor').map((r) => r.file));
  for (const c of a.candidates) if (floor.has(c)) errs.push(`保底包${c}入候选,只加不删破防`);
  const recount = a.rows.filter((r) => r.verdict === 'candidate-old').length;
  if (recount !== a.summary.candidateOld || recount !== a.candidates.length) errs.push('候选计数对不上');
  if (a.policy.finalized !== false) errs.push('提案口径冒充已定版');
  return errs;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--execute')) { console.error('拒绝:样机只读不删,--execute不执行'); process.exit(2); }
  const dir = process.argv[2] || path.join(process.env.HOME, 'workspace/repos/Second-Brain/backups');
  const a = assessRetention(scanLocal(dir), new Date().toISOString().slice(0, 10));
  console.log(JSON.stringify({ ...a, rows: undefined, cleanupNoApproval: planCleanup(a, {}) }, null, 2));
}

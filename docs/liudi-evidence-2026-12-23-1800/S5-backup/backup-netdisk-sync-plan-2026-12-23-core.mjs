// 接口卡五栏：归件=器官backup｜功能=备份网盘同步施工包(dry-run计划:只加不删+留最新2份+哈希对版,不真写网盘)｜输入=本地backups清单(文件/字节/sha256)+网盘已知清单｜输出=同步计划JSON(上传/跳过/冲突/保留)+校验｜唯一操作人=liudi-s5,验收=指挥官,不自销账不部署不真写网盘不碰凭证值。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const KEEP_LATEST = 2;
// 网盘已知清单(据2026-12-23破局包实查:停在12-17首包,518508B哈希对版;本地同名包sha256实算330b10e1…)
export const KNOWN_REMOTE = [
  { file: 'brain-2026-12-17.json.gpg', bytes: 518508, sha256: '330b10e132cf76a240b4c581dd31be75b26457a70aaba15613ae3dd2c442c515' },
];
export const REMOTE_DIR = 'NexusPrime/brain-cold';

export function scanLocal(dir) {
  const packs = [];
  for (const name of fs.readdirSync(dir)) {
    if (!/^brain-\d{4}-\d{2}-\d{2}\.json\.gpg$/.test(name)) continue;
    const buf = fs.readFileSync(path.join(dir, name));
    packs.push({ file: name, bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex') });
  }
  return packs.sort((a, b) => a.file.localeCompare(b.file));
}

// 哈希对版:同名+同字节+同sha256才算对版
export function hashMatch(local, remote) {
  return !!local && !!remote && local.file === remote.file && local.bytes === remote.bytes && local.sha256 === remote.sha256;
}

export function planSync(localPacks, remoteManifest = KNOWN_REMOTE, keepLatest = KEEP_LATEST) {
  if (!localPacks.length) return { ok: false, error: '本地无包', actions: [], executed: false };
  const targets = localPacks.slice(-keepLatest); // 留最新2份=同步目标集
  const remoteBy = new Map(remoteManifest.map((r) => [r.file, r]));
  const actions = [];
  for (const t of targets) {
    const r = remoteBy.get(t.file);
    if (!r) actions.push({ op: 'upload', file: t.file, bytes: t.bytes, sha256: t.sha256, dest: `${REMOTE_DIR}/${t.file}`, reason: '网盘缺此包,只加' });
    else if (hashMatch(t, r)) actions.push({ op: 'skip-verified', file: t.file, bytes: t.bytes, sha256: t.sha256, reason: '哈希对版,跳过' });
    else actions.push({ op: 'conflict-refuse-overwrite', file: t.file, localSha256: t.sha256, remoteSha256: r.sha256, reason: '同名哈希不一致,只加不覆写,停报指挥官' });
  }
  // 网盘已有但不在最新2份:只加不删,保留不动(清理旧份须另行放行,不在本包)
  const targetFiles = new Set(targets.map((t) => t.file));
  for (const r of remoteManifest) if (!targetFiles.has(r.file))
    actions.push({ op: 'retain-no-delete', file: r.file, bytes: r.bytes, sha256: r.sha256, reason: '旧份保留,只加不删;清理须指挥官/James另行放行' });
  const conflicts = actions.filter((a) => a.op === 'conflict-refuse-overwrite');
  return {
    ok: conflicts.length === 0, dryRun: true, executed: false, remoteWritten: false,
    keepLatest, localPacks: localPacks.length,
    targets: targets.map((t) => t.file),
    actions,
    summary: {
      upload: actions.filter((a) => a.op === 'upload').length,
      skipVerified: actions.filter((a) => a.op === 'skip-verified').length,
      conflict: conflicts.length,
      retain: actions.filter((a) => a.op === 'retain-no-delete').length,
      delete: 0, overwrite: 0,
    },
    // 真写前置(本包不执行):repo secret登记+网盘写档=保留域须James点头;workflow加步须指挥官放行
    preconditions: ['指挥官放行workflow加同步步', 'repo secret登记(保留域,James点头)', '网盘写档范围确认(保留域)'],
    acceptance: '真写后回读网盘清单:最新2份哈希与本地逐一对版+旧份未删+登记行落账',
  };
}

// 计划自检:任何delete/overwrite/已执行标记整拒
export function validatePlan(plan) {
  const errs = [];
  if (!plan || plan.dryRun !== true) errs.push('非dry-run');
  if (plan?.executed !== false || plan?.remoteWritten !== false) errs.push('冒充已执行/已写网盘');
  for (const a of plan?.actions ?? []) {
    if (['delete', 'overwrite', 'remove', 'purge'].includes(a.op)) errs.push(`禁操作:${a.op}:${a.file}`);
    if (a.op === 'upload' && !/^[0-9a-f]{64}$/.test(a.sha256 ?? '')) errs.push(`上传缺哈希:${a.file}`);
  }
  if ((plan?.summary?.delete ?? 0) !== 0 || (plan?.summary?.overwrite ?? 0) !== 0) errs.push('summary含删/覆写');
  if ((plan?.targets?.length ?? 0) > KEEP_LATEST) errs.push('目标超最新2份');
  return { valid: errs.length === 0, errs };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--execute')) { console.error('refused: dry-run only, never writes netdisk, no credential access'); process.exit(2); }
  const dir = process.argv[2] ?? path.join(process.env.HOME, 'workspace/repos/Second-Brain/backups');
  const plan = planSync(scanLocal(dir));
  console.log(JSON.stringify({ plan, validation: validatePlan(plan) }, null, 1));
}

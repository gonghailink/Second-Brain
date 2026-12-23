// 接口卡五栏：归件=器官backup｜功能=备份恢复演练干跑脚本(真包目录只读扫描/选包哈希/演练步骤与闸门清单/停在解密闸前,只读本地不解密不碰凭证不真写)｜输入=本地backups目录+干跑日期｜输出=干跑报告JSON+一页｜唯一操作人=liudi-s5,验收=指挥官,不自销账不部署不真恢复。
// 真缺口：演练台(backup-restore-drill-desk)有状态机、登记骨架有静态校验，但没有能对真包目录一键干跑的脚本——真演练派工前，选哪包、哈希多少、缺哪天、步骤走到哪道闸停，无实跑件。本件补干跑脚本层，只读扫描真目录，解密闸前硬停。
import crypto from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_DIR = join(HERE, '..', '..', 'repos', 'Second-Brain', 'backups');
const PACK = /^brain-(\d{4}-\d{2}-\d{2})\.json\.gpg$/;
export const FORBIDDEN_FLAGS = ['--execute', '--decrypt', '--restore', '--write-prod', '--send', '--deploy'];

export function scanPacks(dir) {
  const packs = [];
  for (const name of readdirSync(dir).sort()) {
    const m = PACK.exec(name);
    if (!m) continue;
    const p = join(dir, name);
    const buf = readFileSync(p); // 只读密文字节算哈希，不解密
    packs.push({ name, date: m[1], bytes: statSync(p).size,
      sha256: crypto.createHash('sha256').update(buf).digest('hex') });
  }
  return packs;
}

export function missingDays(packs) {
  if (packs.length < 2) return [];
  const have = new Set(packs.map(p => p.date));
  const out = [];
  const d = new Date(packs[0].date + 'T00:00:00Z');
  const end = new Date(packs[packs.length - 1].date + 'T00:00:00Z');
  while (d <= end) {
    const s = d.toISOString().slice(0, 10);
    if (!have.has(s)) out.push(s);
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

export function buildDryRun({ dir = DEFAULT_DIR, today = '2026-12-23' } = {}) {
  const packs = scanPacks(dir);
  const latest = packs.length ? packs[packs.length - 1] : null;
  const missing = missingDays(packs);
  const ageDays = latest
    ? Math.round((Date.parse(today) - Date.parse(latest.date)) / 86400000) : null;
  const steps = [
    { id: 'S1-select-pack', gate: 'pack-present', status: latest ? 'pass' : 'blocked',
      detail: latest ? `选最新包 ${latest.name}` : '目录无包，干跑终止' },
    { id: 'S2-hash-record', gate: 'ciphertext-hash', status: latest ? 'pass' : 'blocked',
      detail: latest ? `密文 sha256=${latest.sha256.slice(0, 16)}… ${latest.bytes}B，只读实算` : '无包可哈希' },
    { id: 'S3-continuity', gate: 'missing-days-named', status: 'pass',
      detail: `共${packs.length}包，缺失${missing.length}天${missing.length ? '：' + missing.join('、') : ''}，逐名不掩盖` },
    { id: 'S4-isolation-plan', gate: 'isolation-checklist', status: 'planned',
      detail: '隔离五项（sandbox/生产写关/外网出站关/口令面合法/环境id）真演练时逐项实算，干跑只列清单不冒充已隔离' },
    { id: 'S5-decrypt-gate', gate: 'passphrase-surface', status: 'STOP',
      detail: '硬停：解密须持口令面（Actions secret/James指定面），干跑不解密不碰凭证，保留域升James' },
    { id: 'S6-entries-check', gate: 'entries>=30', status: 'pending-after-gate',
      detail: '解密后数entries并登记明文哈希（只登记数字与哈希，不落明文），干跑未执行' },
    { id: 'S7-rollback-plan', gate: 'rollback-registered', status: 'planned',
      detail: '演练后残留写0/环境销毁/独立复核才终态，失败不洗白，干跑只列计划' },
  ];
  return {
    version: 1, kind: 'backup-restore-drill-dryrun', date: today, operator: 'liudi-s5',
    organ: 'backup', dryRun: true,
    executed: false, decrypted: false, credentialsTouched: false, remoteWritten: false,
    deployed: false, accepted: false, sent: false, ruling: null,
    fourEvidence: '0/4', realDrillPass: 0, recoverableProven: false,
    packCount: packs.length,
    latest: latest && { name: latest.name, date: latest.date, bytes: latest.bytes,
      sha256Prefix: latest.sha256.slice(0, 16), ageDays },
    missingDays: missing,
    steps,
    verdict: latest ? 'dry-run-ready-blocked-at-decrypt-gate' : 'blocked-no-pack',
    nextGate: 'S5-decrypt-gate（口令面，保留域升James；真演练派工待指挥官裁）',
  };
}

export function validateDryRun(r) {
  const errs = [];
  if (!r || typeof r !== 'object') return ['not-object'];
  if (r.kind !== 'backup-restore-drill-dryrun') errs.push('bad-kind');
  if (r.operator !== 'liudi-s5') errs.push('bad-operator');
  if (r.dryRun !== true) errs.push('must-be-dry-run');
  for (const f of ['executed', 'decrypted', 'credentialsTouched', 'remoteWritten',
                   'deployed', 'accepted', 'sent', 'recoverableProven'])
    if (r[f] !== false) errs.push(`${f}-must-be-false`);
  if (r.fourEvidence !== '0/4') errs.push('four-evidence-must-be-0/4');
  if (r.realDrillPass !== 0) errs.push('real-drill-pass-must-be-0');
  if (r.ruling !== null) errs.push('ruling-must-be-null');
  const ids = (r.steps ?? []).map(s => s.id);
  const want = ['S1-select-pack', 'S2-hash-record', 'S3-continuity', 'S4-isolation-plan',
                'S5-decrypt-gate', 'S6-entries-check', 'S7-rollback-plan'];
  if (JSON.stringify(ids) !== JSON.stringify(want)) errs.push('steps-mismatch');
  const gate = (r.steps ?? []).find(s => s.id === 'S5-decrypt-gate');
  if (!gate || gate.status !== 'STOP') errs.push('decrypt-gate-must-stop');
  const after = (r.steps ?? []).slice(5);
  for (const s of after) if (s.status === 'pass') errs.push(`after-gate-claims-pass:${s.id}`);
  if (r.latest && (!r.latest.sha256Prefix || r.latest.bytes <= 0)) errs.push('latest-incomplete');
  if (r.packCount > 0 && !r.latest) errs.push('packs-without-latest');
  return errs;
}

export function renderPage(r) {
  const L = [`# 备份恢复演练干跑一页（${r.date}，S5，只读干跑，未发送）`, '',
    `判定：${r.verdict}｜四证 ${r.fourEvidence}｜真演练通过 ${r.realDrillPass}｜可恢复已证 ${r.recoverableProven}`,
    r.latest ? `最新包 ${r.latest.name} ${r.latest.bytes}B sha256=${r.latest.sha256Prefix}… 距干跑日${r.latest.ageDays}天` : '无包',
    `共${r.packCount}包，缺失${r.missingDays.length}天${r.missingDays.length ? '：' + r.missingDays.join('、') : ''}`, '',
    '## 步骤与闸门'];
  for (const s of r.steps) L.push(`- ${s.id} [${s.status}] ${s.detail}`);
  L.push('', `下一闸：${r.nextGate}`,
    '诚实边界：干跑齐≠已真演练≠已恢复≠四证齐；不解密不碰凭证不真写。');
  return L.join('\n') + '\n';
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const bad = args.find(a => FORBIDDEN_FLAGS.includes(a));
  if (bad) { console.error(`拒绝：${bad} 不在干跑授权内（不解密不真恢复不部署）`); process.exit(2); }
  const dirIdx = args.indexOf('--dir');
  const r = buildDryRun(dirIdx >= 0 ? { dir: args[dirIdx + 1] } : {});
  const errs = validateDryRun(r);
  if (errs.length) { console.error('校验红：' + errs.join(',')); process.exit(1); }
  if (args.includes('--write')) {
    writeFileSync(join(HERE, 'backup-restore-drill-dryrun-status-2026-12-23.json'),
      JSON.stringify(r, null, 2) + '\n');
    writeFileSync(join(HERE, 'backup-restore-drill-dryrun-page-2026-12-23.md'), renderPage(r));
  }
  console.log(JSON.stringify(r, null, 2));
}

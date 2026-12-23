// 验证：备份恢复演练干跑脚本（真目录实跑+篡改整拒），唯一操作人 liudi-s5，只读不解密。
import { execFileSync } from 'node:child_process';
import { buildDryRun, validateDryRun, renderPage, scanPacks, missingDays }
  from './backup-restore-drill-dryrun-2026-12-23-core.mjs';

let pass = 0, fail = 0;
const t = (name, cond) => { cond ? pass++ : (fail++, console.log('FAIL', name)); };

const r = buildDryRun();
t('validate-clean', validateDryRun(r).length === 0);
t('packs-29', r.packCount === 29);
t('latest-name', r.latest?.name === 'brain-2026-12-23.json.gpg');
t('latest-bytes', r.latest?.bytes === 528796);
t('latest-age0', r.latest?.ageDays === 0);
t('missing-3', JSON.stringify(r.missingDays) ===
  JSON.stringify(['2026-11-27', '2026-12-11', '2026-12-20']));
t('four-evidence-0/4', r.fourEvidence === '0/4' && r.realDrillPass === 0);
t('verdict-gate', r.verdict === 'dry-run-ready-blocked-at-decrypt-gate');
t('gate-stop', r.steps.find(s => s.id === 'S5-decrypt-gate').status === 'STOP');
t('after-gate-not-pass', r.steps.slice(5).every(s => s.status !== 'pass'));
t('hash-prefix16', /^[0-9a-f]{16}$/.test(r.latest.sha256Prefix));
t('deterministic', JSON.stringify(buildDryRun()) === JSON.stringify(r));
t('page-honest', renderPage(r).includes('干跑齐≠已真演练') && renderPage(r).includes('0/4'));

// 合成目录逻辑：缺失日算法
t('missing-algo', JSON.stringify(missingDays(
  [{ date: '2026-01-01' }, { date: '2026-01-04' }])) ===
  JSON.stringify(['2026-01-02', '2026-01-03']));
t('scan-nonempty', scanPacks(new URL('../../repos/Second-Brain/backups', import.meta.url).pathname).length === 29);

// 篡改整拒
const clone = () => JSON.parse(JSON.stringify(r));
for (const [name, mut] of [
  ['executed', x => x.executed = true],
  ['decrypted', x => x.decrypted = true],
  ['credentials', x => x.credentialsTouched = true],
  ['four-evidence', x => x.fourEvidence = '1/4'],
  ['drill-pass', x => x.realDrillPass = 1],
  ['recoverable', x => x.recoverableProven = true],
  ['gate-open', x => x.steps[4].status = 'pass'],
  ['after-gate-pass', x => x.steps[5].status = 'pass'],
  ['step-drop', x => x.steps.pop()],
  ['accepted', x => x.accepted = true],
  ['ruling', x => x.ruling = 'go'],
  ['operator', x => x.operator = 'other'],
]) { const x = clone(); mut(x); t('tamper-' + name, validateDryRun(x).length > 0); }

// CLI 拒绝真执行/解密
for (const flag of ['--execute', '--decrypt', '--restore']) {
  let code = 0;
  try {
    execFileSync('node', [new URL('./backup-restore-drill-dryrun-2026-12-23-core.mjs', import.meta.url).pathname, flag],
      { stdio: 'pipe' });
  } catch (e) { code = e.status; }
  t('cli-refuse-' + flag, code === 2);
}

console.log(`${pass} pass / ${fail} fail`);
process.exit(fail ? 1 : 0);

'use strict';
/** run_evidence.js — 真跑一遍出证据:注册→付费激活medium→幂等重放
 * →无支付确认升advanced被拒(账本不动)→真实到期(2秒)→回收→
 * 独立进程读回验证。证据落 evidence-20261225.json/.md。
 * 时间为真实时钟;只本地账本,不联网不扣款,sellable仍0。 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const ex = require('./membership_executor.js');

const dir = __dirname;
const ledgerFile = path.join(dir, 'ledger-demo.json');
if (fs.existsSync(ledgerFile)) fs.unlinkSync(ledgerFile);
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const userData = { brainNotes: ['note-1', 'note-2'], storageUsedMB: 3.5 };

(async () => {
  const steps = [];
  const t0 = new Date();
  steps.push({ step: '1_register_free',
    result: ex.registerFree(ledgerFile, 'demo-user', userData, t0.toISOString()) });

  const starts = new Date(); const expires = new Date(starts.getTime() + 2000);
  const ev = { activationId: 'act-demo-1', userId: 'demo-user', tier: 'medium',
    event: 'payment_confirmed', orderId: 'order-demo-1',
    startsAt: starts.toISOString(), expiresAt: expires.toISOString() };
  steps.push({ step: '2_activate_medium_payment_confirmed', event: ev,
    result: ex.activate(ledgerFile, ev) });

  const shaBeforeReplay = sha(ledgerFile);
  steps.push({ step: '3_replay_same_activation_idempotent',
    result: ex.activate(ledgerFile, ev),
    ledgerUnchanged: sha(ledgerFile) === shaBeforeReplay });

  const shaBeforeReject = sha(ledgerFile);
  steps.push({ step: '4_upgrade_advanced_without_payment_rejected',
    result: ex.activate(ledgerFile, { activationId: 'act-demo-2',
      userId: 'demo-user', tier: 'advanced', event: 'clicked_upgrade',
      startsAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 86400000).toISOString() }),
    ledgerUnchanged: sha(ledgerFile) === shaBeforeReject });

  steps.push({ step: '5_expire_sweep_before_expiry',
    result: ex.expireSweep(ledgerFile, new Date().toISOString()) });

  await sleep(2300); // 真等到期
  steps.push({ step: '6_expire_sweep_after_real_expiry',
    result: ex.expireSweep(ledgerFile, new Date().toISOString()) });

  const verifyOut = execFileSync('node',
    [path.join(dir, 'verify_ledger.js'), ledgerFile, JSON.stringify(userData)],
    { encoding: 'utf8' });
  steps.push({ step: '7_independent_readback_verify', output: verifyOut.trim() });

  const evidence = { ranAt: new Date().toISOString(), ledgerFile,
    ledgerSha256: sha(ledgerFile), steps,
    finalLedger: JSON.parse(fs.readFileSync(ledgerFile, 'utf8')),
    boundary: 'local ledger only; no network, no deploy, no real payment; sellable=0' };
  fs.writeFileSync(path.join(dir, 'evidence-20261225.json'),
    JSON.stringify(evidence, null, 2) + '\n');
  const s2 = steps[1].result, s6 = steps[5].result[0];
  const md = ['# 会员真接线一格 · 实跑证据 2026-12-25', '',
    '- 账本: `ledger-demo.json` sha256 `' + evidence.ledgerSha256 + '`',
    '- 注册free后开关开: ' + steps[0].result.after.switchesOn.join(', '),
    '- 激活medium真开: ' + s2.opened.join(', ') +
      ' | 保留关: ' + s2.reservedStillOff.join(', ') +
      ' | 配额 ' + JSON.stringify(s2.after.quotas),
    '- 幂等重放: ' + steps[2].result.decision +
      ' 账本未变=' + steps[2].ledgerUnchanged,
    '- 无支付确认升advanced: ' + steps[3].result.decision + '/' +
      steps[3].result.reason + ' 账本未变=' + steps[3].ledgerUnchanged,
    '- 到期前sweep: ' + steps[4].result[0].decision,
    '- 真到期后回收关: ' + s6.closed.join(', ') +
      ' | 基础仍开: ' + s6.basicStillOn.join(', ') +
      ' | 数据保留=' + s6.dataRetained + ' ' + JSON.stringify(s6.after.data),
    '- 独立读回验证:', '```', verifyOut.trim(), '```',
    '- 边界: 只本地账本;未联网/未部署/未真扣款;sellable=0,真数未翻。', ''].join('\n');
  fs.writeFileSync(path.join(dir, 'evidence-20261225.md'), md);
  console.log(md);
})().catch((e) => { console.error(e); process.exit(1); });

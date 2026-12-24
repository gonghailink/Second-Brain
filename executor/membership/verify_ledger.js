'use strict';
/** verify_ledger.js — 独立进程读回验证:重读账本文件,按档位重算
 * 期望开关/配额与账本逐项对账;数据保留、保留开关关、history齐。
 * 用法: node verify_ledger.js <ledger.json> [expectDataJson]
 * 退出码 0=全过 1=有不过。 */
const fs = require('fs');
const { deriveMembershipSwitches } = require('../code/membership_switch_check.js');
const { DEFAULT_QUOTAS } = require('../code/activation_check.js');

const file = process.argv[2];
const expectData = process.argv[3] ? JSON.parse(process.argv[3]) : null;
const ledger = JSON.parse(fs.readFileSync(file, 'utf8')); // 读回实物,不用内存态
let fail = 0;
const check = (name, cond, detail) => {
  console.log((cond ? 'PASS' : 'FAIL') + ' ' + name + (detail ? ' — ' + detail : ''));
  if (!cond) fail++;
};
for (const u of Object.values(ledger.users)) {
  const exp = deriveMembershipSwitches({ tier: u.tier, singleGrants: u.singleGrants });
  check(u.userId + ' derive_ok', exp.ok);
  const expMap = {}; for (const s of exp.switches) expMap[s.feature] = s.on;
  check(u.userId + ' switches_match_tier_' + u.tier,
    JSON.stringify(u.switches) === JSON.stringify(expMap),
    'on=' + Object.keys(u.switches).filter((k) => u.switches[k]).join(','));
  check(u.userId + ' quotas_match_tier',
    JSON.stringify(u.quotas) === JSON.stringify({ ...DEFAULT_QUOTAS[u.tier] }),
    JSON.stringify(u.quotas));
  check(u.userId + ' matrix_social_reserved_off', u.switches.matrix_social === false);
  check(u.userId + ' history_present', Array.isArray(u.history) && u.history.length >= 1,
    u.history.map((h) => h.event).join('>'));
  if (expectData) check(u.userId + ' data_retained_exact',
    JSON.stringify(u.data) === JSON.stringify(expectData), JSON.stringify(u.data));
}
console.log(fail === 0 ? 'VERIFY ALL PASS' : 'VERIFY FAIL x' + fail);
process.exit(fail === 0 ? 0 : 1);

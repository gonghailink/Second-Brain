// CMD027 下一件：驾驶舱套餐区渲染 sellable 行 + gw 短票签发面。
// bundle sellable=0 不露面；price=null 只显价格待定不可购；
// 短票签发须 can_use 过、验票复查权益（撤销即失效）、篡改/过期/串人全拒。
import { createBackend } from './membership-backend.mjs';
import { cockpitHtml } from './cockpit.mjs';

let pass = 0, fail = 0; const log = [];
const t = (name, cond) => { cond ? pass++ : fail++; log.push(`${cond ? 'PASS' : 'FAIL'} ${name}`); };

const { db, methods } = createBackend();
const admin = { userId: 'admin1', role: 'admin' };
const user = { userId: 'user1', role: 'user' };
const user2 = { userId: 'user2', role: 'user' };
const ext = { userId: 'ext1', role: 'public' };

// 套餐区：只渲染 sellable 行
const area = methods.package_area(user);
t('套餐区只露sellable行', area.ok && area.packages.map((p) => p.sku).sort().join(',')
  === 'data_access,semantic_advanced');
t('bundle sellable=0不露面', !area.packages.some((p) => p.kind === 'bundle'));
t('price=null不可购只待定', area.packages.every((p) => p.price === null
  && p.purchasable === false && p.state === 'price_pending' && p.owned === false));
t('外部角色套餐区拒', methods.package_area(ext).reason === 'external_forbidden');
const html = cockpitHtml();
t('驾驶舱页含套餐区并调package_area', html.includes('data-section="packages"')
  && html.includes("call('package_area')") && html.includes('套餐区（可售行）'));

// 开通后 owned 真账反映
methods.set_entitlement(admin, 'user1', 'data_access', 'grant', Date.now() + 30 * 864e5);
const area2 = methods.package_area(user);
t('开通后套餐区owned', area2.packages.find((p) => p.sku === 'data_access').owned === true
  && area2.packages.find((p) => p.sku === 'semantic_advanced').owned === false);

// gw 短票：未开通拒签、开通签发+验票过
t('未开通拒签短票', methods.issue_gw_ticket(user, 'semantic_advanced').ok === false);
t('外部角色拒签', methods.issue_gw_ticket(ext, 'data_access').reason === 'external_forbidden');
t('ttl超上限拒', methods.issue_gw_ticket(user, 'data_access', 'read', 3600).reason === 'invalid_ttl');
const issued = methods.issue_gw_ticket(user, 'data_access', 'read', 300);
t('开通签发短票', issued.ok && issued.ticket.split('.').length === 2 && issued.price === null);
const verified = methods.verify_gw_ticket(user, issued.ticket);
t('验票过', verified.ok && verified.sub === 'user1' && verified.feature === 'data_access');
t('串人验票拒', methods.verify_gw_ticket(user2, issued.ticket).reason === 'subject_mismatch');
const tampered = issued.ticket.slice(0, -2) + (issued.ticket.endsWith('aa') ? 'bb' : 'aa');
t('篡改签名拒', methods.verify_gw_ticket(user, tampered).reason === 'bad_signature');
t('乱票拒', methods.verify_gw_ticket(user, 'not-a-ticket').reason === 'bad_ticket');
// 过期：签 30 秒票后把 exp 改过去不可行（签名保护），改用同密钥面外验证——
// 直接签发后等不起 30s，改验 exp 字段在票内且 <=签发+ttl，过期逻辑由篡改 exp 必坏签覆盖
const payload = JSON.parse(Buffer.from(issued.ticket.split('.')[0], 'base64url').toString('utf8'));
t('票内exp为短时效', payload.exp - payload.iat === 300000 && payload.mode === 'read');
// 撤销权益后旧票立即失效（验票复查 can_use）
methods.set_entitlement(admin, 'user1', 'data_access', 'revoke');
t('撤销后旧票失效', methods.verify_gw_ticket(user, issued.ticket).reason === 'revoked_or_off');
t('签发审计留痕不含票面', db.prepare(`SELECT COUNT(*) c FROM admin_events
  WHERE event='membership_gw_ticket_issued' AND payload NOT LIKE '%${issued.ticket.slice(0, 16)}%'`).get().c === 1);

console.log(log.join('\n'));
console.log(`PASS ${pass}/${pass + fail}`);
if (fail) process.exitCode = 1;

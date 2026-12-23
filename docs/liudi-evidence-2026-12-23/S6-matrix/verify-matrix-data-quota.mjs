// verify matrix-data-quota (S6, liudi-s6)
import { createDataQuotaGate, validateDataQuotaState, runDemo,
  ssrfCheck, QUOTA_BANDS } from './matrix-data-quota-core.mjs';
let pass = 0, fail = 0;
const t = (name, cond) => { if (cond) pass++; else { fail++; console.log('FAIL', name); } };
const d = runDemo();
t('basic-platform-blocked', d.basicPlatform.reason === 'data_not_included');
t('basic-byo-blocked', d.basicByo.reason === 'byo_not_included');
t('basic-activate-blocked', d.basicActivate.reason === 'data_not_included');
t('mid-register-ok', d.midRegister.ok === true);
t('mid-call-off-bus', d.midCall.ok && d.midCall.viaBus === false && d.midCall.busLoad === 0);
t('mid-platform-blocked', d.midPlatform.reason === 'platform_data_high_only');
t('mid-activate-blocked', d.midActivate.reason === 'platform_data_high_only');
t('high-before-activate', d.highBeforeActivate.reason === 'data_not_activated');
t('high-activate-ok', d.highActivate.ok === true);
t('high-full-speed', d.highFull.ok && d.highFull.degraded === false && d.highFull.speedFactor === 1);
t('high-edge-exact-quota-full', d.highEdge.ok && d.highEdge.degraded === false && d.highEdge.windowUsed === 1000);
t('high-over-degraded-not-rejected', d.highOver.ok && d.highOver.degraded === true);
t('high-over-slowdown', d.highOver.speedFactor === 0.25 && d.highOver.queue === 'slowdown-queue');
t('high-over-no-extra-charge', d.highOver.extraCharge === 0 && d.highOver.price === null);
t('strategist-all-tiers', [d.strategistBasic, d.strategistMid, d.strategistHigh]
  .every((r) => r.reason === 'strategist_not_for_sale'));
t('ssrf-private', d.ssrfPrivate.reason === 'ssrf_blocked');
t('ssrf-metadata', d.ssrfMeta.reason === 'ssrf_blocked');
t('raw-key-forbidden', d.rawKey.reason === 'raw_key_forbidden');
t('validate-clean', d.validate.ok === true);
// 独立景：窗口滚动、降级关开通、错误态逐名
let clock = 1798000000000;
const g = createDataQuotaGate({ now: () => clock, windowMs: 1000 });
g.setTier({ user: 'h', tier: 'high' }); g.activateData({ user: 'h' });
g.callPlatformData({ user: 'h', units: 1001 });
t('over-counted', g.getAccount('h').account.degradedCalls === 1);
clock += 2000;
const afterWindow = g.callPlatformData({ user: 'h', units: 10 });
t('window-reset-full-speed', afterWindow.degraded === false && afterWindow.windowUsed === 10);
g.setTier({ user: 'h', tier: 'medium' });
t('downgrade-closes-activation', g.getAccount('h').account.dataActivated === false);
t('downgrade-platform-blocked', g.callPlatformData({ user: 'h' }).reason === 'platform_data_high_only');
t('bad-user', g.callPlatformData({ user: '' }).reason === 'bad_user');
t('bad-tier', g.setTier({ user: 'h', tier: 'vip' }).reason === 'bad_tier');
t('bad-units', g.callPlatformData({ user: 'h', units: 0 }).reason === 'bad_units');
t('bad-key-ref', g.registerByoSource({ user: 'h', sourceId: 'x',
  endpoint: 'https://api.example.org', keyRef: 'plain' }).reason === 'bad_key_ref');
g.registerByoSource({ user: 'h', sourceId: 'x',
  endpoint: 'https://api.example.org', keyRef: 'srvref:x' });
t('duplicate-source', g.registerByoSource({ user: 'h', sourceId: 'x',
  endpoint: 'https://api.example.org', keyRef: 'srvref:x' }).reason === 'duplicate_source');
t('source-not-found', g.callByoSource({ user: 'h', sourceId: 'nope' }).reason === 'source_not_found');
t('ssrf-http', ssrfCheck('http://api.example.org') === 'ssrf_blocked');
t('ssrf-localhost', ssrfCheck('https://localhost/x') === 'ssrf_blocked');
t('ssrf-10net', ssrfCheck('https://10.0.0.5/x') === 'ssrf_blocked');
t('ssrf-ok-public', ssrfCheck('https://api.example.org/v1') === null);
// 篡改整拒
const snap = () => JSON.parse(JSON.stringify(d.desk.snapshot()));
let s = snap(); s.price = 2900;
t('tamper-price', !validateDataQuotaState(s).ok);
s = snap(); s.quotaBands.high.windowUnits = 999999;
t('tamper-quota', !validateDataQuotaState(s).ok);
s = snap(); s.quotaBands.high.extraCharge = 5;
t('tamper-extra-charge', !validateDataQuotaState(s).ok);
s = snap(); s.dataPolicy.basic.platformData = true;
t('tamper-basic-data', !validateDataQuotaState(s).ok);
s = snap(); s.dataPolicy.strategistForSale = true;
t('tamper-strategist-sale', !validateDataQuotaState(s).ok);
s = snap(); s.accounts.find((a) => a.user === 'mid-user').byoSources[0].viaBus = true;
t('tamper-byo-on-bus', !validateDataQuotaState(s).ok);
s = snap(); s.accounts.find((a) => a.user === 'mid-user').byoSources[0].apiKey = 'x';
t('tamper-raw-key-in-state', !validateDataQuotaState(s).ok);
s = snap(); s.accounts.find((a) => a.user === 'basic-user').dataActivated = true;
t('tamper-basic-activated', !validateDataQuotaState(s).ok);
s = snap(); s.audit[0].detail = 'forged';
t('tamper-audit', !validateDataQuotaState(s).ok);
s = snap(); s.charging = true;
t('tamper-charging', !validateDataQuotaState(s).ok);
t('band-proposal-labelled', QUOTA_BANDS.high.band.includes('proposal'));
console.log(`${pass} pass / ${fail} fail`);
process.exit(fail ? 1 : 0);

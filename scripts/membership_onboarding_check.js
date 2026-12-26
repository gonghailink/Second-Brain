'use strict';
/** membership_onboarding_check.js — 会员开通后引导校验
 * （纯逻辑，图纸行:会员系统）
 * 与 activation（开通开关）/notice（通用通知）/personal_center
 * （入口在哪）分工：本件专管「注册/开通后引导步骤排布」，
 * 防强制走完引导才许用基本功能、藏跳过入口、拿引导塞
 * 营销或多收非必要数据、给免费档推付费专属步骤冒充已开通。
 * 铁律：
 *  - 引导永不挡基本使用：策略层强制完成/挡基本功能/藏
 *    跳过/营销步骤必填/多收数据全拒；每步可跳过；
 *  - 步骤按档位派生：免费档只有基础步，付费专属步（接
 *    数据源/开店介绍/深数据）不进免费档清单；管理员超集
 *    同路走高级步但不带付费推销步；
 *  - 矩阵社交 OFF_RESERVED 永不进引导步骤；
 *  - 进度全派生：完成数/跳过数/剩余步/进度百分比由清单
 *    复算，声明进度对不上即停并回派生值；
 *  - 提醒有界：草案默认最多 3 次、间隔 7 天，宿主可配置
 *    0–5 次 / 1–30 天（未定版）；退订后不再提醒；
 *  - 入口驾驶舱/个人中心，永不去市场；本件只判定不真
 *    发送不真开通：reminderSent=false、charge=0、
 *    price=null、sellable=0；凭证字段递归拒绝只报字段名。 */
const { TIERS } = require('../src/lib/tier_charts.js');
const TIER_IDS = TIERS.map((t) => t.id);
const BASE_STEPS = Object.freeze([
  'profile_setup', 'security_setup', 'choose_charts']);
const TIER_STEPS = Object.freeze({
  free: Object.freeze([]),
  entry: Object.freeze(['connect_source', 'shop_intro']),
  medium: Object.freeze(['connect_source', 'shop_intro',
    'own_source_intro']),
  advanced: Object.freeze(['connect_source', 'shop_intro',
    'own_source_intro', 'deep_data_intro']),
});
const ALL_STEPS = Object.freeze([...new Set([
  ...BASE_STEPS, ...Object.values(TIER_STEPS).flat()])]);
const VENUES = Object.freeze(['cockpit', 'personal_center']);
const FORBIDDEN_FIELDS = ['apiKey', 'api_key', 'keyValue',
  'password', 'secret', 'token', 'cardNumber', 'cvv', 'iban',
  'authorization', 'bearer'];

function findForbidden(v, seen = new Set()) {
  if (!v || typeof v !== 'object' || seen.has(v)) return null;
  seen.add(v);
  for (const [k, val] of Object.entries(v)) {
    if (FORBIDDEN_FIELDS.includes(k)) return k;
    const hit = findForbidden(val, seen);
    if (hit) return hit;
  }
  return null;
}
function stop(reason, extra) {
  return { ok: false, decision: 'stop', reason, charge: 0,
    price: null, sellable: 0, reminderSent: false,
    basicUseBlocked: false, matrixSocial: 'OFF_RESERVED',
    ...extra };
}
function isId(v) {
  return typeof v === 'string' && v.trim().length > 0 &&
    v.trim().length <= 128;
}
function applicableSteps(tier, isAdmin) {
  const effective = isAdmin ? 'advanced' : tier;
  return [...BASE_STEPS, ...TIER_STEPS[effective]];
}
function validateOnboardingPolicy(p = {}) {
  const errors = [];
  if (p.forceCompletion || p.blockBasicUseUntilDone)
    errors.push('onboarding_never_blocks_basic_use');
  if (p.hideSkipEntry)
    errors.push('skip_entry_always_visible');
  if (p.marketingStepRequired)
    errors.push('no_required_marketing_step');
  if (p.collectBeyondNeed)
    errors.push('collect_only_what_steps_need');
  if (p.includeMatrixSocial)
    errors.push('matrix_social_off_reserved_never_a_step');
  let maxReminders = 3;
  let intervalDays = 7;
  if (p.maxReminders !== undefined) {
    if (!Number.isInteger(p.maxReminders) ||
        p.maxReminders < 0 || p.maxReminders > 5)
      errors.push('max_reminders_out_of_bounds');
    else maxReminders = p.maxReminders;
  }
  if (p.reminderIntervalDays !== undefined) {
    if (!Number.isInteger(p.reminderIntervalDays) ||
        p.reminderIntervalDays < 1 ||
        p.reminderIntervalDays > 30)
      errors.push('reminder_interval_out_of_bounds');
    else intervalDays = p.reminderIntervalDays;
  }
  return { ok: errors.length === 0, errors, maxReminders,
    intervalDays, charge: 0, price: null, sellable: 0 };
}
function checkMembershipOnboarding(input = {}) {
  const bad = findForbidden(input);
  if (bad) return stop('forbidden_field_rejected',
    { field: bad });
  const pol = validateOnboardingPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy',
    { errors: pol.errors });
  if (input.venue !== undefined &&
      !VENUES.includes(input.venue))
    return stop('onboarding_only_in_cockpit_or_personal_center');
  if (!isId(input.userId))
    return stop('user_id_required');
  if (!TIER_IDS.includes(input.tier))
    return stop('unknown_tier');
  const steps = applicableSteps(input.tier,
    input.isAdmin === true);
  const completed = input.completedSteps === undefined
    ? [] : input.completedSteps;
  const skipped = input.skippedSteps === undefined
    ? [] : input.skippedSteps;
  for (const [name, list] of [['completed', completed],
      ['skipped', skipped]]) {
    if (!Array.isArray(list) ||
        list.some((s) => !ALL_STEPS.includes(s)) ||
        new Set(list).size !== list.length)
      return stop(`${name}_steps_must_be_known_and_unique`);
    if (list.some((s) => !steps.includes(s)))
      return stop('step_not_applicable_to_tier',
        { applicableSteps: steps });
  }
  if (completed.some((s) => skipped.includes(s)))
    return stop('step_cannot_be_both_completed_and_skipped');
  const remaining = steps.filter((s) =>
    !completed.includes(s) && !skipped.includes(s));
  const progressPct = Math.floor(
    (completed.length + skipped.length) * 100 / steps.length);
  if (input.declaredProgressPct !== undefined &&
      input.declaredProgressPct !== progressPct)
    return stop('declared_progress_must_match_derived',
      { derivedProgressPct: progressPct });
  if (input.declaredRemaining !== undefined &&
      (JSON.stringify(input.declaredRemaining) !==
        JSON.stringify(remaining)))
    return stop('declared_remaining_must_match_derived',
      { derivedRemaining: remaining });
  const sent = input.remindersSent === undefined
    ? 0 : input.remindersSent;
  if (!Number.isInteger(sent) || sent < 0)
    return stop('reminders_sent_must_be_non_negative_integer');
  const done = remaining.length === 0;
  const mayRemind = !done && !input.remindersOptedOut &&
    sent < pol.maxReminders;
  return { ok: true,
    decision: done ? 'onboarding_done' : 'in_progress',
    userId: input.userId, tier: input.tier,
    isAdmin: input.isAdmin === true,
    applicableSteps: steps,
    completedSteps: [...completed],
    skippedSteps: [...skipped],
    remainingSteps: remaining,
    nextStep: done ? null : remaining[0],
    progressPct, basicUseBlocked: false,
    mayRemind, remindersSent: sent,
    maxReminders: pol.maxReminders,
    reminderIntervalDays: pol.intervalDays,
    venue: input.venue || 'cockpit',
    charge: 0, price: null, sellable: 0,
    reminderSent: false, matrixSocial: 'OFF_RESERVED' };
}
module.exports = { checkMembershipOnboarding,
  validateOnboardingPolicy, applicableSteps, ALL_STEPS };

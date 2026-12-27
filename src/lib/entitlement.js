'use strict';
/** entitlement.js — 卸载后总线面：本地会员判定已卸，只拉线验票。
 * judge_source='membership' 单开关；总线 wiring_only，不判档位/grant/开关。
 * 无会员结论 fail-closed；OFF_RESERVED/NEVER_SOLD 由会员结论硬关。
 * 回滚：恢复卸载前文件字节（影子期旧面冻结、永不双写）。
 */
const JUDGE_SOURCE = 'membership';
const BUS_ROLE = 'wiring_only';
function canUse(featureId, ctx = {}) {
  const v = ctx.membershipVerdict && ctx.membershipVerdict[featureId];
  if (!v || typeof v.canUse !== 'boolean') {
    return Object.freeze({ feature: featureId, canUse: false, reason: 'membership_verdict_missing', judge_source: JUDGE_SOURCE });
  }
  return Object.freeze({ ...v, feature: featureId, judge_source: JUDGE_SOURCE });
}
function canUseMany(ids, ctx = {}) { return ids.map((id) => canUse(id, ctx)); }
module.exports = { JUDGE_SOURCE, BUS_ROLE, canUse, canUseMany };

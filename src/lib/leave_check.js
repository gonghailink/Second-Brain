'use strict';
/** leave_check.js — 会员退出校验（纯逻辑）
 * 用户退出群聊/团队：本人确认即可退，免费、无挽留套路。
 * 商店=买会员，市场=虚拟世界购物/开店/广告。price=null。
 * 与邻件分工：join 管加入、invite 管邀请、cancel 管取消
 * 会员、rejoin 管取消后回归，本件专管退出群/团队本身
 * （确认/成员资格/群主移交/幂等/数据保留）。
 * 铁律：退出永不被会员档位/矩阵开关锁困（过期/免费
 * 也能退）、退群不删自己大脑数据、不取消会员、不罚
 * 不禁再加入、退后该群 @大脑授权即撤销、私有知识
 * 不因退出公开、管理员踢人走审核申诉不冒充自愿退出。
 * 纯逻辑不联网不落库不真退出。 */
const { TIERS } = require('./tier_charts.js');
const KINDS=['group','team'];
function tierIndex(id){const i=TIERS.findIndex(t=>t.id===id);if(i<0)throw new RangeError(`unknown tier: ${id}`);return i;}
function isId(v){return typeof v==='string'&&v.trim().length>0&&v.trim().length<=128;}
function stop(reason,extra){return{decision:'stop',ok:false,reason,venue:'shop',charge:0,price:null,left:false,dataKept:true,membershipKept:true,...extra};}
function validateLeavePolicy(p={}){
  const errors=[];
  if(p.chargeForLeave||p.exitFee)errors.push('leave_must_be_free');
  if(p.forcedRetention||p.forcedSurvey)errors.push('no_forced_retention');
  if(p.waitDays>0||p.cooldownDays>0)errors.push('leave_must_be_immediate');
  if(p.deleteDataOnLeave)errors.push('own_data_kept_on_leave');
  if(p.cancelMembershipOnLeave)errors.push('leave_is_not_cancel_membership');
  if(p.penaltyOnLeave||p.blockRejoin)errors.push('leave_no_penalty_rejoinable');
  if(p.adminForceLeave)errors.push('removal_goes_moderation_appeal');
  if(p.sharePrivateOnLeave)errors.push('private_never_auto_shared');
  if(p.lockBehindMembership)errors.push('leave_never_paywalled');
  return{ok:errors.length===0,errors,charge:0,price:null};
}
function leaveDecision(input={}){
  const pol=validateLeavePolicy(input.policy||{});
  if(!pol.ok)return stop('invalid_policy',{errors:pol.errors});
  if(!isId(input.accountId)||!isId(input.requestId)||!isId(input.targetId))return stop('invalid_id');
  tierIndex(input.tierId||'free'); /* 档位只校验存在，永不拦退出 */
  if(input.leaverId!==input.accountId)return stop('not_own_leave');
  if(input.confirm!==true)return stop('confirm_required');
  if(!KINDS.includes(input.kind))return stop('unknown_kind');
  if(!Array.isArray(input.history))return stop('history_unknown_refused');
  for(const h of input.history){if(!h||!isId(h.requestId)||!isId(h.targetId))return stop('bad_history');}
  const dup=input.history.find(h=>h.requestId===input.requestId&&h.status==='left');
  if(dup)return{decision:'already_left',ok:true,duplicate:true,charge:0,price:null,left:true,dataKept:true,membershipKept:true,rejoinable:true,idempotencyKey:`leave:${input.accountId}:${input.requestId}`};
  const member=input.history.find(h=>h.targetId===input.targetId&&h.status==='joined');
  if(!member)return stop('not_member');
  if(input.isSoleOwner)return stop('sole_owner_transfer_first',{nextStep:'transfer_ownership_or_dissolve'});
  return{decision:'leave_allowed',ok:true,duplicate:false,charge:0,price:null,kind:input.kind,confirm:true,immediate:true,dataKept:true,membershipKept:true,rejoinable:true,penalty:false,groupBrainAccessRevoked:input.kind==='group',privateShared:false,idempotencyKey:`leave:${input.accountId}:${input.requestId}`};
}
function leaveState(input={}){
  if(!Array.isArray(input.history))return{state:'unknown'};
  const joined=input.history.filter(h=>h&&h.status==='joined').length;
  const left=input.history.filter(h=>h&&h.status==='left').length;
  return{state:joined>0?'member':(left>0?'left':'none'),joined,left};
}
function validateLeaveIntent(input={}){
  /* 退出永不 fail-closed 困人：已是成员时不看功能开关 */
  const d=leaveDecision(input);
  if(d.decision==='already_left')return{ok:false,reason:'already_left',duplicate:true};
  return d.ok?{ok:true,decision:d.decision}:{ok:false,reason:d.reason,nextStep:d.nextStep};
}
function validateLeaveAction(input={}){
  const a=input.action;
  if(['leave','list','transfer_ownership'].includes(a))return{ok:true,action:a};
  if(a==='force_leave'||a==='kick')return{ok:false,reason:'removal_goes_moderation_appeal'};
  if(a==='delete_data')return{ok:false,reason:'own_data_kept_on_leave'};
  if(a==='charge')return{ok:false,reason:'leave_must_be_free'};
  if(a==='block_rejoin')return{ok:false,reason:'leave_no_penalty_rejoinable'};
  return{ok:false,reason:'unknown_action'};
}
module.exports={validateLeavePolicy,leaveDecision,leaveState,validateLeaveIntent,validateLeaveAction,KINDS};

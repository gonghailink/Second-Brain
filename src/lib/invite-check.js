'use strict';
/** invite_check.js — 会员邀请校验（纯逻辑）
 * 用户可邀请朋友加入：邀请免费、被邀请人自愿接受才建号、
 * 一邮箱一账号不绕过、不搞养号/刷邀请奖励。商店=买会员，
 * 市场=虚拟世界购物/开店/广告。price=null。
 * 与邻件分工：share 管知识分享、copy/download 管数据副本，
 * 本件专管邀请本身（渠道/到期/撤销/幂等/防重复）。
 * 铁律：不邀自己、不替他人建号、不含凭证、管理员不冒充
 * 邀请、矩阵社交关时群邀请 fail-closed、撤销/到期即失效。
 * 纯逻辑不联网不落库不真发邀请。 */
const { TIERS } = require('./tier_charts.js');
const DEFAULT_EXPIRY_DAYS=7,HARD_EXPIRY_DAYS=30,DEFAULT_MAX_PENDING=10,HARD_MAX_PENDING=50;
const CHANNELS=['email','link','group'];
function tierIndex(id){const i=TIERS.findIndex(t=>t.id===id);if(i<0)throw new RangeError(`unknown tier: ${id}`);return i;}
function isId(v){return typeof v==='string'&&v.trim().length>0&&v.trim().length<=128;}
function stop(reason,extra){return{decision:'stop',ok:false,reason,venue:'shop',charge:0,price:null,autoJoin:false,accountCreated:false,...extra};}
function validateInvitePolicy(p={}){
  const errors=[];
  if(p.chargeForInvite)errors.push('invite_must_be_free');
  if(p.includeCredentials)errors.push('credentials_never_invited');
  if(p.autoJoin||p.autoCreateAccount)errors.push('invitee_must_consent');
  if(p.allowMultiAccount||p.bypassOneEmail)errors.push('one_email_one_account');
  if(p.rewardPerInvite)errors.push('no_invite_farming_reward');
  if(p.irrevocable)errors.push('invite_must_be_revocable');
  const exp=p.expiryDays===undefined?DEFAULT_EXPIRY_DAYS:p.expiryDays;
  if(!Number.isInteger(exp)||exp<1||exp>HARD_EXPIRY_DAYS)errors.push('expiry_out_of_bounds');
  const max=p.maxPending===undefined?DEFAULT_MAX_PENDING:p.maxPending;
  if(!Number.isInteger(max)||max<1||max>HARD_MAX_PENDING)errors.push('max_pending_out_of_bounds');
  return{ok:errors.length===0,errors,expiryDays:exp,maxPending:max,charge:0,price:null};
}
function inviteDecision(input={}){
  const pol=validateInvitePolicy(input.policy||{});
  if(!pol.ok)return stop('invalid_policy',{errors:pol.errors});
  if(!isId(input.accountId)||!isId(input.requestId)||!isId(input.inviteeKey))return stop('invalid_id');
  tierIndex(input.tierId||'free');
  if(input.inviterId!==input.accountId)return stop('not_own_invite');
  if(input.inviteeKey===input.accountId)return stop('cannot_invite_self');
  if(input.inviteeAlreadyMember)return stop('already_member');
  if(input.includesCredentials)return stop('credentials_never_invited');
  if(!CHANNELS.includes(input.channel))return stop('unknown_channel');
  if(input.channel==='group'&&!input.matrixSocialOpen)return stop('matrix_social_not_open');
  if(input.channel==='group'&&!isId(input.groupId))return stop('group_id_required');
  if(!Array.isArray(input.history))return stop('history_unknown_refused');
  for(const h of input.history){if(!h||!isId(h.requestId)||!isId(h.inviteeKey))return stop('bad_history');}
  const dup=input.history.find(h=>h.requestId===input.requestId&&h.status==='pending');
  if(dup)return{decision:'already_invited',ok:true,duplicate:true,charge:0,price:null,revocable:true,autoJoin:false,idempotencyKey:`invite:${input.accountId}:${input.requestId}`};
  const pendingSame=input.history.find(h=>h.inviteeKey===input.inviteeKey&&h.status==='pending');
  if(pendingSame)return stop('invite_already_pending',{duplicate:true});
  const pending=input.history.filter(h=>h.status==='pending').length;
  if(pending>=pol.maxPending)return stop('invite_limit_reached',{nextStep:'revoke_or_wait_expire_or_shop_upgrade',pending});
  return{decision:'invite_allowed',ok:true,duplicate:false,charge:0,price:null,venue:'shop',channel:input.channel,expiryDays:pol.expiryDays,revocable:true,autoJoin:false,accountCreated:false,consentRequired:true,oneEmailOneAccount:true,idempotencyKey:`invite:${input.accountId}:${input.requestId}`};
}
function inviteState(input={}){
  if(!Array.isArray(input.history))return{state:'unknown'};
  const pending=input.history.filter(h=>h&&h.status==='pending').length;
  const accepted=input.history.filter(h=>h&&h.status==='accepted').length;
  return{state:pending>0?'pending':(accepted>0?'accepted':'none'),pending,accepted};
}
function validateInviteIntent(input={}){
  if(!input.inviteOpen)return{ok:false,reason:'invite_not_open'};
  const d=inviteDecision(input);
  if(d.decision==='already_invited')return{ok:false,reason:'already_invited',duplicate:true};
  return d.ok?{ok:true,decision:d.decision}:{ok:false,reason:d.reason};
}
function validateInviteAction(input={}){
  const a=input.action;
  if(['invite','revoke','list','resend'].includes(a))return{ok:true,action:a};
  if(a==='auto_join')return{ok:false,reason:'invitee_must_consent'};
  if(a==='multi_account')return{ok:false,reason:'one_email_one_account'};
  if(a==='farm_reward')return{ok:false,reason:'no_invite_farming_reward'};
  if(a==='charge')return{ok:false,reason:'invite_must_be_free'};
  return{ok:false,reason:'unknown_action'};
}
module.exports={validateInvitePolicy,inviteDecision,inviteState,validateInviteIntent,validateInviteAction,CHANNELS};

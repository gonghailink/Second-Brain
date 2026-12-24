'use strict';
/** join_check.js — 会员加入校验（纯逻辑）
 * 用户接受邀请/加入群聊/加入团队：本人自愿确认才加入，
 * 一邮箱一账号不绕过、不搞养号。商店=买会员解锁，
 * 市场=虚拟世界购物/开店/广告。price=null。
 * 与邻件分工：invite 管邀请发出、rejoin 管取消后回归、
 * share 管知识分享，本件专管加入本身（同意/资格/群额/
 * 幂等/防重复）。矩阵社交未开通时群加入 fail-closed，
 * 并明示去商店开通会员解锁矩阵群聊，不冒充已加入。
 * 铁律：不替他人加入、管理员不强拉、永不含凭证、
 * 私有知识不因加入自动公开、加入可退出。纯逻辑不联网
 * 不落库不真加入。 */
const { TIERS } = require('./tier_charts.js');
const KINDS=['invite','group','team'];
/* 群聊额度按会员档：普通0/入门0/中级1/高级10（群聊付费功能） */
const GROUP_LIMIT={free:0,entry:0,medium:1,advanced:10};
function tierIndex(id){const i=TIERS.findIndex(t=>t.id===id);if(i<0)throw new RangeError(`unknown tier: ${id}`);return i;}
function isId(v){return typeof v==='string'&&v.trim().length>0&&v.trim().length<=128;}
function stop(reason,extra){return{decision:'stop',ok:false,reason,venue:'shop',charge:0,price:null,joined:false,autoJoin:false,...extra};}
function validateJoinPolicy(p={}){
  const errors=[];
  if(p.chargeForJoin)errors.push('join_must_be_free');
  if(p.includeCredentials)errors.push('credentials_never_joined');
  if(p.autoJoin||p.forceJoin)errors.push('joiner_must_consent');
  if(p.allowMultiAccount||p.bypassOneEmail)errors.push('one_email_one_account');
  if(p.sharePrivateByDefault)errors.push('private_never_auto_shared');
  if(p.irrevocable||p.cannotLeave)errors.push('join_must_be_leavable');
  if(p.adminForceJoin)errors.push('admin_never_force_join');
  return{ok:errors.length===0,errors,charge:0,price:null};
}
function joinDecision(input={}){
  const pol=validateJoinPolicy(input.policy||{});
  if(!pol.ok)return stop('invalid_policy',{errors:pol.errors});
  if(!isId(input.accountId)||!isId(input.requestId)||!isId(input.targetId))return stop('invalid_id');
  const tierId=input.tierId||'free';tierIndex(tierId);
  if(input.joinerId!==input.accountId)return stop('not_own_join');
  if(input.consent!==true)return stop('consent_required');
  if(input.includesCredentials)return stop('credentials_never_joined');
  if(!KINDS.includes(input.kind))return stop('unknown_kind');
  if(input.kind==='invite'&&input.inviteStatus!=='pending')return stop('invite_not_pending');
  if(input.kind==='group'&&!input.matrixSocialOpen)
    return stop('matrix_social_not_open',{locked:true,nextStep:'shop_unlock_matrix_social_membership',hint:'开通会员解锁矩阵群聊'});
  if(!Array.isArray(input.history))return stop('history_unknown_refused');
  for(const h of input.history){if(!h||!isId(h.requestId)||!isId(h.targetId))return stop('bad_history');}
  const dup=input.history.find(h=>h.requestId===input.requestId&&h.status==='joined');
  if(dup)return{decision:'already_joined',ok:true,duplicate:true,charge:0,price:null,joined:true,leavable:true,idempotencyKey:`join:${input.accountId}:${input.requestId}`};
  const member=input.history.find(h=>h.targetId===input.targetId&&h.status==='joined');
  if(member)return stop('already_member',{duplicate:true});
  if(input.kind==='group'){
    const limit=GROUP_LIMIT[tierId];
    const groups=input.history.filter(h=>h.kind==='group'&&h.status==='joined').length;
    if(groups>=limit)return stop('group_limit_reached',{locked:true,nextStep:'shop_upgrade_membership',hint:'开通会员解锁矩阵群聊',limit,groups});
  }
  return{decision:'join_allowed',ok:true,duplicate:false,charge:0,price:null,venue:'shop',kind:input.kind,consent:true,leavable:true,privateShared:false,oneEmailOneAccount:true,idempotencyKey:`join:${input.accountId}:${input.requestId}`};
}
function joinState(input={}){
  if(!Array.isArray(input.history))return{state:'unknown'};
  const joined=input.history.filter(h=>h&&h.status==='joined').length;
  const groups=input.history.filter(h=>h&&h.kind==='group'&&h.status==='joined').length;
  return{state:joined>0?'joined':'none',joined,groups};
}
function validateJoinIntent(input={}){
  if(!input.joinOpen)return{ok:false,reason:'join_not_open'};
  const d=joinDecision(input);
  if(d.decision==='already_joined')return{ok:false,reason:'already_joined',duplicate:true};
  return d.ok?{ok:true,decision:d.decision}:{ok:false,reason:d.reason,nextStep:d.nextStep,hint:d.hint};
}
function validateJoinAction(input={}){
  const a=input.action;
  if(['join','leave','list'].includes(a))return{ok:true,action:a};
  if(a==='force_join')return{ok:false,reason:'joiner_must_consent'};
  if(a==='multi_account')return{ok:false,reason:'one_email_one_account'};
  if(a==='share_private')return{ok:false,reason:'private_never_auto_shared'};
  if(a==='charge')return{ok:false,reason:'join_must_be_free'};
  return{ok:false,reason:'unknown_action'};
}
module.exports={validateJoinPolicy,joinDecision,joinState,validateJoinIntent,validateJoinAction,KINDS,GROUP_LIMIT};

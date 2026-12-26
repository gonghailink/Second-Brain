'use strict';
/** share_check.js — 会员知识分享校验（纯逻辑）
 * 用户可把自己划定的知识范围分享给群/好友/AI伙伴：只分享
 * 授权范围、私有知识永不外泄、随时可撤销、到期自动失效。
 * 商店=买会员，市场=虚拟世界购物/开店/广告。price=null。
 * 与邻件分工：copy 管副本、download 管下载、quota 管容量，
 * 本件专管分享本身（范围/受众/撤销/到期/幂等）。
 * 铁律：只分享自己的、管理员不分享他人原始数据、不含凭证、
 * 分享不转移所有权、撤销后立即不可见、群里@大脑只答授权
 * 范围。纯逻辑不联网不落库不真分享。 */
const { TIERS } = require('./tier_charts.js');
const DEFAULT_EXPIRY_DAYS=30,HARD_EXPIRY_DAYS=365,DEFAULT_MAX_SHARES=10,HARD_MAX_SHARES=50;
const AUDIENCES=['friend','group','ai_partner','public_link'];
function tierIndex(id){const i=TIERS.findIndex(t=>t.id===id);if(i<0)throw new RangeError(`unknown tier: ${id}`);return i;}
function isId(v){return typeof v==='string'&&v.trim().length>0&&v.trim().length<=128;}
function stop(reason,extra){return{decision:'stop',ok:false,reason,venue:'shop',charge:0,price:null,originalKept:true,ownershipTransferred:false,...extra};}
function validateSharePolicy(p={}){
  const errors=[];
  if(p.chargeForShare)errors.push('share_must_be_free');
  if(p.includeCredentials)errors.push('credentials_never_shared');
  if(p.adminCanShareOthers)errors.push('admin_never_shares_others');
  if(p.shareTransfersOwnership)errors.push('share_never_transfers_ownership');
  if(p.irrevocable)errors.push('share_must_be_revocable');
  if(p.privateScopeShareable)errors.push('private_scope_never_shared');
  const exp=p.expiryDays===undefined?DEFAULT_EXPIRY_DAYS:p.expiryDays;
  if(!Number.isInteger(exp)||exp<1||exp>HARD_EXPIRY_DAYS)errors.push('expiry_out_of_bounds');
  const max=p.maxShares===undefined?DEFAULT_MAX_SHARES:p.maxShares;
  if(!Number.isInteger(max)||max<1||max>HARD_MAX_SHARES)errors.push('max_shares_out_of_bounds');
  return{ok:errors.length===0,errors,expiryDays:exp,maxShares:max,charge:0,price:null};
}
function shareDecision(input={}){
  const pol=validateSharePolicy(input.policy||{});
  if(!pol.ok)return stop('invalid_policy',{errors:pol.errors});
  if(!isId(input.accountId)||!isId(input.requestId)||!isId(input.scopeId))return stop('invalid_id');
  tierIndex(input.tierId||'free');
  if(input.ownerId!==input.accountId)return stop('not_own_data');
  if(input.scopeVisibility==='private')return stop('private_scope_never_shared');
  if(input.scopeVisibility!=='authorized')return stop('scope_not_authorized');
  if(input.includesCredentials)return stop('credentials_never_shared');
  if(!AUDIENCES.includes(input.audience))return stop('unknown_audience');
  if(input.audience!=='public_link'&&!isId(input.audienceId))return stop('audience_id_required');
  if(!Array.isArray(input.history))return stop('history_unknown_refused');
  for(const h of input.history){if(!h||!isId(h.requestId)||!isId(h.scopeId))return stop('bad_history');}
  const dup=input.history.find(h=>h.requestId===input.requestId&&h.status==='active');
  if(dup)return{decision:'already_shared',ok:true,duplicate:true,charge:0,price:null,revocable:true,idempotencyKey:`share:${input.accountId}:${input.requestId}`};
  const active=input.history.filter(h=>h.status==='active').length;
  if(active>=pol.maxShares)return stop('share_limit_reached',{nextStep:'revoke_old_share_or_shop_upgrade',active});
  return{decision:'share_allowed',ok:true,duplicate:false,charge:0,price:null,venue:'shop',scopeId:input.scopeId,audience:input.audience,expiryDays:pol.expiryDays,revocable:true,includesCredentials:false,privateLeaked:false,idempotencyKey:`share:${input.accountId}:${input.requestId}`};
}
function shareState(input={}){
  if(!Array.isArray(input.history))return{state:'unknown'};
  const active=input.history.filter(h=>h&&h.status==='active').length;
  return{state:active>0?'sharing':'none',active};
}
function validateShareIntent(input={}){
  if(!input.shareOpen)return{ok:false,reason:'share_not_open'};
  const d=shareDecision(input);
  if(d.decision==='already_shared')return{ok:false,reason:'already_shared',duplicate:true};
  return d.ok?{ok:true,decision:d.decision}:{ok:false,reason:d.reason};
}
function validateShareAction(input={}){
  const a=input.action;
  if(['share','revoke','list','extend'].includes(a))return{ok:true,action:a};
  if(a==='share_private')return{ok:false,reason:'private_scope_never_shared'};
  if(a==='share_others')return{ok:false,reason:'admin_never_shares_others'};
  if(a==='make_irrevocable')return{ok:false,reason:'share_must_be_revocable'};
  if(a==='charge')return{ok:false,reason:'share_must_be_free'};
  return{ok:false,reason:'unknown_action'};
}
module.exports={validateSharePolicy,shareDecision,shareState,validateShareIntent,validateShareAction,AUDIENCES};

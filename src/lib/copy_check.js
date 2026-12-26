'use strict';
/** copy_check.js — 会员数据副本校验（纯逻辑）
 * 用户可把自己的大脑数据复制/导出一份副本：副本不删原件、
 * 不转移所有权、不收费、站内可取。商店=买会员，市场=虚拟
 * 世界购物/开店/广告；扩容去商店永不指市场。price=null。
 * 与邻件分工：quota 管容量、delivery 管开通、receipt 管收据，
 * 本件专管副本本身（资格/完整性/幂等/过期清理边界）。
 * 铁律：只复制自己的、管理员不看他人原始数据、副本哈希须
 * 与源对平、同一请求不重复生成、过期只删副本不删原件、
 * 副本不含凭证。纯逻辑不联网不落库不真复制不删数据。 */
const { TIERS } = require('./tier_charts.js');
const DEFAULT_MAX_COPIES = 3;
const HARD_MAX_COPIES = 10;
const DEFAULT_RETENTION_DAYS = 7;
const HARD_RETENTION_DAYS = 30;
function tierIndex(id){const i=TIERS.findIndex(t=>t.id===id);if(i<0)throw new RangeError(`unknown tier: ${id}`);return i;}
function isId(v){return typeof v==='string'&&v.trim().length>0&&v.trim().length<=128;}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function stop(reason,extra){return{decision:'stop',ok:false,reason,venue:'shop',charge:0,price:null,dataAfter:'readonly_keep',originalKept:true,...extra};}
function validateCopyPolicy(p={}){
  const errors=[];
  if(p.chargeForCopy)errors.push('copy_must_be_free');
  if(p.deleteOriginalAfterCopy)errors.push('original_must_be_kept');
  if(p.includeCredentials)errors.push('credentials_never_copied');
  if(p.adminCanCopyOthers)errors.push('admin_never_copies_others');
  if(p.copyTransfersOwnership)errors.push('copy_never_transfers_ownership');
  const max=p.maxCopies===undefined?DEFAULT_MAX_COPIES:p.maxCopies;
  if(!Number.isInteger(max)||max<1||max>HARD_MAX_COPIES)errors.push('max_copies_out_of_bounds');
  const ret=p.retentionDays===undefined?DEFAULT_RETENTION_DAYS:p.retentionDays;
  if(!Number.isInteger(ret)||ret<1||ret>HARD_RETENTION_DAYS)errors.push('retention_out_of_bounds');
  return{ok:errors.length===0,errors,maxCopies:max,retentionDays:ret,charge:0,price:null};
}
function copyDecision(input={}){
  const pol=validateCopyPolicy(input.policy||{});
  if(!pol.ok)return stop('invalid_policy',{errors:pol.errors});
  if(!isId(input.accountId)||!isId(input.requestId))return stop('invalid_id');
  tierIndex(input.tierId||'free');
  if(input.ownerId!==input.accountId)return stop('not_own_data');
  if(input.isAdmin&&input.ownerId!==input.accountId)return stop('admin_never_copies_others');
  if(!isHash(input.sourceHash))return stop('source_hash_required');
  if(!Number.isInteger(input.sourceBytes)||input.sourceBytes<=0)return stop('source_bytes_required');
  if(input.includesCredentials)return stop('credentials_never_copied');
  if(!Array.isArray(input.history))return stop('history_unknown_refused');
  for(const h of input.history){if(!h||!isId(h.requestId)||!isHash(h.copyHash))return stop('bad_history');}
  const dup=input.history.find(h=>h.requestId===input.requestId);
  if(dup)return{decision:'already_copied',ok:true,duplicate:true,copyHash:dup.copyHash,charge:0,price:null,originalKept:true,idempotencyKey:`copy:${input.accountId}:${input.requestId}`};
  const active=input.history.filter(h=>h.status==='active').length;
  if(active>=pol.maxCopies)return stop('copy_limit_reached',{nextStep:'delete_old_copy_or_shop_upgrade',active});
  if(input.copyHash!==undefined&&input.copyHash!==input.sourceHash)return stop('copy_hash_mismatch');
  return{decision:'copy_allowed',ok:true,duplicate:false,charge:0,price:null,venue:'shop',originalKept:true,includesCredentials:false,retentionDays:pol.retentionDays,expiresCopyOnly:true,idempotencyKey:`copy:${input.accountId}:${input.requestId}`};
}
function copyState(input={}){
  if(!Array.isArray(input.history))return{state:'unknown'};
  const active=input.history.filter(h=>h&&h.status==='active').length;
  return{state:active>0?'has_copy':'none',active};
}
function validateCopyIntent(input={}){
  if(!input.copyOpen)return{ok:false,reason:'copy_not_open'};
  const d=copyDecision(input);
  if(d.decision==='already_copied')return{ok:false,reason:'already_copied',duplicate:true};
  return d.ok?{ok:true,decision:d.decision}:{ok:false,reason:d.reason};
}
function validateCopyAction(action){
  const allow=['request_copy','download_copy','delete_copy','check_copy'];
  if(allow.includes(action))return{ok:true};
  const deny={charge_copy:'copy_must_be_free',delete_original:'original_must_be_kept',copy_others:'not_own_data',include_credentials:'credentials_never_copied',sell_copy:'not_decided_here'};
  return{ok:false,reason:deny[action]||'unknown_action'};
}
module.exports={validateCopyPolicy,copyDecision,copyState,validateCopyIntent,validateCopyAction,DEFAULT_MAX_COPIES,DEFAULT_RETENTION_DAYS};

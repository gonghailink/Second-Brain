'use strict';
/** download_check.js — 会员数据下载校验（纯逻辑）
 * 用户下载自己大脑数据的副本：下自己的数据不收费、不设会员
 * 付费墙（数据主权在用户，免费档同样可下），管理员不下他人
 * 原始数据，下载不删原件、不含凭证。商店=买会员，市场=虚拟
 * 世界购物/开店/广告；扩容去商店永不指市场。price=null。
 * 与邻件分工：copy 管副本生成/完整性、quota 管容量、receipt
 * 管收据，本件专管下载本身（资格/链接时效/并发/续传/幂等）。
 * 铁律：链接短时过期不永久、非公开链接、同一请求不重复发链、
 * 过期副本先重做副本不硬下、下载哈希须与副本对平。
 * 纯逻辑不联网不落库不真发链接不删数据。 */
const { TIERS } = require('./tier_charts.js');
const DEFAULT_LINK_TTL_MINUTES = 15;
const HARD_LINK_TTL_MINUTES = 60;
const DEFAULT_MAX_CONCURRENT = 2;
const HARD_MAX_CONCURRENT = 5;
const DEFAULT_MAX_REISSUES = 3;
const HARD_MAX_REISSUES = 10;
const COPY_STATUSES = ['active', 'pending', 'expired', 'deleted'];
const GRANT_STATUSES = ['issued', 'downloading', 'completed', 'expired', 'revoked'];
function tierIndex(id){const i=TIERS.findIndex(t=>t.id===id);if(i<0)throw new RangeError(`unknown tier: ${id}`);return i;}
function isId(v){return typeof v==='string'&&v.trim().length>0&&v.trim().length<=128;}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function parseTime(v){if(typeof v!=='string')return NaN;const t=Date.parse(v);return Number.isFinite(t)?t:NaN;}
function stop(reason,extra){return{decision:'stop',ok:false,reason,venue:'shop',charge:0,price:null,dataAfter:'readonly_keep',originalKept:true,...extra};}
function validateDownloadPolicy(p={}){
  const errors=[];
  if(p.chargeForDownload)errors.push('download_must_be_free');
  if(p.paywallOwnData)errors.push('own_data_never_paywalled');
  if(p.adminCanDownloadOthers)errors.push('admin_never_downloads_others');
  if(p.includeCredentials)errors.push('credentials_never_downloaded');
  if(p.permanentLink)errors.push('link_must_expire');
  if(p.publicLink)errors.push('link_never_public');
  if(p.deleteOriginalAfterDownload)errors.push('original_must_be_kept');
  const ttl=p.linkTtlMinutes===undefined?DEFAULT_LINK_TTL_MINUTES:p.linkTtlMinutes;
  if(!Number.isInteger(ttl)||ttl<1||ttl>HARD_LINK_TTL_MINUTES)errors.push('link_ttl_out_of_bounds');
  const conc=p.maxConcurrent===undefined?DEFAULT_MAX_CONCURRENT:p.maxConcurrent;
  if(!Number.isInteger(conc)||conc<1||conc>HARD_MAX_CONCURRENT)errors.push('max_concurrent_out_of_bounds');
  const re=p.maxReissues===undefined?DEFAULT_MAX_REISSUES:p.maxReissues;
  if(!Number.isInteger(re)||re<0||re>HARD_MAX_REISSUES)errors.push('max_reissues_out_of_bounds');
  return{ok:errors.length===0,errors,linkTtlMinutes:ttl,maxConcurrent:conc,maxReissues:re,charge:0,price:null};
}
function downloadDecision(input={}){
  const pol=validateDownloadPolicy(input.policy||{});
  if(!pol.ok)return stop('invalid_policy',{errors:pol.errors});
  if(!isId(input.accountId)||!isId(input.requestId)||!isId(input.copyId))return stop('invalid_id');
  tierIndex(input.tierId||'free');
  if(input.ownerId!==input.accountId)return stop('not_own_data');
  if(input.includesCredentials)return stop('credentials_never_downloaded');
  if(!COPY_STATUSES.includes(input.copyStatus))return stop('copy_status_unknown');
  if(input.copyStatus==='pending')return stop('copy_not_ready',{nextStep:'wait_copy_ready'});
  if(input.copyStatus!=='active')return stop('copy_unavailable',{nextStep:'request_new_copy',via:'copy_check'});
  if(!isHash(input.copyHash))return stop('copy_hash_required');
  if(input.expectedHash!==undefined&&input.expectedHash!==input.copyHash)return stop('hash_mismatch');
  if(!Number.isInteger(input.copyBytes)||input.copyBytes<=0)return stop('copy_bytes_required');
  const now=parseTime(input.now);
  if(!Number.isFinite(now))return stop('now_required');
  const copyExpires=parseTime(input.copyExpiresAt);
  if(!Number.isFinite(copyExpires))return stop('copy_expiry_required');
  if(copyExpires<=now)return stop('copy_expired',{nextStep:'request_new_copy',via:'copy_check'});
  let resumeFrom=0;
  if(input.resumeFromBytes!==undefined){
    if(!Number.isInteger(input.resumeFromBytes)||input.resumeFromBytes<0)return stop('resume_offset_invalid');
    if(input.resumeFromBytes>=input.copyBytes)return stop('resume_offset_beyond_end');
    resumeFrom=input.resumeFromBytes;
  }
  if(!Array.isArray(input.history))return stop('history_unknown_refused');
  for(const h of input.history){
    if(!h||!isId(h.requestId)||!isId(h.copyId)||!GRANT_STATUSES.includes(h.status))return stop('bad_history');
  }
  const same=input.history.find(h=>h.requestId===input.requestId);
  if(same&&(same.status==='issued'||same.status==='downloading')){
    return{decision:'already_issued',ok:true,duplicate:true,charge:0,price:null,originalKept:true,idempotencyKey:`download:${input.accountId}:${input.requestId}`};
  }
  if(same&&same.status==='completed'){
    return{decision:'already_downloaded',ok:true,duplicate:true,charge:0,price:null,originalKept:true,idempotencyKey:`download:${input.accountId}:${input.requestId}`};
  }
  const reissues=input.history.filter(h=>h.copyId===input.copyId&&(h.status==='expired'||h.status==='revoked')).length;
  if(reissues>pol.maxReissues)return stop('reissue_limit_reached',{reissues,nextStep:'request_new_copy',via:'copy_check'});
  const active=input.history.filter(h=>h.status==='issued'||h.status==='downloading').length;
  if(active>=pol.maxConcurrent)return stop('concurrent_limit_reached',{active,nextStep:'wait_or_revoke_link'});
  const linkExpires=Math.min(now+pol.linkTtlMinutes*60000,copyExpires);
  return{
    decision:'download_allowed',ok:true,duplicate:false,charge:0,price:null,venue:'shop',
    originalKept:true,includesCredentials:false,publicLink:false,
    copyHash:input.copyHash,copyBytes:input.copyBytes,resumeFromBytes:resumeFrom,
    remainingBytes:input.copyBytes-resumeFrom,
    linkExpiresAt:new Date(linkExpires).toISOString(),
    linkTtlMinutes:pol.linkTtlMinutes,
    idempotencyKey:`download:${input.accountId}:${input.requestId}`,
  };
}
function buildDownloadGrant(input={}){
  const d=downloadDecision(input);
  if(!d.ok||d.duplicate)return{status:'draft_not_issued',grant:null,reason:d.reason||d.decision,charge:0,price:null};
  return{
    status:'draft_not_issued',token:null,tokenGeneratedBy:'host',
    accountId:input.accountId,copyId:input.copyId,copyHash:d.copyHash,
    resumeFromBytes:d.resumeFromBytes,remainingBytes:d.remainingBytes,
    linkExpiresAt:d.linkExpiresAt,publicLink:false,charge:0,price:null,
    idempotencyKey:d.idempotencyKey,
  };
}
function downloadState(input={}){
  if(!Array.isArray(input.history))return{state:'unknown'};
  const active=input.history.filter(h=>h&&(h.status==='issued'||h.status==='downloading')).length;
  const completed=input.history.filter(h=>h&&h.status==='completed').length;
  return{state:active>0?'downloading':completed>0?'downloaded':'none',active,completed};
}
function validateDownloadIntent(input={}){
  if(!input.downloadOpen)return{ok:false,reason:'download_not_open'};
  const d=downloadDecision(input);
  if(d.duplicate)return{ok:false,reason:d.decision,duplicate:true};
  return d.ok?{ok:true,decision:d.decision}:{ok:false,reason:d.reason};
}
function validateDownloadAction(action){
  const allow=['request_download','resume_download','check_download','revoke_link'];
  if(allow.includes(action))return{ok:true};
  const deny={
    charge_download:'download_must_be_free',
    paywall_own_data:'own_data_never_paywalled',
    download_others:'not_own_data',
    include_credentials:'credentials_never_downloaded',
    permanent_link:'link_must_expire',
    public_link:'link_never_public',
    delete_original:'original_must_be_kept',
    sell_download:'not_decided_here',
    request_copy:'copy_check',
  };
  return{ok:false,reason:deny[action]||'unknown_action'};
}
module.exports={validateDownloadPolicy,downloadDecision,buildDownloadGrant,downloadState,validateDownloadIntent,validateDownloadAction,DEFAULT_LINK_TTL_MINUTES,DEFAULT_MAX_CONCURRENT,DEFAULT_MAX_REISSUES};

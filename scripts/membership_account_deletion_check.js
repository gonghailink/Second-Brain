'use strict';
/** membership_account_deletion_check.js — 会员账号删除判定（纯逻辑，图纸行:会员系统真接线）
 * 专管账号删除：先导出、冷静期草案、期内可取消、欠费/待结算阻断、法律保留永不删。
 * 铁律：平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 计数/时长/金额只认派生；草案配置 configIsDraft 不冒充承诺；
 * 凭证字段递归拒绝只报字段名；纯逻辑不落库不真执行，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv'];
function findForbidden(v,s=new Set()){if(!v||typeof v!=='object'||s.has(v))return null;s.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN.includes(k))return k;const h=findForbidden(val,s);if(h)return h;}return null;}
function pt(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function real(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function hashOk(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
const DAY=24*3600*1000;
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,accountDeletionDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function baseOf(i){return{userId:i.userId,tier:i.tier,configIsDraft:true,charge:0,price:null,sellable:0,accountDeletionDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function prelude(i,policyFn){const f=findForbidden(i);if(f)return stop('forbidden_field_present',{field:f});const p=policyFn(i.policy);if(!p.ok)return stop('policy_invalid',{errors:p.errors});if(typeof i.userId!=='string'||!i.userId.trim())return stop('user_id_required');const now=pt(i.now);if(now===null)return stop('invalid_now');const cells=i.caseCells||i.features||[];if(Array.isArray(cells))for(const c of cells){const fe=c&&typeof c==='object'?c.feature:c;if(RESERVED.includes(fe))return stop('platform_reserved_escalate',{feature:fe});}return{policy:p,now};}
function validateDeletionPolicy(p={}){const e=[];if(p.immediateDeleteAllowed)e.push('deletion_requires_grace_period');if(p.deleteWithoutExportOffer)e.push('deletion_requires_export_offer');const c={graceDays:30};if(p.graceDays!==undefined){if(!Number.isInteger(p.graceDays)||p.graceDays<7||p.graceDays>90)e.push('graceDays_out_of_config_range');else c.graceDays=p.graceDays;}return{ok:e.length===0,errors:e,...c,configIsDraft:true,price:null,sellable:0,matrixSocial:'OFF_RESERVED'};}
function checkAccountDeletion(i={}){const pre=prelude(i,validateDeletionPolicy);if(pre.decision)return pre;if(i.exportOffered!==true)return stop('deletion_requires_export_offer');if(i.legalHold===true)return stop('legal_hold_blocks_deletion');const blockers=[];if(i.outstandingDebtCents>0)blockers.push('outstanding_debt');if(i.pendingSettlement===true)blockers.push('pending_settlement');if(i.activeListings>0)blockers.push('active_listings');if(i.ownsGroup===true)blockers.push('group_ownership');if(blockers.length)return{ok:true,decision:'deletion_blocked_logic_only',derived:{blockers},...baseOf(i)};const req=pt(i.requestedAt);if(req===null||req>pre.now)return stop('invalid_deletion_requested_at');const ends=req+pre.policy.graceDays*DAY;if(i.cancelledAt){const c=pt(i.cancelledAt);if(c===null||c<req||c>pre.now)return stop('invalid_deletion_cancelled_at');if(c<ends)return{ok:true,decision:'deletion_cancelled_in_grace_logic_only',derived:{graceEndsAt:new Date(ends).toISOString()},...baseOf(i)};return stop('deletion_cancel_too_late');}return{ok:true,decision:pre.now>=ends?'deletion_ready_logic_only':'deletion_in_grace_logic_only',derived:{graceEndsAt:new Date(ends).toISOString(),daysLeft:Math.max(0,Math.ceil((ends-pre.now)/DAY))},...baseOf(i)};}
module.exports={validateDeletionPolicy,checkAccountDeletion};

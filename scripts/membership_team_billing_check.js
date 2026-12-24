'use strict';
/** membership_team_billing_check.js — 会员团队账单判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管团队账单：主人付费、席位计数派生、总额派生、成员不可代付、席位上限草案。
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,teamBillingDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,teamBillingDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

const SEAT_CAPS={free:0,entry:0,medium:2,advanced:5};
function validateTeamBillingPolicy(p={}){const errors=[];
 if(p.memberMayPay)errors.push('team_billing_owner_pays_only');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={seatCaps:{...SEAT_CAPS}};
 if(p.seatCaps!==undefined){for(const t of Object.keys(SEAT_CAPS)){const v=p.seatCaps[t];if(v!==undefined){if(!Number.isInteger(v)||v<0||v>100)errors.push('seatCaps_out_of_config_range');else cfg.seatCaps[t]=v;}}}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,teamBillingDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkTeamBilling(input={}){const g=gate(input);if(g)return g;
 const policy=validateTeamBillingPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const base=baseOf(input);
 if(!isRealText(input.ownerId))return stop('team_owner_required');
 if(input.payerId!==input.ownerId)return stop('team_billing_owner_pays_only');
 if(!Array.isArray(input.memberIds))return stop('member_ids_required');
 const unique=[...new Set(input.memberIds)];
 if(unique.length!==input.memberIds.length)return stop('member_ids_duplicated');
 if(unique.includes(input.ownerId))return stop('owner_not_counted_as_seat');
 const cap=policy.seatCaps[input.tier];
 if(cap===undefined)return stop('tier_invalid');
 if(unique.length>cap)return stop('seat_cap_exceeded',{derived:{seatCount:unique.length,seatCap:cap}});
 if(!Number.isInteger(input.perSeatCents)||input.perSeatCents<0)return stop('per_seat_cents_invalid');
 const derived={seatCount:unique.length,seatCap:cap,totalCents:unique.length*input.perSeatCents};
 return{ok:true,decision:'team_billing_ready_logic_only',derived,...base};}
module.exports={validateTeamBillingPolicy,checkTeamBilling,SEAT_CAPS};

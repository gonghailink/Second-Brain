'use strict';
/** membership_scholarship_check.js — 会员公益助学档判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管学生/非营利/研究者助学折扣：身份须核验、证明须在期、不可重复享、折扣派生应付。
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,scholarshipDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,scholarshipDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

const CATEGORIES=['student','nonprofit','researcher'];
function validateScholarshipPolicy(p={}){const errors=[];
 if(p.unverifiedAllowed)errors.push('scholarship_requires_verification');
 if(p.stackingAllowed)errors.push('scholarship_no_stacking');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={maxDiscountPercent:90,termDays:365};
 if(p.maxDiscountPercent!==undefined){if(!Number.isInteger(p.maxDiscountPercent)||p.maxDiscountPercent<1||p.maxDiscountPercent>100)errors.push('maxDiscountPercent_out_of_config_range');else cfg.maxDiscountPercent=p.maxDiscountPercent;}
 if(p.termDays!==undefined){if(!Number.isInteger(p.termDays)||p.termDays<30||p.termDays>730)errors.push('termDays_out_of_config_range');else cfg.termDays=p.termDays;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,scholarshipDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkScholarship(input={}){const g=gate(input);if(g)return g;
 const policy=validateScholarshipPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const now=parseTime(input.now);if(now===null)return stop('invalid_now');const base=baseOf(input);
 if(input.tier==='free')return{ok:true,decision:'free_no_scholarship_needed_logic_only',derived:{discountCents:0,payableCents:0},...base};
 if(!CATEGORIES.includes(input.category))return stop('scholarship_category_invalid');
 if(input.identityVerified!==true)return stop('scholarship_requires_verified_identity');
 if(!isRealText(input.proofRef))return stop('scholarship_proof_ref_required');
 const proofExpiresAt=parseTime(input.proofExpiresAt);if(proofExpiresAt===null||proofExpiresAt<=now)return stop('scholarship_proof_expired');
 if(input.activeScholarship===true)return stop('scholarship_already_active_no_stacking');
 if(!Number.isInteger(input.priceCents)||input.priceCents<=0)return stop('price_cents_must_be_positive_integer');
 if(!Number.isInteger(input.discountPercent)||input.discountPercent<1||input.discountPercent>policy.maxDiscountPercent)return stop('discount_percent_out_of_range');
 const discountCents=Math.floor(input.priceCents*input.discountPercent/100);
 const derived={discountCents,payableCents:input.priceCents-discountCents,termEndsAt:new Date(now+policy.termDays*24*3600*1000).toISOString()};
 return{ok:true,decision:'scholarship_ready_logic_only',derived,...base};}
module.exports={validateScholarshipPolicy,checkScholarship,CATEGORIES};

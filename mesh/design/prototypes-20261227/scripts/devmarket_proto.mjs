// devmarket_proto.mjs — 开发者市场样机（本地纯逻辑）
// 口径对版仓内 src/lib/dev_market_check.js：只卖开发产品、
// 实体/虚拟人生/金融/医疗/赌博/成人拒、逐国 fail-closed、
// 佣金默认10%灵活配置、price=null、sellable=0。
// 开关表无 developer_market 行 => switchState=pending，不冒充已开通。
export const DEV_CATEGORIES = ['app','skill','data_product','api_service','plugin','template','ai_agent_config'];
export const REJECTED_CATEGORIES = ['physical_goods','virtual_life_goods','financial_product','medical_product','gambling','adult'];
const CRED = ['apiKey','api_key','keyValue','secret','token','password','authorization','bearer'];
const isCountry = v => typeof v==='string' && /^[A-Z]{2}$/.test(v);
function hasCred(o){ if(!o||typeof o!=='object')return null; for(const k of Object.keys(o)){ if(CRED.includes(k))return k; const h=hasCred(o[k]); if(h)return h;} return null; }
export function evaluateListing(input={}, config={}){
  const commission = config.commission ?? 0.10;
  const base = { price:null, sellable:0, charging:false, commission, switchState:'pending' };
  const stop = reason => ({ ok:false, decision:'stop', reason, ...base });
  if (!(commission>=0 && commission<=1)) return stop('commission_invalid');
  if (config.price !== undefined && config.price !== null) return stop('price_must_be_null');
  if (config.sellable) return stop('sellable_locked_zero');
  if (hasCred(input)) return stop('credential_field_rejected');
  if (!DEV_CATEGORIES.includes(input.category))
    return stop(REJECTED_CATEGORIES.includes(input.category)?'category_rejected':'category_unknown');
  if (!input.rightsDeclared || !input.licenseType) return stop('rights_and_license_required');
  if (input.containsPersonalData) return stop('personal_data_rejected');
  const c = input.compliance;
  if (!c || !Array.isArray(c.blockedCountries)) return stop('compliance_config_required');
  if (!isCountry(input.sellerCountry)) return stop('seller_country_required');
  const t = input.targetCountries;
  if (!Array.isArray(t)||!t.length||!t.every(isCountry)) return stop('target_countries_required');
  if (new Set(t).size!==t.length) return stop('duplicate_target_country');
  const blocked=new Set(c.blockedCountries), restricted=c.restrictedCategoriesByCountry||{};
  if (blocked.has(input.sellerCountry)) return { ...stop('seller_country_blocked'), country:input.sellerCountry };
  for(const country of t){
    if (blocked.has(country)) return { ...stop('target_country_blocked'), country };
    if ((restricted[country]||[]).includes(input.category))
      return { ...stop('category_restricted_in_country'), country };
  }
  // 开关缺行：只到待审 intent，不真上架
  return { ok:true, decision:'pending_review_intent', reason:'switch_row_pending',
    checkedCountries:t.slice(), developerShare:+(1-commission).toFixed(4), ...base };
}
function selftest(){
  let pass=0,fail=0; const eq=(n,a,b)=>{ if(a===b)pass++; else {fail++; console.log('FAIL',n,a,b);} };
  const good={category:'skill',rightsDeclared:true,licenseType:'MIT',sellerCountry:'US',
    targetCountries:['US','DE'],compliance:{blockedCountries:[],restrictedCategoriesByCountry:{}}};
  eq('good',evaluateListing(good).decision,'pending_review_intent');
  eq('switchPending',evaluateListing(good).switchState,'pending');
  eq('priceNull',evaluateListing(good).price,null);
  eq('sellable0',evaluateListing(good).sellable,0);
  eq('commission',evaluateListing(good).commission,0.10);
  eq('devShare',evaluateListing(good).developerShare,0.9);
  eq('commissionFlex',evaluateListing(good,{commission:0.15}).developerShare,0.85);
  eq('commissionBad',evaluateListing(good,{commission:2}).reason,'commission_invalid');
  for(const cat of REJECTED_CATEGORIES)
    eq('reject_'+cat,evaluateListing({...good,category:cat}).reason,'category_rejected');
  eq('unknownCat',evaluateListing({...good,category:'food'}).reason,'category_unknown');
  eq('noRights',evaluateListing({...good,rightsDeclared:false}).reason,'rights_and_license_required');
  eq('personal',evaluateListing({...good,containsPersonalData:true}).reason,'personal_data_rejected');
  eq('cred',evaluateListing({...good,meta:{apiKey:'x'}}).reason,'credential_field_rejected');
  eq('noCompliance',evaluateListing({...good,compliance:undefined}).reason,'compliance_config_required');
  eq('blockedTarget',evaluateListing({...good,compliance:{blockedCountries:['DE']}}).reason,'target_country_blocked');
  eq('restricted',evaluateListing({...good,compliance:{blockedCountries:[],restrictedCategoriesByCountry:{DE:['skill']}}}).reason,'category_restricted_in_country');
  eq('dupCountry',evaluateListing({...good,targetCountries:['US','US']}).reason,'duplicate_target_country');
  eq('sellableLock',evaluateListing(good,{sellable:1}).reason,'sellable_locked_zero');
  console.log(`selftest ok pass=${pass} fail=${fail} categories=${DEV_CATEGORIES.length} rejected=${REJECTED_CATEGORIES.length} commission=0.10 sellable=0 price=null`);
  if(fail)process.exit(1);
}
if(process.argv.includes('--selftest'))selftest();
else console.log(JSON.stringify(evaluateListing({category:'app',rightsDeclared:true,licenseType:'MIT',sellerCountry:'US',targetCountries:['US'],compliance:{blockedCountries:[]}})));

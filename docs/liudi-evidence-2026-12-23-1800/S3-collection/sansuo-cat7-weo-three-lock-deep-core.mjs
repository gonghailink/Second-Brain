// S3 采集域打法:三源三角锁挑第7类(人均GDP IMF WEO)做深。章法:融合判真/证据实物/缺口待补。
// 不首抓/不下载/不调API/不付费;只核三腿构成与分母版本咬合,缺腿半锁不冒充完整。
export const CATEGORY={id:7,name:'人均GDP IMF WEO',lock1:'WEO原始表 分国名义+PPP 版本全序',lock2:'世行wb全球段同指标对照',lock3:'用电量vsGDP/税收vs名义GDP物理勾稽'};
const FORBIDDEN=['pass','completeClaim','firstCapture','paid','adopted','productionReady'];
export function evaluateCat7(input={}){
  for(const k of FORBIDDEN) if(input[k]===true||input.claim===k) return {verdict:'fail',reason:'claim_rejected:'+k,sent:false,executed:0,productionReady:false};
  const legs=input.legs||{};
  const check=(leg,need)=>{ if(!leg) return {state:'missing'}; const miss=need.filter(f=>leg[f]==null||leg[f]===''); return miss.length?{state:'incomplete',missing:miss}:{state:'present',source:leg.source,vintage:leg.vintage??null}; };
  const l1=check(legs.official,['source','vintage','referenceYear','coverage']);
  const l2=check(legs.independent,['source','vintage','referenceYear','coverage']);
  const l3=check(legs.trace,['source','referenceYear','formula']);
  // 分母/版本咬合:同参考年、覆盖同为global、分母口径一致、版本差不超1个发布周期(示例待定版)
  let bite={state:'not-judgeable',reasons:[]};
  if(l1.state==='present'&&l2.state==='present'){
    const r=[];
    if(legs.official.referenceYear!==legs.independent.referenceYear) r.push('referenceYear_mismatch');
    if(legs.official.coverage!=='global'||legs.independent.coverage!=='global') r.push('coverage_not_global');
    if(!legs.official.denominator||legs.official.denominator!==legs.independent.denominator) r.push('denominator_mismatch_or_missing');
    if(Math.abs((legs.official.vintageCycle??0)-(legs.independent.vintageCycle??0))>1) r.push('vintage_gap_gt1');
    bite={state:r.length?'divergent':'bitten',reasons:r};
  }
  const present=[l1,l2,l3].filter(x=>x.state==='present').length;
  let verdict,lockLevel;
  if(present===3&&bite.state==='bitten'){verdict='pending';lockLevel='three-lock-capped-pending';}
  else if(present>=2){verdict='pending';lockLevel='half-lock';}
  else if(present===1){verdict='pending';lockLevel='single-source-sample';}
  else {verdict='pending';lockLevel='no-lock';}
  const gaps=[];
  if(l1.state!=='present')gaps.push('锁一WEO原始表:'+l1.state);
  if(l2.state!=='present')gaps.push('锁二世行全球段:'+l2.state);
  if(l3.state!=='present')gaps.push('锁三物理勾稽:'+l3.state);
  if(bite.state!=='bitten')gaps.push('分母版本咬合:'+bite.state+(bite.reasons.length?'('+bite.reasons.join(',')+')':''));
  return {category:CATEGORY,legs:{official:l1,independent:l2,trace:l3},bite,present,verdict,lockLevel,gaps,sent:false,executed:0,productionReady:false,note:'分歧不平均不凑平;完整三锁须三腿齐+咬合,仍封顶pending待指挥官验收'};
}
// 真盘快照(据17cat-sansuo-check-2026-12-13:锁一缺/锁二残段wb中国一条/锁三中国段样本)不编数
export const REAL_SNAPSHOT={legs:{
  official:null,
  independent:{source:'World Bank wb(仅中国一条,残段)',vintage:'待补',referenceYear:null,coverage:'china-only',denominator:null},
  trace:{source:'stats发电量中国段样本',referenceYear:null,formula:'用电量vsGDP(全球段待补)'}
}};

// S3 采集域打法:三源三角锁挑第8类(医疗 WHO/GBD)做深——十七类中唯一未做深类。章法:融合判真/证据实物/缺口待补。
// 互问融合(开工先互问,怎样才最完美;接近完美即停,不死循环):
//  建议A GBD负担恒等(DALY=YLL+YLD,分病种加总=总数):问—恒等成立就证明负担数是真的吗?
//    答—不证明,只抓口径混装与加总造假;年龄标化率与粗率混装直接分歧点名,headline排名不进恒等。
//  建议B 卫生支出结构恒等(政府+自付+预付私人+外部=100%,人均=总支出/人口):问—花钱多等于健康好吗?
//    答—不等于,支出≠效果;本层只判结构份额与分母口径,不判疗效;支出单位冒充负担单位即混装分歧。
//  建议C 年龄结构痕迹(第10类65+占比方向 vs 非传染病负担份额方向,容滞后):问—老龄化必然推高负担吗?
//    答—治疗进步可对冲,所以只判声明滞后窗内方向,反向只点名深挖不证明谁错;覆盖不一致不可判,
//    单国年龄段不冒充全球。
//  融合最好建议:三层各守其界——恒等层(抓负担口径)+结构层(抓支出/分母口径)+方向层(抓痕迹背离);
//    任一层不可判整盘不称咬合,任一层分歧降半锁点名,不平均。合成全咬也只封顶pending。
// 不首抓/不下载/不调未裁API/不付费(GBD涉付费停门外待裁);本件只核构成与咬合判定,headline排名不入湖。
export const CATEGORY={id:8,name:'医疗 WHO/GBD',
  lock1:'WHO观察站分国卫生指标全表+GBD病种负担(DALY/YLL/YLD全序)',
  lock2:'世行健康指标对照+卫生支出结构表(政府/自付/预付私人/外部份额)',
  lock3:'人口年龄结构(第10类65+占比)与病种负担方向勾稽,容滞后'};
// 示例阈值待指挥官定版:恒等相对容差0.001/份额和容差0.1个百分点/版本差≤1周期(合成验证用,非生产阈值)
export const IDENTITY_REL_TOL=0.001, SHARE_SUM_TOL=0.1;
const FORBIDDEN=['pass','completeClaim','firstCapture','paid','adopted','productionReady','downloaded'];
export function evaluateCat8(input={}){
  for(const k of FORBIDDEN) if(input[k]===true||input.claim===k)
    return {verdict:'fail',reason:'claim_rejected:'+k,sent:false,executed:0,productionReady:false};
  const legs=input.legs||{};
  const check=(leg,need)=>{ if(!leg) return {state:'missing'};
    const miss=need.filter(f=>leg[f]==null||leg[f]==='');
    return miss.length?{state:'incomplete',missing:miss}:{state:'present',source:leg.source,vintage:leg.vintage??null}; };
  const l1=check(legs.official,['source','vintage','referenceYear','coverage','unit']);
  const l2=check(legs.independent,['source','vintage','referenceYear','coverage','unit']);
  const l3=check(legs.trace,['source','referenceYear','formula']);
  let bite={state:'not-judgeable',reasons:[],notJudgeable:[],
    layers:{dalyIdentityRelErr:null,causeSumRelErr:null,shareSum:null,perCapitaRecomputed:null,traceDirection:null}};
  if(l1.state==='present'&&l2.state==='present'){
    const r=[],nj=[],o=legs.official,i=legs.independent,tr=legs.trace;
    if(o.referenceYear!==i.referenceYear) r.push('referenceYear_mismatch');
    if(o.coverage!==i.coverage) r.push('coverage_mismatch');
    // 单位分表律:锁一须负担单位,锁二须支出份额单位,混装即分歧(互问A/B融合)
    if(o.unit!=='daly') r.push('lock1_unit_not_daly_mixed_table');
    if(i.unit!=='expenditure-share') r.push('lock2_unit_not_expenditure_share_mixed_table');
    if(Math.abs((o.vintageCycle??0)-(i.vintageCycle??0))>1) r.push('vintage_gap_gt1');
    // 层一 负担恒等:DALY=YLL+YLD;分病种加总=总数;标化口径须声明(互问A融合)
    if(o.daly==null||o.yll==null||o.yld==null||o.daly===0)
      nj.push('daly_identity_not_judgeable');
    else { bite.layers.dalyIdentityRelErr=Math.abs(o.yll+o.yld-o.daly)/o.daly;
      if(bite.layers.dalyIdentityRelErr>IDENTITY_REL_TOL) r.push('daly_identity_broken_yll_yld');
      if(o.rateBasis==null) nj.push('rate_basis_undeclared_age_standardised_vs_crude');
      if(!Array.isArray(o.causeDalys)||o.causeDalys.length===0)
        nj.push('cause_sum_not_judgeable');
      else { const cs=o.causeDalys.reduce((a,b)=>a+b,0);
        bite.layers.causeSumRelErr=Math.abs(cs-o.daly)/o.daly;
        if(bite.layers.causeSumRelErr>IDENTITY_REL_TOL) r.push('cause_dalys_not_sum_to_total'); } }
    // 层二 支出结构恒等:四份额和=100;人均支出分母复算(互问B融合)
    const sh=[i.govShare,i.oopShare,i.prepaidShare,i.externalShare];
    if(sh.some(v=>v==null)) nj.push('expenditure_share_structure_not_judgeable');
    else { bite.layers.shareSum=sh.reduce((a,b)=>a+b,0);
      if(Math.abs(bite.layers.shareSum-100)>SHARE_SUM_TOL) r.push('expenditure_shares_not_sum_100');
      if(i.totalExpenditure==null||i.population==null||i.population===0||i.perCapita==null)
        nj.push('per_capita_denominator_not_judgeable');
      else { bite.layers.perCapitaRecomputed=i.totalExpenditure/i.population;
        if(Math.abs(bite.layers.perCapitaRecomputed-i.perCapita)
           >Math.max(0.01,i.perCapita*IDENTITY_REL_TOL))
          r.push('per_capita_denominator_mismatch'); } }
    // 层三 痕迹方向:年龄结构 vs 负担份额,覆盖须与宣称范围一致,只判同向/反向(互问C融合)
    if(!tr||tr.coverage==null||tr.burdenDirection==null||tr.ageingDirection==null||tr.lagYears==null)
      nj.push('trace_direction_not_judgeable');
    else if(tr.coverage!==o.coverage)
      nj.push('trace_coverage_not_claim_scope_not_judgeable');
    else { bite.layers.traceDirection=(tr.burdenDirection===tr.ageingDirection)?'same':'opposite';
      if(bite.layers.traceDirection==='opposite') r.push('trace_direction_opposite_deep_dive'); }
    bite.reasons=r; bite.notJudgeable=nj;
    bite.state=r.length?'divergent':(nj.length?'not-judgeable':'bitten');
  }
  const present=[l1,l2,l3].filter(x=>x.state==='present').length;
  let lockLevel;
  if(present===3&&bite.state==='bitten') lockLevel='three-lock-capped-pending';
  else if(present>=2) lockLevel='half-lock';
  else if(present===1) lockLevel='single-source-sample';
  else lockLevel='no-lock';
  const gaps=[];
  if(l1.state!=='present')gaps.push('锁一WHO/GBD原始表:'+l1.state+(l1.missing?'缺'+l1.missing.join('/'):''));
  if(l2.state!=='present')gaps.push('锁二世行健康/支出结构表:'+l2.state+(l2.missing?'缺'+l2.missing.join('/'):''));
  if(l3.state!=='present')gaps.push('锁三年龄结构痕迹:'+l3.state+(l3.missing?'缺'+l3.missing.join('/'):''));
  if(bite.state!=='bitten')gaps.push('三层咬合:'+bite.state
    +(bite.reasons.length?'分歧('+bite.reasons.join(',')+')':'')
    +(bite.notJudgeable.length?'不可判('+bite.notJudgeable.join(',')+')':''));
  return {category:CATEGORY,legs:{official:l1,independent:l2,trace:l3},bite,present,
    verdict:'pending',lockLevel,gaps,sent:false,executed:0,productionReady:false,
    note:'headline排名不入湖;恒等成立不证明真;支出≠效果;年龄痕迹只判方向;分歧不平均;完整三锁须三腿齐+三层咬合,仍封顶pending待指挥官验收'};
}
// 真盘快照(据17cat-sansuo-check-2026-12-13第8类:部分,wb预期寿命一条残段;锁一缺/锁二残段/锁三待第10类)不编数
export const REAL_SNAPSHOT={legs:{
  official:null,
  independent:{source:'wb预期寿命一条(残段,非支出结构全表)',vintage:null,referenceYear:null,coverage:null,unit:null},
  trace:null
}};

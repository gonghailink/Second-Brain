// S3 采集域打法:三源三角锁挑第9类(教育 UIS/PISA)做深。章法:融合判真/证据实物/缺口待补。
// 互问融合(开工先互问,怎样才最完美;接近完美即停,不死循环):
//  建议A 只看UIS数量(入学/完成/识字):问—毛入学率能超100%(超龄/复读),拿100%封顶判会不会假分歧?
//    净入学率超100%又是不是真不可能?答—毛率超100只点名不判错;净率超100是分母/分子口径破,判分歧。
//    率必须能由分子/分母复算,分母缺失不可判不垫数。
//  建议B 只看PISA质量分:问—三领域分平均成一个总分行吗?均分能由等级分布复算吗?
//    答—不行。数学/阅读/科学分开三表,未声明权重平均即口径混装;等级占比只判和=100%恒等,
//    均分无量尺锚点不可复算,不假装咬合。数量面×质量面双锁才判教育势能(对表既定律)。
//  建议C 专利痕迹即时对照:问—教育产出滞后多年,当年专利反向能判教育假吗?
//    答—不能。只在声明滞后窗(示例5-15年)内判方向;滞后未声明/窗外不可判;反向只点名深挖不平均。
//    另:PISA三年一轮与UIS年频参考年天然错位,须声明对齐窗,窗内不判错位,未声明不可判。
//  融合最好建议:数量恒等层(抓分母口径)+质量分布层(抓混装/占比)+滞后方向层(抓痕迹背离)各守其界;
//    任一层不可判整盘不称咬合,任一层分歧降半锁点名。合成全咬也只封顶pending。
// 不首抓/不下载/不调API/不付费;本件只核构成与咬合判定,单榜不入湖,EdStats不重复收待裁。
export const CATEGORY={id:9,name:'教育 UIS/PISA',
  lock1:'UIS原始表 入学/完成/识字率全序(数量面)',
  lock2:'PISA分领域得分+等级分布(质量面,EdStats不重复收待裁)',
  lock3:'创新专利(第15类)人力资本滞后勾稽痕迹'};
export const RATE_TOL_PP=0.5, SHARE_TOL_PP=0.5, LAG_MIN=5, LAG_MAX=15; // 示例待指挥官定版
const FORBIDDEN=['pass','completeClaim','firstCapture','paid','adopted','productionReady','downloaded'];
export function evaluateCat9(input={}){
  for(const k of FORBIDDEN) if(input[k]===true||input.claim===k)
    return {verdict:'fail',reason:'claim_rejected:'+k,sent:false,executed:0,productionReady:false};
  const legs=input.legs||{};
  const check=(leg,need)=>{ if(!leg) return {state:'missing'};
    const miss=need.filter(f=>leg[f]==null||leg[f]==='');
    return miss.length?{state:'incomplete',missing:miss}:{state:'present',source:leg.source,vintage:leg.vintage??null}; };
  const l1=check(legs.official,['source','vintage','referenceYear','coverage','unit']);
  const l2=check(legs.independent,['source','vintage','referenceYear','coverage','unit']);
  const l3=check(legs.trace,['source','referenceYear','formula']);
  let bite={state:'not-judgeable',reasons:[],notJudgeable:[],notes:[],
    layers:{grossRateRecomputed:null,netRateRecomputed:null,shareSums:{},traceDirection:null}};
  if(l1.state==='present'&&l2.state==='present'){
    const r=[],nj=[],notes=[],o=legs.official,i=legs.independent,tr=legs.trace;
    if(o.coverage!==i.coverage) r.push('coverage_mismatch');
    if(o.unit!=='rate') r.push('lock1_unit_not_rate_quantity_table');
    if(i.unit!=='score') r.push('lock2_unit_not_score_quality_table');
    if(Math.abs((o.vintageCycle??0)-(i.vintageCycle??0))>1) r.push('vintage_gap_gt1');
    // 年频错位:UIS年频×PISA三年轮,声明对齐窗内不判错(互问C融合)
    const yearGap=Math.abs(o.referenceYear-i.referenceYear);
    if(yearGap>0){ if(o.alignmentWindowYears==null) nj.push('year_alignment_window_undeclared');
      else if(yearGap>o.alignmentWindowYears) r.push('referenceYear_gap_beyond_alignment_window');
      else notes.push('year_gap_within_declared_alignment_window'); }
    // 层一 数量恒等:毛/净入学率分子分母复算;毛>100点名不判,净>100判口径破(互问A融合)
    const rate=(num,den,claimed,label)=>{
      if(num==null||den==null||den===0||claimed==null){ nj.push(label+'_not_judgeable_denominator_missing'); return null; }
      const v=num/den*100;
      if(Math.abs(v-claimed)>RATE_TOL_PP) r.push(label+'_not_recomputable');
      return v; };
    bite.layers.grossRateRecomputed=rate(o.enrolledGross,o.schoolAgePop,o.grossRate,'gross_enrollment');
    if(bite.layers.grossRateRecomputed!=null&&bite.layers.grossRateRecomputed>100)
      notes.push('gross_rate_over_100_overage_repeaters_not_error');
    bite.layers.netRateRecomputed=rate(o.enrolledNet,o.schoolAgePop,o.netRate,'net_enrollment');
    if(o.netRate!=null&&o.netRate>100+RATE_TOL_PP) r.push('net_rate_over_100_impossible_denominator_broken');
    if(o.literacyRate==null) nj.push('literacy_not_judgeable');
    else if(o.literacyRate<0||o.literacyRate>100) r.push('literacy_rate_out_of_bounds');
    // 层二 质量分布:三领域分开,等级占比和=100;未声明权重平均=混装(互问B融合)
    for(const d of ['math','reading','science']){
      const dom=i[d];
      if(!dom||dom.mean==null||!Array.isArray(dom.levelShares)||dom.levelShares.length===0){
        nj.push(d+'_quality_not_judgeable'); continue; }
      const s=dom.levelShares.reduce((a,b)=>a+b,0);
      bite.layers.shareSums[d]=s;
      if(Math.abs(s-100)>SHARE_TOL_PP) r.push(d+'_level_shares_not_sum_100');
      if(dom.levelShares.some(v=>v<0||v>100)) r.push(d+'_level_share_out_of_bounds');
    }
    if(i.compositeMean!=null&&!Array.isArray(i.compositeWeights))
      r.push('composite_mean_without_declared_weights_mixed_table');
    // 层三 滞后方向:声明滞后窗内才判方向(互问C融合)
    if(!tr||tr.coverage==null||tr.educationDirection==null||tr.patentDirection==null||tr.lagYears==null)
      nj.push('trace_lag_direction_not_judgeable');
    else if(tr.coverage!==o.coverage) nj.push('trace_coverage_not_claim_scope_not_judgeable');
    else if(tr.lagYears<LAG_MIN||tr.lagYears>LAG_MAX) nj.push('trace_lag_outside_declared_window_not_judgeable');
    else { bite.layers.traceDirection=(tr.educationDirection===tr.patentDirection)?'same':'opposite';
      if(bite.layers.traceDirection==='opposite') r.push('trace_direction_opposite_deep_dive'); }
    bite.reasons=r; bite.notJudgeable=nj; bite.notes=notes;
    bite.state=r.length?'divergent':(nj.length?'not-judgeable':'bitten');
  }
  const present=[l1,l2,l3].filter(x=>x.state==='present').length;
  let lockLevel;
  if(present===3&&bite.state==='bitten') lockLevel='three-lock-capped-pending';
  else if(present>=2) lockLevel='half-lock';
  else if(present===1) lockLevel='single-source-sample';
  else lockLevel='no-lock';
  const gaps=[];
  if(l1.state!=='present')gaps.push('锁一UIS原始表:'+l1.state+(l1.missing?'缺'+l1.missing.join('/'):''));
  if(l2.state!=='present')gaps.push('锁二PISA质量面:'+l2.state+(l2.missing?'缺'+l2.missing.join('/'):''));
  if(l3.state!=='present')gaps.push('锁三专利滞后痕迹:'+l3.state+(l3.missing?'缺'+l3.missing.join('/'):''));
  if(bite.state!=='bitten')gaps.push('三层咬合:'+bite.state
    +(bite.reasons.length?'分歧('+bite.reasons.join(',')+')':'')
    +(bite.notJudgeable.length?'不可判('+bite.notJudgeable.join(',')+')':''));
  return {category:CATEGORY,legs:{official:l1,independent:l2,trace:l3},bite,present,
    verdict:'pending',lockLevel,gaps,sent:false,executed:0,productionReady:false,
    note:'数量面×质量面双锁才判教育势能;毛率超100不判错净率超100判口径破;三领域不未声明权重平均;专利只作滞后方向痕迹;分歧不平均;完整三锁仍封顶pending待指挥官验收'};
}
// 真盘快照(据17cat-sansuo-check-2026-12-13第9类:三锁全缺,先裁主源)不编数
export const REAL_SNAPSHOT={legs:{official:null,independent:null,trace:null}};

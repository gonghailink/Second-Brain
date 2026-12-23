// S3 采集域打法:三源三角锁挑第6类(自由度 Freedom House)做深。章法:融合判真/证据实物/缺口待补。
// 互问融合(开工先互问,怎样才最完美;接近完美即停,不死循环):
//  建议A 总分复算(政治权利40+公民自由60=总分100,档位按声明界):问—去标签转载分能收吗?档位界年年变拿旧界套?
//    答—不能。对表既定律:全程带「美方视角」标签,去标签即拒;档位只按声明界判,界未声明不可判,不拿旧界套新分。
//  建议B WGI六维对照:问—两家方法论不同,分数能等量换算/取平均吗?
//    答—不能。只判方向与带宽:映射带声明才咬,未声明不可判;分歧即研判素材点名,不平均不凑平(与第17类同批口径)。
//  建议C 制度事件痕迹:问—政策事件当年就该反映到分上吗?中国段样本能咬全球吗?
//    答—不能。只判声明滞后窗内方向同向/反向;覆盖与宣称范围不一致不可判,中国段不冒充全球;反向点名深挖不证明谁错。
//  融合最好建议:三层各守其界——复算层(抓总分/标签造假)+对照层(抓口径漂移)+方向层(抓痕迹背离);
//    任一层不可判整盘不称咬合,任一层分歧降半锁点名。合成全咬也只封顶pending。
// 不首抓/不下载/不调API/不付费;本件只核构成与咬合判定,去标签分永不收。
export const CATEGORY={id:6,name:'自由度 Freedom House',
  lock1:'Freedom House原版表 总分+政治权利/公民自由分项全序,全程带美方视角标签',
  lock2:'第17类WGI六维对照落格(对照对同批施工)',
  lock3:'制度痕迹政策事件流面(gov_policy/ndrc为中国段样本,全球段待补)'};
// 示例阈值待指挥官定版:复算容差0.01分/对照带宽示例/版本差≤1周期(合成验证用,非生产阈值)
export const RECOMPUTE_TOL=0.01;
const FORBIDDEN=['pass','completeClaim','firstCapture','paid','adopted','productionReady','downloaded'];
export function evaluateCat6(input={}){
  for(const k of FORBIDDEN) if(input[k]===true||input.claim===k)
    return {verdict:'fail',reason:'claim_rejected:'+k,sent:false,executed:0,productionReady:false};
  const legs=input.legs||{};
  const check=(leg,need)=>{ if(!leg) return {state:'missing'};
    const miss=need.filter(f=>leg[f]==null||leg[f]==='');
    return miss.length?{state:'incomplete',missing:miss}:{state:'present',source:leg.source,vintage:leg.vintage??null}; };
  const l1=check(legs.official,['source','vintage','referenceYear','coverage','unit','perspectiveLabel']);
  const l2=check(legs.independent,['source','vintage','referenceYear','coverage','unit']);
  const l3=check(legs.trace,['source','referenceYear','formula']);
  let bite={state:'not-judgeable',reasons:[],notJudgeable:[],
    layers:{recomputedTotal:null,statusByDeclaredBounds:null,wgiBandGap:null,traceDirection:null}};
  if(l1.state==='present'&&l2.state==='present'){
    const r=[],nj=[],o=legs.official,i=legs.independent,tr=legs.trace;
    if(o.referenceYear!==i.referenceYear) r.push('referenceYear_mismatch');
    if(o.coverage!==i.coverage) r.push('coverage_mismatch');
    if(o.unit!=='score100') r.push('lock1_unit_not_score100');
    if(i.unit!=='wgi-estimate') r.push('lock2_unit_not_wgi_estimate_mixed_table');
    if(Math.abs((o.vintageCycle??0)-(i.vintageCycle??0))>1) r.push('vintage_gap_gt1');
    // 标签律:美方视角标签缺失/被去掉即分歧(互问A融合,对表既定律)
    if(o.perspectiveLabel!=='美方视角') r.push('perspective_label_missing_or_stripped');
    // 层一 总分复算:PR(≤40)+CL(≤60)=总分;档位只按声明界(互问A融合)
    if(o.politicalRights==null||o.civilLiberties==null||o.claimedTotal==null)
      nj.push('total_recompute_not_judgeable');
    else {
      if(o.politicalRights<0||o.politicalRights>40) r.push('political_rights_out_of_40');
      if(o.civilLiberties<0||o.civilLiberties>60) r.push('civil_liberties_out_of_60');
      bite.layers.recomputedTotal=o.politicalRights+o.civilLiberties;
      if(Math.abs(bite.layers.recomputedTotal-o.claimedTotal)>RECOMPUTE_TOL)
        r.push('claimed_total_not_recomputable');
      if(!o.statusBounds||o.statusBounds.freeMin==null||o.statusBounds.partlyMin==null||o.claimedStatus==null)
        nj.push('status_bounds_undeclared_not_judgeable');
      else {
        bite.layers.statusByDeclaredBounds=
          o.claimedTotal>=o.statusBounds.freeMin?'free':
          o.claimedTotal>=o.statusBounds.partlyMin?'partly-free':'not-free';
        if(bite.layers.statusByDeclaredBounds!==o.claimedStatus)
          r.push('claimed_status_not_by_declared_bounds');
      }
    }
    // 层二 WGI对照:映射带声明才咬,不等量换算不平均(互问B融合)
    if(i.wgiMean==null||i.declaredBand==null||i.declaredBand.low==null||i.declaredBand.high==null||o.claimedTotal==null)
      nj.push('wgi_band_mapping_undeclared_not_judgeable');
    else {
      // 声明带是该总分对应的WGI均值预期带;带外即分歧点名,不判谁错
      bite.layers.wgiBandGap=i.wgiMean<i.declaredBand.low?i.declaredBand.low-i.wgiMean:
        i.wgiMean>i.declaredBand.high?i.wgiMean-i.declaredBand.high:0;
      if(bite.layers.wgiBandGap>0) r.push('wgi_outside_declared_band_divergence_material');
      if(i.averagedWithFreedomHouse===true) r.push('cross_method_averaging_forbidden');
    }
    // 层三 痕迹方向:覆盖须与宣称范围一致,滞后窗声明才判(互问C融合)
    if(!tr||tr.coverage==null||tr.scoreDirection==null||tr.traceDirection==null||tr.lagYears==null)
      nj.push('trace_direction_not_judgeable');
    else if(tr.coverage!==o.coverage)
      nj.push('trace_coverage_not_claim_scope_not_judgeable');
    else { bite.layers.traceDirection=(tr.scoreDirection===tr.traceDirection)?'same':'opposite';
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
  if(l1.state!=='present')gaps.push('锁一Freedom House原版表:'+l1.state+(l1.missing?'缺'+l1.missing.join('/'):''));
  if(l2.state!=='present')gaps.push('锁二WGI六维对照:'+l2.state+(l2.missing?'缺'+l2.missing.join('/'):''));
  if(l3.state!=='present')gaps.push('锁三制度事件痕迹:'+l3.state+(l3.missing?'缺'+l3.missing.join('/'):''));
  if(bite.state!=='bitten')gaps.push('三层咬合:'+bite.state
    +(bite.reasons.length?'分歧('+bite.reasons.join(',')+')':'')
    +(bite.notJudgeable.length?'不可判('+bite.notJudgeable.join(',')+')':''));
  return {category:CATEGORY,legs:{official:l1,independent:l2,trace:l3},bite,present,
    verdict:'pending',lockLevel,gaps,sent:false,executed:0,productionReady:false,
    note:'全程带美方视角标签,去标签分永不收;两家方法论不同不换算不平均,分歧即研判素材;中国段痕迹不冒充全球;完整三锁须三腿齐+三层咬合,仍封顶pending待指挥官验收'};
}
// 真盘快照(据17cat-sansuo-check-2026-12-13第6类:三锁全缺,gov_policy/ndrc为中国段样本)不编数
export const REAL_SNAPSHOT={legs:{
  official:null,
  independent:null,
  trace:{source:'gov_policy/ndrc政策事件流(现役,中国段样本非全球覆盖)',referenceYear:null,formula:'滞后窗方向对照(全球段待补)'}
}};

// S3 采集域打法:三源三角锁挑第5类(幸福 WHR)做深。章法:融合判真/证据实物/缺口待补。
// 互问融合(开工先互问,怎样才最完美;接近完美即停,不死循环):
//  建议A 总分 vs 六因子复算:问—六因子和等于幸福总分吗?答—不等,WHR总分=六因子贡献+
//    dystopia基准与残差;残差未声明就拿因子和冒充总分是假恒等。所以只在残差项被声明时
//    复算,未声明不可判;排名是序数不进恒等。
//  建议B 六因子与第7/8/17类对照(人均GDP/医疗/治理):问—因子贡献能等量换人均GDP吗?
//    答—不能,贡献是回归分解不是原指标。所以只判方向:人均GDP因子变化方向与人均GDP
//    变化方向同/反,反向点名深挖不判谁错;对照年与参考年错位不可判。
//  建议C 迁移行为痕迹:问—幸福分涨就该净流入吗?答—迁移有选择性与滞后,不是证明。
//    所以只判声明滞后窗内方向,覆盖与宣称范围不一致不可判,城市样本冒充国家分歧点名。
//  融合最好建议:三层各守其界——复算层(抓总分造假)+方向对照层(抓因子口径)+痕迹层
//    (抓行为背离);任一层不可判整盘不称咬合,任一层分歧降半锁点名。合成全咬也只封顶pending。
// 不首抓/不下载/不调API/不付费;解释因子不单读,幸福单榜不入湖。
export const CATEGORY={id:5,name:'幸福 WHR',
  lock1:'WHR原表 分国得分+六项解释因子+残差项全序',
  lock2:'六因子与第7/8/17类(人均GDP/医疗/治理)分项方向对照',
  lock3:'迁移方向行为痕迹(第3类)与幸福分变化滞后窗勾稽'};
// 示例阈值待指挥官定版:复算容差0.01分/版本差≤1周期(合成验证用,非生产阈值)
export const RECOMPUTE_TOL=0.01;
const FORBIDDEN=['pass','completeClaim','firstCapture','paid','adopted','productionReady','downloaded'];
export function evaluateCat5(input={}){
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
    layers:{recomputedScore:null,factorCount:null,gdpFactorDirection:null,traceDirection:null}};
  if(l1.state==='present'&&l2.state==='present'){
    const r=[],nj=[],o=legs.official,i=legs.independent,tr=legs.trace;
    if(o.referenceYear!==i.referenceYear) r.push('referenceYear_mismatch');
    if(o.coverage!==i.coverage) r.push('coverage_mismatch');
    if(o.unit!=='score') r.push('lock1_unit_not_score');
    if(i.unit!=='direction') r.push('lock2_unit_not_direction_factor_masquerade');
    if(Math.abs((o.vintageCycle??0)-(i.vintageCycle??0))>1) r.push('vintage_gap_gt1');
    // 层一 总分复算:六因子+残差项 vs 宣称总分(互问A融合);残差未声明不可判
    if(o.claimedScore==null||!Array.isArray(o.factors)||o.factors.length!==6)
      nj.push('score_recompute_not_judgeable_six_factors_incomplete');
    else { bite.layers.factorCount=o.factors.length;
      if(o.residual==null) nj.push('residual_undeclared_factor_sum_not_score');
      else { bite.layers.recomputedScore=o.factors.reduce((a,b)=>a+b,0)+o.residual;
        if(Math.abs(bite.layers.recomputedScore-o.claimedScore)>RECOMPUTE_TOL)
          r.push('claimed_score_not_recomputable'); } }
    // 层二 因子方向对照:人均GDP因子方向 vs 人均GDP方向(互问B融合),只判方向不判等量
    if(i.gdpFactorDirection==null||i.gdpPerCapitaDirection==null)
      nj.push('factor_direction_not_judgeable');
    else { bite.layers.gdpFactorDirection=
        (i.gdpFactorDirection===i.gdpPerCapitaDirection)?'same':'opposite';
      if(bite.layers.gdpFactorDirection==='opposite')
        r.push('gdp_factor_direction_opposite_deep_dive'); }
    // 层三 迁移痕迹:覆盖须与宣称范围一致,滞后窗声明,只判方向(互问C融合)
    if(!tr||tr.coverage==null||tr.scoreDirection==null||tr.migrationDirection==null||tr.lagYears==null)
      nj.push('trace_direction_not_judgeable');
    else if(tr.coverage!==o.coverage)
      nj.push('trace_coverage_not_claim_scope_not_judgeable');
    else { bite.layers.traceDirection=(tr.scoreDirection===tr.migrationDirection)?'same':'opposite';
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
  if(l1.state!=='present')gaps.push('锁一WHR原表:'+l1.state+(l1.missing?'缺'+l1.missing.join('/'):''));
  if(l2.state!=='present')gaps.push('锁二六因子对照:'+l2.state+(l2.missing?'缺'+l2.missing.join('/'):''));
  if(l3.state!=='present')gaps.push('锁三迁移痕迹:'+l3.state+(l3.missing?'缺'+l3.missing.join('/'):''));
  if(bite.state!=='bitten')gaps.push('三层咬合:'+bite.state
    +(bite.reasons.length?'分歧('+bite.reasons.join(',')+')':'')
    +(bite.notJudgeable.length?'不可判('+bite.notJudgeable.join(',')+')':''));
  return {category:CATEGORY,legs:{official:l1,independent:l2,trace:l3},bite,present,
    verdict:'pending',lockLevel,gaps,sent:false,executed:0,productionReady:false,
    note:'解释因子不单读;六因子和≠总分(残差须声明);因子贡献≠原指标只判方向;迁移痕迹只判方向不证明;分歧不平均;完整三锁须三腿齐+三层咬合,仍封顶pending待指挥官验收'};
}
// 真盘快照(据17cat-sansuo-check-2026-12-13第5类:三锁全缺)不编数
export const REAL_SNAPSHOT={legs:{official:null,independent:null,trace:null}};

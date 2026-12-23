// S3 采集域打法:三源三角锁挑第4类(宜居 EIU/Mercer)做深。章法:融合判真/证据实物/缺口待补。
// 互问融合(开工先互问,怎样才最完美;接近完美即停,不死循环):
//  建议A EIU总分 vs 五类分项复算:问—权重与归一化各版不同,拿旧权重套新总分会不会假分歧?排名能当得分判吗?
//    答—会。所以只在权重被声明时按声明权重复算、容差内才咬;权重未声明不可判;排名是序数不进恒等。
//  建议B Mercer同城双分对照:问—两家量表/样本城不同,硬换算成同分是不是假精确?只比排名行吗?
//    答—是假精确。所以只在同城双分且各自量表已声明归一(0-100)时判差带,差超带点名分歧不平均;
//    无同城样本不可判;排名差只作信号记录不进判定(样本集不同排名不可比)。
//  建议C 迁移痕迹反验(Henley城市净流入):问—富人迁往≠宜居(税制/签证驱动),能反证宜居分吗?
//    答—不能反证。所以只判声明滞后窗内方向同向/反向,反向点名深挖不证明谁错;
//    痕迹城市与宣称城市不一致不可判,不拿国家面冒充城市面。
//  融合最好建议:三层各守其界——复算层(抓总分造假)+双分差带层(抓单榜口径)+方向层(抓痕迹背离);
//    任一层不可判整盘不称咬合,任一层分歧降半锁点名,分歧不平均。合成全咬也只封顶pending。
// 不首抓/不下载/不调API/不付费(原版付费墙先核);本件只核构成与咬合判定,单榜不下结论不入湖。
export const CATEGORY={id:4,name:'宜居 EIU/Mercer',
  lock1:'EIU/Mercer原版表 分城总分+五类分项全序',
  lock2:'两家互为对照 同城双分并列落格(分歧即信号)',
  lock3:'迁移痕迹反验 Henley城市净流入向(有则收)'};
// 示例阈值待指挥官定版:复算容差0.05分/双分差带10分/版本差≤1周期(合成验证用,非生产阈值)
export const RECOMPUTE_TOL=0.05, DUAL_GAP_BAND=10;
const FORBIDDEN=['pass','completeClaim','firstCapture','paid','adopted','productionReady','downloaded'];
export function evaluateCat4(input={}){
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
    layers:{recomputedScore:null,dualGap:null,rankGapSignal:null,traceDirection:null}};
  if(l1.state==='present'&&l2.state==='present'){
    const r=[],nj=[],o=legs.official,i=legs.independent,tr=legs.trace;
    if(o.referenceYear!==i.referenceYear) r.push('referenceYear_mismatch');
    if(o.coverage!==i.coverage) r.push('coverage_mismatch');
    // 单位律:两家须各自声明0-100归一分,未归一硬比即口径混装(互问B融合)
    if(o.unit!=='score100') r.push('lock1_unit_not_score100');
    if(i.unit!=='score100') r.push('lock2_unit_not_score100_unrescaled');
    if(Math.abs((o.vintageCycle??0)-(i.vintageCycle??0))>1) r.push('vintage_gap_gt1');
    // 层一 总分复算:声明权重下 Σw·五类分项 vs 宣称总分(互问A融合);排名不进恒等
    if(o.claimedScore==null||!Array.isArray(o.subscores)||!Array.isArray(o.weights)
       ||o.subscores.length!==o.weights.length||o.subscores.length!==5)
      nj.push('score_recompute_not_judgeable_weights_or_five_subscores_undeclared');
    else { const wsum=o.weights.reduce((a,b)=>a+b,0);
      if(Math.abs(wsum-1)>0.001) r.push('weights_not_sum_to_one');
      bite.layers.recomputedScore=o.subscores.reduce((a,p,idx)=>a+p*o.weights[idx],0);
      if(Math.abs(bite.layers.recomputedScore-o.claimedScore)>RECOMPUTE_TOL)
        r.push('claimed_score_not_recomputable'); }
    // 层二 同城双分差带:同城+双分齐才判,差超带分歧不平均(互问B融合)
    if(!o.city||!i.city||o.city!==i.city||o.claimedScore==null||i.claimedScore==null)
      nj.push('dual_score_not_judgeable_no_same_city_pair');
    else { bite.layers.dualGap=Math.abs(o.claimedScore-i.claimedScore);
      if(o.rank!=null&&i.rank!=null) bite.layers.rankGapSignal=Math.abs(o.rank-i.rank);
      if(bite.layers.dualGap>DUAL_GAP_BAND) r.push('dual_score_gap_beyond_band'); }
    // 层三 迁移痕迹方向:城市须一致,只判同向/反向容滞后(互问C融合)
    if(!tr||tr.city==null||tr.livabilityDirection==null||tr.migrationDirection==null||tr.lagYears==null)
      nj.push('trace_direction_not_judgeable');
    else if(tr.city!==o.city)
      nj.push('trace_city_not_claim_city_not_judgeable');
    else { bite.layers.traceDirection=(tr.livabilityDirection===tr.migrationDirection)?'same':'opposite';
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
  if(l1.state!=='present')gaps.push('锁一EIU/Mercer原版表:'+l1.state+(l1.missing?'缺'+l1.missing.join('/'):'')); 
  if(l2.state!=='present')gaps.push('锁二两家同城双分对照:'+l2.state+(l2.missing?'缺'+l2.missing.join('/'):'')); 
  if(l3.state!=='present')gaps.push('锁三Henley城市迁移痕迹:'+l3.state+(l3.missing?'缺'+l3.missing.join('/'):'')); 
  if(bite.state!=='bitten')gaps.push('三层咬合:'+bite.state
    +(bite.reasons.length?'分歧('+bite.reasons.join(',')+')':'')
    +(bite.notJudgeable.length?'不可判('+bite.notJudgeable.join(',')+')':''));
  return {category:CATEGORY,legs:{official:l1,independent:l2,trace:l3},bite,present,
    verdict:'pending',lockLevel,gaps,sent:false,executed:0,productionReady:false,
    note:'单榜不下结论不入湖;排名序数不进恒等;双分差不平均;富人迁移≠宜居只判方向;完整三锁须三腿齐+三层咬合,仍封顶pending待指挥官验收'};
}
// 真盘快照(据17cat-sansuo-check-2026-12-13第4类:三锁全缺,原版付费墙先核)不编数
export const REAL_SNAPSHOT={legs:{
  official:null,
  independent:null,
  trace:null
}};

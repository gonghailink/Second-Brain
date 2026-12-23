// S3 采集域打法:三源三角锁挑第15类(创新专利 WIPO)做深。章法:融合判真/证据实物/缺口待补。
// 互问融合(开工先互问,怎样才最完美;接近完美即停,不死循环):
//  建议A GII总分 vs 支柱复算:问—权重与归一化年年变,拿旧权重套新总分会不会假分歧?排名能不能当得分判?
//    答—会。所以只在权重被声明时按声明权重复算、容差内才咬;权重未声明不可判;排名是序数不进恒等。
//  建议B 专利申请恒等(居民+境外=总数,每百万人=总数/人口):问—申请多等于创新强吗?和GII混一张表行吗?
//    答—不等于,申请≠授权≠质量;本层只判计数恒等与分母口径,不判质量;专利计数与GII得分分开两表,
//    单位混装(计数冒充得分/得分冒充计数)直接分歧点名,防口径混装(对表既定律)。
//  建议C SEC申报痕迹:问—资本活跃不等于专利,SEC只有美国面,能咬全球创新吗?
//    答—不能。所以只判声明滞后窗内方向是否同向;痕迹覆盖与宣称范围不一致即不可判,不冒充全球;
//    反向只点名深挖,不证明谁错,不平均。
//  融合最好建议:三层各守其界——复算层(抓总分造假)+恒等层(抓计数/分母口径)+方向层(抓痕迹背离);
//    任一层不可判整盘不称咬合,任一层分歧降半锁点名。合成全咬也只封顶pending。
// 不首抓/不下载/不调API/不付费;本件只核构成与咬合判定,总分单榜不入湖。
export const CATEGORY={id:15,name:'创新专利 WIPO',
  lock1:'WIPO GII原始表 总分+支柱/分项+专利申请量全序',
  lock2:'专利申请量与GII分开两表互验(防口径混装)',
  lock3:'sec申报行为计数(现役)只作资本活跃痕迹,不冒充专利'};
// 示例阈值待指挥官定版:复算容差0.05分/恒等相对容差0.001/版本差≤1周期(合成验证用,非生产阈值)
export const RECOMPUTE_TOL=0.05, IDENTITY_REL_TOL=0.001;
const FORBIDDEN=['pass','completeClaim','firstCapture','paid','adopted','productionReady','downloaded'];
export function evaluateCat15(input={}){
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
    layers:{recomputedScore:null,patentIdentityRelErr:null,perMillionRecomputed:null,traceDirection:null}};
  if(l1.state==='present'&&l2.state==='present'){
    const r=[],nj=[],o=legs.official,i=legs.independent,tr=legs.trace;
    if(o.referenceYear!==i.referenceYear) r.push('referenceYear_mismatch');
    if(o.coverage!==i.coverage) r.push('coverage_mismatch');
    // 单位分表律:锁一须得分单位,锁二须计数单位,混装即分歧(互问B融合)
    if(o.unit!=='score') r.push('lock1_unit_not_score_mixed_table');
    if(i.unit!=='count') r.push('lock2_unit_not_count_mixed_table');
    if(Math.abs((o.vintageCycle??0)-(i.vintageCycle??0))>1) r.push('vintage_gap_gt1');
    // 层一 总分复算:声明权重下 Σw·pillar vs 宣称总分(互问A融合);排名不进恒等
    if(o.claimedScore==null||!Array.isArray(o.pillars)||!Array.isArray(o.weights)
       ||o.pillars.length!==o.weights.length||o.pillars.length===0)
      nj.push('score_recompute_not_judgeable_weights_undeclared');
    else { const wsum=o.weights.reduce((a,b)=>a+b,0);
      if(Math.abs(wsum-1)>IDENTITY_REL_TOL) r.push('weights_not_sum_to_one');
      bite.layers.recomputedScore=o.pillars.reduce((a,p,idx)=>a+p*o.weights[idx],0);
      if(Math.abs(bite.layers.recomputedScore-o.claimedScore)>RECOMPUTE_TOL)
        r.push('claimed_score_not_recomputable'); }
    // 层二 专利恒等:居民+境外=总数;每百万人分母复算(互问B融合)
    if(i.resident==null||i.abroad==null||i.total==null||i.total===0)
      nj.push('patent_identity_not_judgeable');
    else { bite.layers.patentIdentityRelErr=Math.abs(i.resident+i.abroad-i.total)/i.total;
      if(bite.layers.patentIdentityRelErr>IDENTITY_REL_TOL) r.push('patent_identity_broken');
      if(i.population==null||i.population===0||i.perMillion==null)
        nj.push('per_million_denominator_not_judgeable');
      else { bite.layers.perMillionRecomputed=i.total/i.population*1e6;
        if(Math.abs(bite.layers.perMillionRecomputed-i.perMillion)
           >Math.max(0.01,i.perMillion*IDENTITY_REL_TOL))
          r.push('per_million_denominator_mismatch'); } }
    // 层三 痕迹方向:覆盖须与宣称范围一致,只判同向/反向(互问C融合)
    if(!tr||tr.coverage==null||tr.patentDirection==null||tr.traceDirection==null||tr.lagYears==null)
      nj.push('trace_direction_not_judgeable');
    else if(tr.coverage!==o.coverage)
      nj.push('trace_coverage_not_claim_scope_not_judgeable');
    else { bite.layers.traceDirection=(tr.patentDirection===tr.traceDirection)?'same':'opposite';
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
  if(l1.state!=='present')gaps.push('锁一WIPO GII原始表:'+l1.state+(l1.missing?'缺'+l1.missing.join('/'):''));
  if(l2.state!=='present')gaps.push('锁二专利计数分表:'+l2.state+(l2.missing?'缺'+l2.missing.join('/'):''));
  if(l3.state!=='present')gaps.push('锁三SEC申报痕迹:'+l3.state+(l3.missing?'缺'+l3.missing.join('/'):''));
  if(bite.state!=='bitten')gaps.push('三层咬合:'+bite.state
    +(bite.reasons.length?'分歧('+bite.reasons.join(',')+')':'')
    +(bite.notJudgeable.length?'不可判('+bite.notJudgeable.join(',')+')':''));
  return {category:CATEGORY,legs:{official:l1,independent:l2,trace:l3},bite,present,
    verdict:'pending',lockLevel,gaps,sent:false,executed:0,productionReady:false,
    note:'总分单榜不入湖;申请≠授权≠质量;SEC只作资本活跃痕迹不冒充专利;分歧不平均;完整三锁须三腿齐+三层咬合,仍封顶pending待指挥官验收'};
}
// 真盘快照(据17cat-sansuo-check-2026-12-13第15类:三锁全缺,sec为锁三痕迹非覆盖)不编数
export const REAL_SNAPSHOT={legs:{
  official:null,
  independent:null,
  trace:{source:'sec申报行为计数(现役,资本活跃痕迹非专利覆盖)',referenceYear:null,formula:'滞后窗方向对照(全球面待补)'}
}};

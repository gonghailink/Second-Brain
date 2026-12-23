// S3 采集域打法:三源三角锁挑第14类(军事开支 SIPRI)做深。章法:融合判真/证据实物/缺口待补。
// 互问融合(开工先互问,怎样才最完美):
//  建议A 分母咬合(军费占GDP比用WEO分母复算):问—SIPRI占比本身就用某GDP源,拿同一分母复算是不是循环自证?
//    答—是。所以要求分母源与占比原分母源不同名/不同版本咬合,且币种换算口径声明一致,同源复算只标不可判不称咬合。
//  建议B 价格口径咬合(现价美元 vs 不变价美元):问—现价涨、不变价跌时是分歧还是通胀/汇率?
//    答—多半是价格效应。所以两口径分开判:不变价看真实量方向,现价只作名义面,基年未声明不可判,混口径比水平整单点名。
//  建议C 痕迹咬合(军贸/装备交付事件 vs 军费):问—交付滞后拨款数年、TIV不是钱,等量对齐是不是假标准?
//    答—是。所以痕迹只判方向且容滞后窗,交付量冒充军费金额即判分歧,无源标半锁不垫数。
//  融合最好建议:分母异源复算 + 价格口径分离 + 痕迹方向容滞后;任一层不可判不称咬合,任一层分歧降半锁,
//    分歧不平均不凑平。合成全咬也只封顶pending,完整三锁仍0。
// 不首抓/不下载/不调API/不付费;SIPRI许可与商用边界未裁不开工抓取,本件只核构成与咬合判定。
export const CATEGORY={id:14,name:'军事开支 SIPRI',
  lock1:'SIPRI原始表 分国军费+占GDP比全序(现价/不变价双口径)',
  lock2:'占GDP比分母异源对照 第7类WEO GDP分母复算(分母源须异于占比原分母源)',
  lock3:'痕迹面 军贸/装备交付事件面(待补;无源标半锁,TIV不冒充金额)'};
const FORBIDDEN=['pass','completeClaim','firstCapture','paid','adopted','productionReady','downloaded'];
// 示例阈值待指挥官定版:占比复算容差0.05个百分点/版本差<=1周期(合成验证用,非生产阈值)
export const SHARE_TOL_PP=0.05;
export function evaluateCat14(input={}){
  for(const k of FORBIDDEN) if(input[k]===true||input.claim===k)
    return {verdict:'fail',reason:'claim_rejected:'+k,sent:false,executed:0,productionReady:false};
  const legs=input.legs||{};
  const check=(leg,need)=>{ if(!leg) return {state:'missing'};
    const miss=need.filter(f=>leg[f]==null||leg[f]==='');
    return miss.length?{state:'incomplete',missing:miss}:{state:'present',source:leg.source,vintage:leg.vintage??null}; };
  const l1=check(legs.official,['source','vintage','referenceYear','coverage','unit','priceBasis','baseYear','shareDenominatorSource']);
  const l2=check(legs.independent,['source','vintage','referenceYear','coverage','unit','denominatorSource']);
  const l3=check(legs.trace,['source','referenceYear','formula']);
  let bite={state:'not-judgeable',reasons:[],notJudgeable:[],layers:{shareRecomputedPp:null,shareDiffPp:null,realDirection:null,traceDirection:null}};
  if(l1.state==='present'&&l2.state==='present'){
    const r=[],nj=[],o=legs.official,i=legs.independent;
    if(o.referenceYear!==i.referenceYear) r.push('referenceYear_mismatch');
    if(o.coverage!=='global'||i.coverage!=='global') r.push('coverage_not_global');
    if(o.unit!==i.unit) r.push('unit_mismatch');
    if(Math.abs((o.vintageCycle??0)-(i.vintageCycle??0))>1) r.push('vintage_gap_gt1');
    // 层一 分母异源复算(互问A融合):同源复算=循环自证,不可判不称咬合
    if(o.militarySpend==null||o.reportedSharePct==null||i.gdp==null||i.gdp===0) nj.push('share_recompute_not_judgeable');
    else if(o.shareDenominatorSource===i.denominatorSource) nj.push('denominator_same_source_circular_not_judgeable');
    else if(o.fxBasis==null||i.fxBasis==null||o.fxBasis!==i.fxBasis) nj.push('fx_basis_undeclared_or_mismatch_not_judgeable');
    else { bite.layers.shareRecomputedPp=o.militarySpend/i.gdp*100;
      bite.layers.shareDiffPp=Math.abs(bite.layers.shareRecomputedPp-o.reportedSharePct);
      if(bite.layers.shareDiffPp>SHARE_TOL_PP) r.push('share_denominator_divergent'); }
    // 层二 价格口径分离(互问B融合):不变价方向为真实量,现价方向不同只记价格效应不判分歧;基年缺失不可判
    if(o.constantPriceChangePct==null||o.currentPriceChangePct==null) nj.push('price_basis_not_judgeable');
    else if(o.priceBasis!=='constant+current'||o.baseYear==null) nj.push('price_basis_or_base_year_undeclared_not_judgeable');
    else bite.layers.realDirection=o.constantPriceChangePct>0?'up':(o.constantPriceChangePct<0?'down':'flat');
    // 层三 痕迹方向容滞后(互问C融合):TIV/交付量冒充金额判分歧
    const tr=legs.trace;
    if(!tr||tr.direction==null||bite.layers.realDirection==null) nj.push('trace_direction_not_judgeable');
    else if(tr.claimsAmountEquivalence===true) r.push('trace_tiv_amount_equivalence_divergent');
    else if(tr.lagYears==null) nj.push('trace_lag_undeclared_not_judgeable');
    else { bite.layers.traceDirection=tr.direction===bite.layers.realDirection?'same':'opposite';
      if(tr.direction!==bite.layers.realDirection&&tr.direction!=='flat') r.push('trace_direction_divergent'); }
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
  if(l1.state!=='present')gaps.push('锁一SIPRI原始表:'+l1.state+(l1.missing?'缺'+l1.missing.join('/'):''));
  if(l2.state!=='present')gaps.push('锁二WEO分母异源:'+l2.state+(l2.missing?'缺'+l2.missing.join('/'):''));
  if(l3.state!=='present')gaps.push('锁三军贸交付痕迹:'+l3.state+(l3.missing?'缺'+l3.missing.join('/'):''));
  if(bite.state!=='bitten')gaps.push('三层咬合:'+bite.state
    +(bite.reasons.length?'分歧('+bite.reasons.join(',')+')':'')
    +(bite.notJudgeable.length?'不可判('+bite.notJudgeable.join(',')+')':''));
  return {category:CATEGORY,legs:{official:l1,independent:l2,trace:l3},bite,present,
    verdict:'pending',lockLevel,gaps,sent:false,executed:0,productionReady:false,
    note:'占比同源复算不称咬合;现价/不变价混比不判水平;TIV不冒充金额;分歧不平均;完整三锁须三腿齐+三层咬合,仍封顶pending待指挥官验收'};
}
// 真盘快照(据17cat-sansuo-check-2026-12-13第14类:三锁全缺)不编数
export const REAL_SNAPSHOT={legs:{official:null,independent:null,trace:null}};

// S3 采集域打法:三源三角锁挑第13类(贸易 WTO/Comtrade)做深。章法:融合判真/证据实物/缺口待补。
// 互问融合(开工先互问,怎样才最完美):
//  建议A 总量-明细咬合(WTO总量 vs Comtrade明细和):问—截面没抓全时明细和天然小于总量,会不会假分歧?
//    答—会。所以加覆盖门:覆盖份额未声明或<示例线,只标不可判,不判分歧;够覆盖才按覆盖校正后比。
//  建议B 镜像咬合(A报出口到B vs B报自A进口):问—出口FOB/进口CIF口径差、转口、时滞,逐值相等是不是假标准?
//    答—是。所以不求相等,求带宽:CIF/FOB比落在示例带内才咬,口径未声明不可判,带外分歧点名不平均。
//  建议C 物理痕迹咬合(港口吞吐/运价 vs 贸易额):问—吨位与金额不可比,价格涨吨位跌会不会误判?
//    答—会。所以痕迹只判方向(同涨同跌)不判水平,方向反了才点名深挖。
//  融合最好建议:三层咬合各守其界——结构层(覆盖门控总量-明细)+双边层(镜像带宽)+物理层(痕迹方向);
//    任一层不可判整盘不称咬合,任一层分歧降半锁点名,分歧不平均不凑平。合成全咬也只封顶pending。
// 不首抓/不下载/不调API/不付费;截面纪律未定不开工抓取,本件只核构成与咬合判定。
export const CATEGORY={id:13,name:'贸易 WTO/Comtrade',
  lock1:'Comtrade原始表 分国分商品贸易额+伙伴国流向全序(先定截面纪律)',
  lock2:'WTO Data总量校验面(明细×总量咬合)+伙伴国镜像申报对照',
  lock3:'物理痕迹 mot_port吞吐+scfi运价(现役运输代理,只作锁三不冒充贸易额)'};
const FORBIDDEN=['pass','completeClaim','firstCapture','paid','adopted','productionReady','downloaded'];
// 示例阈值待指挥官定版:覆盖门0.9/总量校正容差2%/镜像CIF-FOB带1.00-1.15(合成验证用,非生产阈值)
export const COVERAGE_GATE=0.9, TOTAL_TOL=0.02, MIRROR_BAND=[1.0,1.15];
const rel=(a,b)=>(a==null||b==null||b===0)?null:Math.abs(a-b)/Math.abs(b);
export function evaluateCat13(input={}){
  for(const k of FORBIDDEN) if(input[k]===true||input.claim===k)
    return {verdict:'fail',reason:'claim_rejected:'+k,sent:false,executed:0,productionReady:false};
  const legs=input.legs||{};
  const check=(leg,need)=>{ if(!leg) return {state:'missing'};
    const miss=need.filter(f=>leg[f]==null||leg[f]==='');
    return miss.length?{state:'incomplete',missing:miss}:{state:'present',source:leg.source,vintage:leg.vintage??null}; };
  const l1=check(legs.official,['source','vintage','referenceYear','coverage','unit']);
  const l2=check(legs.independent,['source','vintage','referenceYear','coverage','unit']);
  const l3=check(legs.trace,['source','referenceYear','formula']);
  // 三层咬合:divergent=真分歧点名;notJudgeable=缺数/覆盖不足/口径未声明,不垫数不判分歧
  let bite={state:'not-judgeable',reasons:[],notJudgeable:[],layers:{totalDetail:null,mirrorRatio:null,traceDirection:null}};
  if(l1.state==='present'&&l2.state==='present'){
    const r=[],nj=[],o=legs.official,i=legs.independent;
    if(o.referenceYear!==i.referenceYear) r.push('referenceYear_mismatch');
    if(o.coverage!=='global'||i.coverage!=='global') r.push('coverage_not_global');
    if(o.unit!==i.unit) r.push('unit_mismatch');
    if(Math.abs((o.vintageCycle??0)-(i.vintageCycle??0))>1) r.push('vintage_gap_gt1');
    // 层一 结构:覆盖门控总量-明细(互问A融合)
    if(o.detailSum==null||i.total==null||o.coverageShare==null) nj.push('total_detail_not_judgeable');
    else if(o.coverageShare<COVERAGE_GATE) nj.push('coverage_insufficient_not_judgeable');
    else { bite.layers.totalDetail=rel(o.detailSum/o.coverageShare,i.total);
      if(bite.layers.totalDetail>TOTAL_TOL) r.push('total_detail_divergent'); }
    // 层二 双边:镜像带宽,不求逐值相等(互问B融合)
    if(o.mirrorExports==null||i.mirrorImports==null||o.mirrorExports===0) nj.push('mirror_not_judgeable');
    else if(o.valuation!=='FOB'||i.valuation!=='CIF') nj.push('valuation_basis_undeclared_not_judgeable');
    else { bite.layers.mirrorRatio=i.mirrorImports/o.mirrorExports;
      if(bite.layers.mirrorRatio<MIRROR_BAND[0]||bite.layers.mirrorRatio>MIRROR_BAND[1]) r.push('mirror_band_divergent'); }
    // 层三 物理:痕迹只判方向不判水平(互问C融合)
    const tr=legs.trace;
    if(!tr||tr.direction==null||tr.tradeDirection==null) nj.push('trace_direction_not_judgeable');
    else { bite.layers.traceDirection=tr.direction===tr.tradeDirection?'same':'opposite';
      if(tr.direction!==tr.tradeDirection) r.push('trace_direction_divergent'); }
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
  if(l1.state!=='present')gaps.push('锁一Comtrade原始表:'+l1.state+(l1.missing?'缺'+l1.missing.join('/'):''));
  if(l2.state!=='present')gaps.push('锁二WTO总量+镜像:'+l2.state+(l2.missing?'缺'+l2.missing.join('/'):''));
  if(l3.state!=='present')gaps.push('锁三港口运价痕迹:'+l3.state+(l3.missing?'缺'+l3.missing.join('/'):''));
  if(bite.state!=='bitten')gaps.push('三层咬合:'+bite.state
    +(bite.reasons.length?'分歧('+bite.reasons.join(',')+')':'')
    +(bite.notJudgeable.length?'不可判('+bite.notJudgeable.join(',')+')':''));
  return {category:CATEGORY,legs:{official:l1,independent:l2,trace:l3},bite,present,
    verdict:'pending',lockLevel,gaps,sent:false,executed:0,productionReady:false,
    note:'运输代理只作锁三不冒充贸易额;customs已关闭源不复活冒充;分歧不平均;完整三锁须三腿齐+三层咬合,仍封顶pending待指挥官验收'};
}
// 真盘快照(据17cat-sansuo-check-2026-12-13第13类:锁一缺/锁二缺/锁三现役在)不编数
export const REAL_SNAPSHOT={legs:{
  official:null,
  independent:null,
  trace:{source:'mot_port吞吐+scfi运价(现役运输代理,只作锁三)',referenceYear:null,formula:'痕迹方向vs贸易额方向(贸易面待补)'}
}};

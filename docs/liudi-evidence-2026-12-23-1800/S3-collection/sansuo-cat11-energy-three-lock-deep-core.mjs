// S3 采集打法:三源三角锁第11类(能源 IEA/EIA/EI)做深。章法:融合判真/证据实物/缺口待补。
// 互问融合(开工先互问两席,问怎样最完美):
//  A采集席:EI定骨架(国×品种×产/消/库存/贸易×年统一键+口径字典),IEA/EIA同物互验查平衡残差,
//          港口/运价只作时序旁证不反推产量;年套月套周三层嵌套;付费明细未裁不开。
//  B判真席:恒等式残差单列设阈超限判不过,不塞库存抹平;换算系数锁版本全序列重算;
//          品种口径分开(原油/凝析/NGL/生物燃料,一次/终端,毛/净发电);库存口径切换最易藏数。
// 融合最好建议:口径字典+换算版本双锁在数之前;咬合=供需恒等式残差+同物库存互验+痕迹方向票。
// 不首抓/不下载/不调API/不付费;油价单点不收;代理不冒充产量。
export const CATEGORY={id:11,name:'能源 IEA/EIA/EI',
  lock1:'EI年鉴原始表 分国分品种产量/消费/库存/贸易全序',
  lock2:'IEA/EIA同物对照(库存面互验)',
  lock3:'mot_port吞吐+scfi运价能源贸易流痕迹(代理只作锁三,不冒充产量)'};
const FORBIDDEN=['pass','completeClaim','firstCapture','paid','adopted','productionReady','downloaded'];
export const RESIDUAL_TOL=0.03; // 示例残差阈待定版
const rel=(a,b)=>(a==null||b==null||b===0)?null:Math.abs(a-b)/Math.abs(b);
export function evaluateCat11(input={}){
  for(const k of FORBIDDEN) if(input[k]===true||input.claim===k)
    return {verdict:'fail',reason:'claim_rejected:'+k,sent:false,executed:0,productionReady:false};
  const legs=input.legs||{};
  const check=(leg,need)=>{ if(!leg) return {state:'missing'};
    const miss=need.filter(f=>leg[f]==null||leg[f]==='');
    return miss.length?{state:'incomplete',missing:miss}:{state:'present',source:leg.source,vintage:leg.vintage??null}; };
  const dict=input.calibre||{};
  const dictMiss=['fuelScope','stockScope','conversionVersion','unit'].filter(f=>!dict[f]);
  const l1=check(legs.official,['source','vintage','referenceYear','coverage']);
  const l2=check(legs.independent,['source','vintage','referenceYear','coverage']);
  const l3=check(legs.trace,['source','referenceYear','formula']);
  let bite={state:'not-judgeable',reasons:[],residualRel:null,stockRel:null};
  if(dictMiss.length) bite.reasons.push('calibre_dictionary_missing:'+dictMiss.join('/'));
  if(l1.state==='present'&&l2.state==='present'&&!dictMiss.length){
    const r=[],o=legs.official,i=legs.independent;
    if(o.referenceYear!==i.referenceYear) r.push('referenceYear_mismatch');
    if(o.coverage!=='global'||i.coverage!=='global') r.push('coverage_not_global_oecd_vs_global');
    if(o.fuelScope!==i.fuelScope) r.push('fuel_scope_mismatch');
    if(o.stockScope!==i.stockScope) r.push('stock_scope_mismatch_commercial_vs_strategic');
    if(o.conversionVersion!==i.conversionVersion) r.push('conversion_version_mismatch');
    if(Math.abs((o.vintageCycle??0)-(i.vintageCycle??0))>1) r.push('vintage_gap_gt1');
    // 恒等式:产量+进口-出口-消费-库存增量=统计差,残差单列超阈判分歧不抹平
    if([o.production,o.imports,o.exports,o.consumption,o.stockChange].every(v=>v!=null)){
      const residual=o.production+o.imports-o.exports-o.consumption-o.stockChange;
      bite.residualRel=o.consumption?Math.abs(residual)/Math.abs(o.consumption):null;
      if(bite.residualRel>RESIDUAL_TOL) r.push('balance_residual_beyond_tol');
    } else r.push('balance_identity_not_judgeable');
    // 同物库存互验
    if(o.stock!=null&&i.stock!=null){
      bite.stockRel=rel(o.stock,i.stock);
      if(bite.stockRel>RESIDUAL_TOL) r.push('stock_cross_check_divergent');
    } else r.push('stock_cross_check_not_judgeable');
    if(l3.state==='present'&&legs.trace.directionAgree===false) r.push('trace_direction_divergent_downgrade');
    bite.state=r.length?'divergent':'bitten'; bite.reasons=r;
  } else if(bite.reasons.length&&l1.state==='present'&&l2.state==='present') bite.state='divergent';
  const present=[l1,l2,l3].filter(x=>x.state==='present').length;
  let lockLevel;
  if(present===3&&bite.state==='bitten') lockLevel='three-lock-capped-pending';
  else if(present>=2) lockLevel='half-lock';
  else if(present===1) lockLevel='single-source-sample';
  else lockLevel='no-lock';
  const gaps=[];
  if(l1.state!=='present')gaps.push('锁一EI年鉴:'+l1.state+(l1.missing?'缺'+l1.missing.join('/'):''));
  if(l2.state!=='present')gaps.push('锁二IEA/EIA对照:'+l2.state+(l2.missing?'缺'+l2.missing.join('/'):''));
  if(l3.state!=='present')gaps.push('锁三运输痕迹:'+l3.state+(l3.missing?'缺'+l3.missing.join('/'):''));
  if(bite.state!=='bitten')gaps.push('恒等式/库存咬合:'+bite.state+(bite.reasons.length?'('+bite.reasons.join(',')+')':''));
  return {category:CATEGORY,legs:{official:l1,independent:l2,trace:l3},bite,present,
    verdict:'pending',lockLevel,gaps,sent:false,executed:0,productionReady:false,
    note:'残差不塞库存抹平;代理不冒充产量;油价单点不收;完整三锁仍封顶pending待指挥官验收'};
}
export const REAL_SNAPSHOT={legs:{official:null,independent:null,
  trace:{source:'mot_port吞吐+scfi运价(现役)+stats发电量一条(极薄)',referenceYear:null,formula:'吞吐/运价方向vs能源贸易流(方向票)'}}};

// S3 采集域打法:三源三角锁挑第3类(财富迁移 Henley)做深。章法:融合判真/证据实物/缺口待补。
// 互问融合(开工先互问,怎样才最完美;接近完美即停,不死循环):
//  建议A 双层方向咬合(个人净流入符号 vs 国家层tic持仓/外储变化符号):
//    问—国家资本流≠百万富翁迁移,持仓变化还含估值涨跌,符号相等是不是假标准?
//    答—是。所以只作方向票,且国家层须声明已剔估值(valuationAdjusted),未剔不可判;反号才判分歧。
//  建议B 规模带宽咬合(净迁人数×人均财富 vs 国家层流量量级):
//    问—迁入者人均财富未知,等量对齐是不是编数?
//    答—是。所以只判带宽:人均财富与带宽未声明不可判,带外点名分歧,带内只算不矛盾、不证明真。
//  建议C 生活痕迹咬合(宜居/幸福去向+房产/居留事件方向 vs 净流入方向):
//    问—城市样本冒充国家、事件滞后,怎么办?
//    答—城市面冒充国家等量即判分歧,痕迹只判方向且须声明滞后,无源标缺不垫数。
//  融合最好建议:双层方向票(剔估值)+规模带宽+生活痕迹方向容滞后;任一层不可判不称咬合,
//    任一层分歧降半锁,分歧不平均不凑平。合成全咬也只封顶pending,完整三锁仍0。
// 不首抓/不下载/不调API/不付费;Henley报批与付费墙未裁不开工抓取,本件只核构成与咬合判定。
export const CATEGORY={id:3,name:'财富迁移 Henley',
  lock1:'Henley年报原始表 分国百万富翁净流入/流出全序(财富门槛+净口径声明)',
  lock2:'国家层对照 tic持美债全持有人(扩后)+safe外储(须剔估值,个人层×国家层双层咬合)',
  lock3:'生活面痕迹 第4/5类宜居/幸福去向+房产/居留项目事件面(待补;城市面不冒充国家)'};
const FORBIDDEN=['pass','completeClaim','firstCapture','paid','adopted','productionReady','downloaded'];
export function evaluateCat3(input={}){
  for(const k of FORBIDDEN) if(input[k]===true||input.claim===k)
    return {verdict:'fail',reason:'claim_rejected:'+k,sent:false,executed:0,productionReady:false};
  const legs=input.legs||{};
  const check=(leg,need)=>{ if(!leg) return {state:'missing'};
    const miss=need.filter(f=>leg[f]==null||leg[f]==='');
    return miss.length?{state:'incomplete',missing:miss}:{state:'present',source:leg.source,vintage:leg.vintage??null}; };
  const l1=check(legs.official,['source','vintage','referenceYear','coverage','unit','wealthThresholdUsd','netDefinition']);
  const l2=check(legs.independent,['source','vintage','referenceYear','coverage','unit','nationalFlowDefinition']);
  const l3=check(legs.trace,['source','referenceYear','formula','coverageLevel']);
  let bite={state:'not-judgeable',reasons:[],notJudgeable:[],
    layers:{personalDirection:null,nationalDirection:null,impliedWealthUsdMn:null,magnitudeRatio:null,traceDirection:null}};
  if(l1.state==='present'&&l2.state==='present'){
    const r=[],nj=[],o=legs.official,i=legs.independent;
    if(o.referenceYear!==i.referenceYear) r.push('referenceYear_mismatch');
    if(o.coverage!=='global'||i.coverage!=='global') r.push('coverage_not_global');
    if(o.unit!=='persons'||i.unit!=='USD-mn') r.push('unit_mismatch');
    if(Math.abs((o.vintageCycle??0)-(i.vintageCycle??0))>1) r.push('vintage_gap_gt1');
    const sign=v=>v>0?'in':(v<0?'out':'flat');
    // 层一 双层方向票(互问A融合):未剔估值不可判,反号判分歧
    if(o.netMillionaires==null||i.nationalNetFlowUsdMn==null) nj.push('dual_layer_direction_not_judgeable');
    else if(i.valuationAdjusted!==true) nj.push('national_flow_valuation_not_adjusted_not_judgeable');
    else { bite.layers.personalDirection=sign(o.netMillionaires);
      bite.layers.nationalDirection=sign(i.nationalNetFlowUsdMn);
      if(bite.layers.personalDirection!=='flat'&&bite.layers.nationalDirection!=='flat'
        &&bite.layers.personalDirection!==bite.layers.nationalDirection) r.push('dual_layer_direction_divergent'); }
    // 层二 规模带宽(互问B融合):人均财富/带宽未声明不可判,带外分歧,带内不证明
    if(o.netMillionaires==null||o.avgWealthUsdMn==null||o.bandLow==null||o.bandHigh==null
      ||i.nationalNetFlowUsdMn==null||i.nationalNetFlowUsdMn===0) nj.push('magnitude_band_not_judgeable');
    else { bite.layers.impliedWealthUsdMn=Math.abs(o.netMillionaires)*o.avgWealthUsdMn;
      bite.layers.magnitudeRatio=bite.layers.impliedWealthUsdMn/Math.abs(i.nationalNetFlowUsdMn);
      if(bite.layers.magnitudeRatio<o.bandLow||bite.layers.magnitudeRatio>o.bandHigh) r.push('magnitude_outside_band_divergent'); }
    // 层三 生活痕迹方向容滞后(互问C融合):城市面冒充国家判分歧
    const tr=legs.trace;
    if(!tr||tr.direction==null||bite.layers.personalDirection==null) nj.push('trace_direction_not_judgeable');
    else if(tr.coverageLevel==='city'&&tr.claimsCountryEquivalence===true) r.push('trace_city_country_equivalence_divergent');
    else if(tr.lagYears==null) nj.push('trace_lag_undeclared_not_judgeable');
    else { bite.layers.traceDirection=tr.direction===bite.layers.personalDirection?'same':'opposite';
      if(tr.direction!==bite.layers.personalDirection&&tr.direction!=='flat') r.push('trace_direction_divergent'); }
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
  if(l1.state!=='present')gaps.push('锁一Henley原始表:'+l1.state+(l1.missing?'缺'+l1.missing.join('/'):''));
  if(l2.state!=='present')gaps.push('锁二国家层tic/safe:'+l2.state+(l2.missing?'缺'+l2.missing.join('/'):'')+'(半在不充数)');
  if(l3.state!=='present')gaps.push('锁三生活面痕迹:'+l3.state+(l3.missing?'缺'+l3.missing.join('/'):''));
  if(bite.state!=='bitten')gaps.push('三层咬合:'+bite.state
    +(bite.reasons.length?'分歧('+bite.reasons.join(',')+')':'')
    +(bite.notJudgeable.length?'不可判('+bite.notJudgeable.join(',')+')':''));
  return {category:CATEGORY,legs:{official:l1,independent:l2,trace:l3},bite,present,
    verdict:'pending',lockLevel,gaps,sent:false,executed:0,productionReady:false,
    note:'个人层×国家层双层咬合才下迁移结论;未剔估值不判方向;带内不证明;城市面不冒充国家;分歧不平均;完整三锁须三腿齐+三层咬合,仍封顶pending待指挥官验收'};
}
// 真盘快照(据17cat-sansuo-check-2026-12-13第3类:锁一待报批、锁二半在、锁三缺)不编数
export const REAL_SNAPSHOT={legs:{official:null,
  independent:{source:'tic+safe现役两条(扩持有人施工单已备)'},
  trace:null}};

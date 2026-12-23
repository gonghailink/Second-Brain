// S3 采集域打法:三源三角锁挑第2类(主权评级 三家)做深。章法:融合判真/证据实物/缺口待补。
// 互问融合(开工先互问,怎样才最完美,接近完美即停不死循环):
//  建议A 三家档位映射成数字取平均:问—字母档是序数不是基数,平均出一个不存在的档,是不是假精确?
//    答—是。所以三家并列落格永不平均,档位差本身就是信号,差>=3档点名分歧,投资级边界(10/11档)跨界单独点名。
//  建议B 只看最新评级行动:问—展望/观察名单与档位混在一起算不算数?
//    答—不算。展望是方向维、档位是水平维,两维分开落格;把展望折进档位(负展望自动降一档)判分歧。
//  建议C 市场利差反推评级:问—利差水平能等量换算成档位吗?
//    答—不能,利差含流动性与风险偏好。所以痕迹只判方向(降级后利差走阔/升级后收窄)且容反应窗,
//    利差冒充档位判分歧,新闻头条作痕迹不可判。
//  融合最好建议:三家并列档位差信号 + 展望水平两维分离 + 市场定价方向容窗;任一层不可判不称咬合,
//    任一层分歧降半锁,分歧不平均不凑平。合成全咬也只封顶pending,完整三锁仍0。
// 不首抓/不下载/不调API/不付费;三家原版许可未裁不开工抓取,本件只核构成与咬合判定。
export const CATEGORY={id:2,name:'主权评级 三家',
  lock1:'标普/穆迪/惠誉原版评级表+行动历史全序(档位序数1-21,展望单列)',
  lock2:'三家互为对照并列落格+口径映射表(映射版本钉死,分歧即信号不平均)',
  lock3:'市场定价痕迹 主权债收益率/利差面(现役无源待补;只判方向,头条不收)'};
const FORBIDDEN=['pass','completeClaim','firstCapture','paid','adopted','productionReady','downloaded'];
// 示例阈值待指挥官定版:档位差>=3档判分歧/投资级边界10-11档/版本差<=1周期(合成验证用,非生产阈值)
export const NOTCH_SPREAD_DIVERGENT=3;
export const IG_BOUNDARY_NOTCH=10; // <=10投资级,>=11投机级(示例口径)
export function evaluateCat2(input={}){
  for(const k of FORBIDDEN) if(input[k]===true||input.claim===k)
    return {verdict:'fail',reason:'claim_rejected:'+k,sent:false,executed:0,productionReady:false};
  const legs=input.legs||{};
  const check=(leg,need)=>{ if(!leg) return {state:'missing'};
    const miss=need.filter(f=>leg[f]==null||leg[f]==='');
    return miss.length?{state:'incomplete',missing:miss}:{state:'present',source:leg.source,vintage:leg.vintage??null}; };
  const l1=check(legs.official,['source','vintage','referenceDate','coverage','scaleDeclared','ratings','outlooks','actionHistory']);
  const l2=check(legs.independent,['source','vintage','referenceDate','coverage','mappingVersion','mappedRatings']);
  const l3=check(legs.trace,['source','referenceDate','formula']);
  let bite={state:'not-judgeable',reasons:[],notJudgeable:[],layers:{notchSpread:null,igStraddle:null,actionDirection:null,traceDirection:null}};
  if(l1.state==='present'&&l2.state==='present'){
    const r=[],nj=[],o=legs.official,i=legs.independent;
    if(o.referenceDate!==i.referenceDate) r.push('referenceDate_mismatch');
    if(o.coverage!=='global'||i.coverage!=='global') r.push('coverage_not_global');
    if(Math.abs((o.vintageCycle??0)-(i.vintageCycle??0))>1) r.push('vintage_gap_gt1');
    const agencies=['sp','moodys','fitch'];
    const notches=agencies.map(a=>o.ratings[a]);
    // 层一 三家并列档位差(互问A融合):永不平均,差即信号;缺一家不可判不冒充三家
    if(notches.some(n=>typeof n!=='number'||n<1||n>21)) nj.push('notch_missing_or_out_of_scale_not_judgeable');
    else{
      bite.layers.notchSpread=Math.max(...notches)-Math.min(...notches);
      if(bite.layers.notchSpread>=NOTCH_SPREAD_DIVERGENT) r.push('agency_notch_spread_divergent');
      bite.layers.igStraddle=notches.some(n=>n<=IG_BOUNDARY_NOTCH)&&notches.some(n=>n>IG_BOUNDARY_NOTCH);
      if(bite.layers.igStraddle) r.push('investment_grade_boundary_straddle');
      // 映射复算:映射表重算档位与原版不一致判分歧
      const mapped=agencies.map(a=>i.mappedRatings[a]);
      if(mapped.some((m,idx)=>m!==notches[idx])) r.push('mapping_recompute_mismatch');
    }
    if(o.averagedNotch!=null) r.push('averaged_notch_not_allowed');
    // 层二 展望/水平两维分离(互问B融合)
    if(o.outlookMergedIntoNotch===true) r.push('outlook_merged_into_notch_divergent');
    if(agencies.some(a=>o.outlooks[a]==null)) nj.push('outlook_missing_not_judgeable');
    bite.layers.actionDirection=o.latestActionDirection??null;
    if(bite.layers.actionDirection==null) nj.push('latest_action_direction_not_judgeable');
    // 层三 市场定价方向容窗(互问C融合):利差冒充档位判分歧,头条痕迹不可判
    const tr=legs.trace;
    if(!tr||tr.spreadDirection==null||bite.layers.actionDirection==null) nj.push('trace_direction_not_judgeable');
    else if(tr.headlineOnly===true) nj.push('trace_headline_only_not_judgeable');
    else if(tr.claimsNotchEquivalence===true) r.push('trace_spread_notch_equivalence_divergent');
    else if(tr.reactionWindowDays==null) nj.push('trace_reaction_window_undeclared_not_judgeable');
    else{
      // 降级(down)应伴利差走阔(widen),升级(up)应伴收窄(tighten),维持(flat)不判方向
      const expect=bite.layers.actionDirection==='down'?'widen':(bite.layers.actionDirection==='up'?'tighten':null);
      bite.layers.traceDirection=expect==null?'flat-action':(tr.spreadDirection===expect?'same':'opposite');
      if(expect!=null&&tr.spreadDirection!==expect&&tr.spreadDirection!=='flat') r.push('trace_direction_divergent');
    }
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
  if(l1.state!=='present')gaps.push('锁一三家原版评级表:'+l1.state+(l1.missing?'缺'+l1.missing.join('/'):''));
  if(l2.state!=='present')gaps.push('锁二三家对照映射表:'+l2.state+(l2.missing?'缺'+l2.missing.join('/'):''));
  if(l3.state!=='present')gaps.push('锁三市场定价痕迹:'+l3.state+(l3.missing?'缺'+l3.missing.join('/'):''));
  if(bite.state!=='bitten')gaps.push('三层咬合:'+bite.state
    +(bite.reasons.length?'分歧('+bite.reasons.join(',')+')':'')
    +(bite.notJudgeable.length?'不可判('+bite.notJudgeable.join(',')+')':''));
  return {category:CATEGORY,legs:{official:l1,independent:l2,trace:l3},bite,present,
    verdict:'pending',lockLevel,gaps,sent:false,executed:0,productionReady:false,
    note:'三家档位永不平均;展望不折进档位;利差不冒充档位;分歧不凑平;完整三锁须三腿齐+三层咬合,仍封顶pending待指挥官验收'};
}
// 真盘快照(据17cat-sansuo-check-2026-12-13第2类:三锁全缺)不编数
export const REAL_SNAPSHOT={legs:{official:null,independent:null,trace:null}};

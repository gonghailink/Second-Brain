// 接口卡五栏：输入=本地既有证据（cat10破局包/批五补洞）| 输出=三指标许可卡草案+全球段对照落格格式
// 边界=只读本地不首抓不注册不付费不调API | 唯一操作人=liudi-s3不部署不自销账 | 归件=器官collection+总线
// 诚实边界：许可卡草案≠许可已核≠可首抓≠已锁定；三锁0/17、登记0/83、captureAllowed=false不变。
export const CARDS = [
 {indicator:'SP.POP.TOTL', name:'人口总量', unit:'人', wppField:'年中总人口(千人×1000换算)', licence:'CC BY 4.0（wb自产口径，逐指标待核例外）', attribution:'World Bank WDI + UN DESA WPP 2024', status:'draft-unverified', exceptionCheck:'待核：该指标是否含第三方转引段'},
 {indicator:'SP.POP.65UP.TO.ZS', name:'65岁以上占比', unit:'%', wppField:'65+年龄层/总量×100', licence:'CC BY 4.0（wb自产口径，逐指标待核例外）', attribution:'World Bank WDI + UN DESA WPP 2024', status:'draft-unverified', exceptionCheck:'待核：分母口径与WPP年龄层咬合'},
 {indicator:'SP.URB.TOTL.IN.ZS', name:'城镇化率', unit:'%', wppField:'城镇人口/总量×100（WPP城镇口径待对版）', licence:'CC BY 4.0（wb自产口径，逐指标待核例外）', attribution:'World Bank WDI + UN DESA WPP 2024', status:'draft-unverified', exceptionCheck:'待核：城镇定义各国异、与WPP口径差须标注'},
];
export const CELL_SCHEMA = ['country_iso3','year','indicator','wpp_value','wb_value','diff','diff_pct','unit','wpp_vintage','wb_vintage','attribution','verdict'];
export function validateCell(c){
 const errs=[];
 for(const k of CELL_SCHEMA) if(c[k]===undefined||c[k]===null||c[k]==='') errs.push('missing:'+k);
 if(errs.length) return {ok:false,errs};
 if(!CARDS.some(x=>x.indicator===c.indicator)) errs.push('unknown-indicator');
 if(Math.abs(c.diff-(c.wb_value-c.wpp_value))>1e-9) errs.push('diff-mismatch');
 const pct=c.wpp_value===0?0:(c.wb_value-c.wpp_value)/c.wpp_value*100;
 if(Math.abs(c.diff_pct-pct)>1e-6) errs.push('diff-pct-mismatch');
 const expect=Math.abs(pct)<=0.5?'aligned':'divergent-listed';
 if(c.verdict!==expect) errs.push('verdict-mismatch:'+expect);
 if(!/World Bank/.test(c.attribution)||!/WPP/.test(c.attribution)) errs.push('attribution-incomplete');
 return {ok:errs.length===0,errs};
}
export function buildPack(){return {cards:CARDS,cellSchema:CELL_SCHEMA,tolerancePct:0.5,toleranceStatus:'proposal-unratified',
 independence:'wb与WPP同源段禁充独立腿，扩段前指挥官复核独立性',
 captureAllowed:false,registered:false,paid:false,executed:false,threeLocks:'0/17',registration:'0/83'};}
if(import.meta.url===`file://${process.argv[1]}`) console.log(JSON.stringify(buildPack(),null,1));

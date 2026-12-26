// 意义引擎第一百七十一门日本气象厅东京预报真链总装核
// (CMD254·liudi-real-s2m31-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(東京地方/130010:313/111/101 /
// 伊豆諸島北部/130020:313/201/201 / 伊豆諸島南部/130030:300/200/200)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,JMA 官网条款明示内容依公共数据利用规约第1.0版
// PDL1.0 利用,PDL1.0 明示商用利用可能、须记载出典、与 CC BY 4.0
// 互换;但第三者权利须利用者自负确认,且气象业务法对日本国内预报
// 业务许可第17条与警报发布第23条另有限制,故不假设 blanket 商用
// 再分发),attributionRequired=true,商用停报掌舵人,不冒充已售卖/
// 已验收;接口未给总数 totalResults=null 不垫数,本次实查 2 份报告、
// 首份首时序 4 区,样本前三非全部明细;样本只收
// areaName/areaCode/weatherCodes,不收 weathers/winds/waves/pops/temps。
// 真读 done=复抓同字节 7054B+sha 全等+areaName/areaCode/weatherCodes
// match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateJmaForecastCatalogCard, type JmaForecastCatalogCard,
} from './jma-forecast-catalog-card';
import {
  buildJmaForecastSendJudgePack, judgeJmaForecastBaweiInitial,
  type JmaForecastSendJudgePack, type JmaForecastBaweiDim,
} from './jma-forecast-send-judge-pack';
import { judgeJmaForecastBawei } from './jma-forecast-bawei-verdict';
import {
  validateJmaForecastTrueReadback, type JmaForecastTrueReadback,
} from './jma-forecast-true-readback';
import {
  validateJmaForecastLicenseCheck, type JmaForecastLicenseCheck,
} from './jma-forecast-license-check';

export type JmaForecastChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface JmaForecastChainStage {
  stage: string; state: JmaForecastChainStageState; evidence: string; pending: string | null;
}
export interface JmaForecastChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: JmaForecastBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface JmaForecastTrueChain {
  source: 'jma-forecast'; kind: 'jma-forecast-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: JmaForecastChainStage[];
  sendJudgePack: JmaForecastSendJudgePack;
  bawei: JmaForecastChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface JmaForecastTrueChainInput {
  catalog: JmaForecastCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleJmaForecastTrueChain(
  input: JmaForecastTrueChainInput,
): JmaForecastTrueChain {
  const card = validateJmaForecastCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildJmaForecastSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: JmaForecastTrueReadback | null = input.readback === undefined
    ? null : validateJmaForecastTrueReadback(card, input.readback);
  const lic: JmaForecastLicenseCheck | null = input.license === undefined
    ? null : validateJmaForecastLicenseCheck(sha, input.license);
  let bawei: JmaForecastChainBawei;
  if (rb && lic) {
    const v = judgeJmaForecastBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeJmaForecastBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('jma-forecast true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: JmaForecastChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(接口未给总数不垫数,本次实查2份报告首份首时序4区,样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.areaCode).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(PDL1.0 商用可能须出典,但第三者权利自负确认、气象业务法第17/23条限制,不假设 blanket 商用再分发),attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'jma-forecast', kind: 'jma-forecast-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

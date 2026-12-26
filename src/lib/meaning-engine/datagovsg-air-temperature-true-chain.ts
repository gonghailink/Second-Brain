// 意义引擎第一百七十七门 data.gov.sg 新加坡气温真链总装核
// (CMD254·liudi-real-s1m36-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(S109:28.9 / S106:28.9 / S117:29.9)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,Singapore Open Data Licence v1.0 允许商用须
// 显著署名并链接许可,但本实时气温 feed 逐件许可指派未在 API 本身
// 读得,不假设 blanket 商用再分发,商用停报掌舵人),
// attributionRequired=true;
// 接口未给总数字段 totalResults=null 不垫数,本次实查 18 站,
// 样本前三非全部明细;样本只收 stationId/stationName/value,
// 不收经纬度/deviceId。
// 真读 done=复抓 2805B+stationId/stationName match 3/3,
// 气温值漂移为实时读数 live drift 明标,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateDatagovsgAirTemperatureCatalogCard, type DatagovsgAirTemperatureCatalogCard,
} from './datagovsg-air-temperature-catalog-card';
import {
  buildDatagovsgAirTemperatureSendJudgePack, judgeDatagovsgAirTemperatureBaweiInitial,
  type DatagovsgAirTemperatureSendJudgePack, type DatagovsgAirTemperatureBaweiDim,
} from './datagovsg-air-temperature-send-judge-pack';
import { judgeDatagovsgAirTemperatureBawei } from './datagovsg-air-temperature-bawei-verdict';
import {
  validateDatagovsgAirTemperatureTrueReadback, type DatagovsgAirTemperatureTrueReadback,
} from './datagovsg-air-temperature-true-readback';
import {
  validateDatagovsgAirTemperatureLicenseCheck, type DatagovsgAirTemperatureLicenseCheck,
} from './datagovsg-air-temperature-license-check';

export type DatagovsgAirTemperatureChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface DatagovsgAirTemperatureChainStage {
  stage: string; state: DatagovsgAirTemperatureChainStageState; evidence: string; pending: string | null;
}
export interface DatagovsgAirTemperatureChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: DatagovsgAirTemperatureBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface DatagovsgAirTemperatureTrueChain {
  source: 'datagovsg-air-temperature'; kind: 'datagovsg-air-temperature-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: DatagovsgAirTemperatureChainStage[];
  sendJudgePack: DatagovsgAirTemperatureSendJudgePack;
  bawei: DatagovsgAirTemperatureChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface DatagovsgAirTemperatureTrueChainInput {
  catalog: DatagovsgAirTemperatureCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleDatagovsgAirTemperatureTrueChain(
  input: DatagovsgAirTemperatureTrueChainInput,
): DatagovsgAirTemperatureTrueChain {
  const card = validateDatagovsgAirTemperatureCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildDatagovsgAirTemperatureSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: DatagovsgAirTemperatureTrueReadback | null = input.readback === undefined
    ? null : validateDatagovsgAirTemperatureTrueReadback(card, input.readback);
  const lic: DatagovsgAirTemperatureLicenseCheck | null = input.license === undefined
    ? null : validateDatagovsgAirTemperatureLicenseCheck(sha, input.license);
  let bawei: DatagovsgAirTemperatureChainBawei;
  if (rb && lic) {
    const v = judgeDatagovsgAirTemperatureBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeDatagovsgAirTemperatureBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('datagovsg-air-temperature true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: DatagovsgAirTemperatureChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(接口未给总数字段不垫数,本次实查 18 站,样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.stationId).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(逐件许可指派未在 API 本身读得,不假设 blanket 商用再分发,商用停报掌舵人),attributionRequired=true 须显著署名并链接许可']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'datagovsg-air-temperature', kind: 'datagovsg-air-temperature-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

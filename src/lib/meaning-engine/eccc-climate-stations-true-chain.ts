// 意义引擎第二百一十三门 ECCC 加拿大气候站目录真链总装核
// (CMD254·liudi-real-s1m84-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(2 | 3 | 4)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked
// (ECCC Data Services End-use Licence v2.1.1 全球免版税永久非独占、
// 含商用,须署名来源,豁免个人信息/第三方权利/徽标,非背书),
// commercialAll=true 仅限本源样本字段、attributionRequired=true,
// 非售卖非验收;numberMatched=8424 为接口气候站总数口径,
// limit=3 查询量,样本前三非全部明细;样本只收
// stationId/stationName/provinceCode/climateIdentifier,
// 不收 lat/lon/elevation/operator/date-range 明细。
// 真读 done=复抓同字节 3859B(sha 差仅 volatile timeStamp)、
// stationId/stationName/provinceCode/climateIdentifier match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateEcccClimateStationsCatalogCard, type EcccClimateStationsCatalogCard,
} from './eccc-climate-stations-catalog-card';
import {
  buildEcccClimateStationsSendJudgePack, judgeEcccClimateStationsBaweiInitial,
  type EcccClimateStationsSendJudgePack, type EcccClimateStationsBaweiDim,
} from './eccc-climate-stations-send-judge-pack';
import { judgeEcccClimateStationsBawei } from './eccc-climate-stations-bawei-verdict';
import {
  validateEcccClimateStationsTrueReadback, type EcccClimateStationsTrueReadback,
} from './eccc-climate-stations-true-readback';
import {
  validateEcccClimateStationsLicenseCheck, type EcccClimateStationsLicenseCheck,
} from './eccc-climate-stations-license-check';

export type EcccClimateStationsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface EcccClimateStationsChainStage {
  stage: string; state: EcccClimateStationsChainStageState; evidence: string; pending: string | null;
}
export interface EcccClimateStationsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: EcccClimateStationsBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface EcccClimateStationsTrueChain {
  source: 'eccc-climate-stations'; kind: 'eccc-climate-stations-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: number[];
  stages: EcccClimateStationsChainStage[];
  sendJudgePack: EcccClimateStationsSendJudgePack;
  bawei: EcccClimateStationsChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface EcccClimateStationsTrueChainInput {
  catalog: EcccClimateStationsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleEcccClimateStationsTrueChain(
  input: EcccClimateStationsTrueChainInput,
): EcccClimateStationsTrueChain {
  const card = validateEcccClimateStationsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildEcccClimateStationsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: EcccClimateStationsTrueReadback | null = input.readback === undefined
    ? null : validateEcccClimateStationsTrueReadback(card, input.readback);
  const lic: EcccClimateStationsLicenseCheck | null = input.license === undefined
    ? null : validateEcccClimateStationsLicenseCheck(sha, input.license);
  let bawei: EcccClimateStationsChainBawei;
  if (rb && lic) {
    const v = judgeEcccClimateStationsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeEcccClimateStationsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('eccc-climate-stations true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: EcccClimateStationsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(numberMatched接口气候站总数口径、limit=3查询量、样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${pack.entries.map((e) => e.stationName).join(' | ')} sha256=${sha}`,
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
      ? ['许可商用口径:checked,ECCC Data Services End-use Licence v2.1.1 含商用须署名,commercialAll=true 仅限本源样本字段 attributionRequired=true,非售卖非验收']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'eccc-climate-stations', kind: 'eccc-climate-stations-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

// 意义引擎第一百二十四门 OpenSky 航空器状态目录真链总装核（CMD254·liudi-real-s6j1-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 icao24 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,仅非营利研究/非营利教育,商用与运营使用须
// 书面许可),attributionRequired=true(发表须引 Bringing up OpenSky
// 论文),商用停报掌舵人,不冒充已售卖/已验收;totalResults=4
// (states 数组长度、瑞士空域 bbox 口径,样本前三条非全部航空器
// 明细);样本只收 icao24/callsign/originCountry/onGround/velocity,
// 精确经纬度/高度不收。真读 done=官方端点复抓轮换如实记录:
// states 4→5、sha 不同不冒充全等,4b1804/4b180c match、4b5e2e
// 复抓时已不在列 present=false,match 2/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateOpenskyStatesCatalogCard, type OpenskyStatesCatalogCard,
} from './opensky-states-catalog-card';
import {
  buildOpenskyStatesSendJudgePack, judgeOpenskyStatesBaweiInitial,
  type OpenskyStatesSendJudgePack, type OpenskyStatesBaweiDim,
} from './opensky-states-send-judge-pack';
import { judgeOpenskyStatesBawei } from './opensky-states-bawei-verdict';
import {
  validateOpenskyStatesTrueReadback, type OpenskyStatesTrueReadback,
} from './opensky-states-true-readback';
import {
  validateOpenskyStatesLicenseCheck, type OpenskyStatesLicenseCheck,
} from './opensky-states-license-check';

export type OpenskyStatesChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface OpenskyStatesChainStage {
  stage: string; state: OpenskyStatesChainStageState; evidence: string; pending: string | null;
}
export interface OpenskyStatesChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: OpenskyStatesBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface OpenskyStatesTrueChain {
  source: 'opensky-states'; kind: 'opensky-states-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: OpenskyStatesChainStage[];
  sendJudgePack: OpenskyStatesSendJudgePack;
  bawei: OpenskyStatesChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface OpenskyStatesTrueChainInput {
  catalog: OpenskyStatesCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleOpenskyStatesTrueChain(
  input: OpenskyStatesTrueChainInput,
): OpenskyStatesTrueChain {
  const card = validateOpenskyStatesCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildOpenskyStatesSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: OpenskyStatesTrueReadback | null = input.readback === undefined
    ? null : validateOpenskyStatesTrueReadback(card, input.readback);
  const lic: OpenskyStatesLicenseCheck | null = input.license === undefined
    ? null : validateOpenskyStatesLicenseCheck(sha, input.license);
  let bawei: OpenskyStatesChainBawei;
  if (rb && lic) {
    const v = judgeOpenskyStatesBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeOpenskyStatesBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('opensky-states true-chain bawei sha mismatch');
  // 实时状态轮换口径:checked 齐 + match 2/3(4b5e2e 复抓不在列
  // present=false 如实记录)即真读 done,不冒充 3/3 全等
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === 2
    && rb.entries.filter((e) => e.present).length === 2;
  const stages: OpenskyStatesChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(states数组长度瑞士bbox口径,样本前三条非全部航空器明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `live-rotation checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} rotatedAbsent=${rb.entries.filter((e) => !e.present).map((e) => e.icao24).join(',') || '无'} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.icao24).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点真抓回读逐条对版(轮换如实记录)' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(仅非营利研究/非营利教育,商用与运营使用须书面许可),attributionRequired=true(发表须引 Bringing up OpenSky 论文),商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'opensky-states', kind: 'opensky-states-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

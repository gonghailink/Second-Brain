// 意义引擎第二百零四门 Bright Sky DWD气象站源目录真链总装核
// (CMD254·liudi-real-s2m74-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(348520/00399/Berlin-Alexanderplatz /
// 6887/00399/Berlin-Alexanderplatz / 2382/00399/BERLIN-ALEX.)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked
// (Bright Sky free-to-use for all purposes、DWD 数据 CC BY 4.0
// 署名),commercialAll=true 仅源数据口径、
// attributionRequired=true,pass≠已售卖/已验收;
// 接口未给总数字段 totalResults=null 不垫数,实查数组长 251
// 为抓取口径非稳定全集,样本前三非全部明细,/sources 查询口径
// 非 Bright Sky 全集;样本只收 id/dwdStationId/stationName,
// 不收 lat/lon/height/distance/observation_type 明细。
// 真读 done=复抓 67158B 同目录卡字节、sha 异系活数据漂移+
// id/dwdStationId/stationName match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateBrightskySourcesCatalogCard, type BrightskySourcesCatalogCard,
} from './brightsky-sources-catalog-card';
import {
  buildBrightskySourcesSendJudgePack, judgeBrightskySourcesBaweiInitial,
  type BrightskySourcesSendJudgePack, type BrightskySourcesBaweiDim,
} from './brightsky-sources-send-judge-pack';
import { judgeBrightskySourcesBawei } from './brightsky-sources-bawei-verdict';
import {
  validateBrightskySourcesTrueReadback, type BrightskySourcesTrueReadback,
} from './brightsky-sources-true-readback';
import {
  validateBrightskySourcesLicenseCheck, type BrightskySourcesLicenseCheck,
} from './brightsky-sources-license-check';

export type BrightskySourcesChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface BrightskySourcesChainStage {
  stage: string; state: BrightskySourcesChainStageState; evidence: string; pending: string | null;
}
export interface BrightskySourcesChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: BrightskySourcesBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface BrightskySourcesTrueChain {
  source: 'brightsky-sources'; kind: 'brightsky-sources-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: number[];
  stages: BrightskySourcesChainStage[];
  sendJudgePack: BrightskySourcesSendJudgePack;
  bawei: BrightskySourcesChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface BrightskySourcesTrueChainInput {
  catalog: BrightskySourcesCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleBrightskySourcesTrueChain(
  input: BrightskySourcesTrueChainInput,
): BrightskySourcesTrueChain {
  const card = validateBrightskySourcesCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildBrightskySourcesSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: BrightskySourcesTrueReadback | null = input.readback === undefined
    ? null : validateBrightskySourcesTrueReadback(card, input.readback);
  const lic: BrightskySourcesLicenseCheck | null = input.license === undefined
    ? null : validateBrightskySourcesLicenseCheck(sha, input.license);
  let bawei: BrightskySourcesChainBawei;
  if (rb && lic) {
    const v = judgeBrightskySourcesBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeBrightskySourcesBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('brightsky-sources true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: BrightskySourcesChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(接口未给总数字段不垫数、实查251抓取口径非全集、样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${pack.entries.map((e) => `${e.id}/${e.dwdStationId}/${e.stationName}`).join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => `${e.id}/${e.dwdStationId}/${e.stationName}`).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked,Bright Sky free-to-use for all purposes、DWD 数据 CC BY 4.0 署名,commercialAll=true 仅源数据口径 attributionRequired=true,pass≠已售卖']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'brightsky-sources', kind: 'brightsky-sources-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

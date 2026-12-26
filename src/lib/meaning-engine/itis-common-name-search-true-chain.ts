// 意义引擎第一百七十九门 ITIS 俗名检索真链总装核
// (CMD254·liudi-real-s6k47-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(trouts and salmons|161931 / trouts|161931 /
// trout-perches|164386)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true
// 仅源口径(checked,官方 About 页明示 entire database is available
// for download and use under CC0 public domain;≠已售/已验收),
// attributionRequired=false(CC0 不强制署名);
// 接口未给总数字段 totalResults=null 不垫数,实查 commonNames 85 条
// (srchKey=trout 检索口径、非 ITIS 全集),样本前三非全部明细;
// 样本只收 commonName/language/tsn,不收 class 明细。
// 真读 done=复抓 10964B sha 全等无漂移+commonName/tsn match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateItisCommonNameSearchCatalogCard, type ItisCommonNameSearchCatalogCard,
} from './itis-common-name-search-catalog-card';
import {
  buildItisCommonNameSearchSendJudgePack, judgeItisCommonNameSearchBaweiInitial,
  type ItisCommonNameSearchSendJudgePack, type ItisCommonNameSearchBaweiDim,
} from './itis-common-name-search-send-judge-pack';
import { judgeItisCommonNameSearchBawei } from './itis-common-name-search-bawei-verdict';
import {
  validateItisCommonNameSearchTrueReadback, type ItisCommonNameSearchTrueReadback,
} from './itis-common-name-search-true-readback';
import {
  validateItisCommonNameSearchLicenseCheck, type ItisCommonNameSearchLicenseCheck,
} from './itis-common-name-search-license-check';

export type ItisCommonNameSearchChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface ItisCommonNameSearchChainStage {
  stage: string; state: ItisCommonNameSearchChainStageState; evidence: string; pending: string | null;
}
export interface ItisCommonNameSearchChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: ItisCommonNameSearchBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface ItisCommonNameSearchTrueChain {
  source: 'itis-common-name-search'; kind: 'itis-common-name-search-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: ItisCommonNameSearchChainStage[];
  sendJudgePack: ItisCommonNameSearchSendJudgePack;
  bawei: ItisCommonNameSearchChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface ItisCommonNameSearchTrueChainInput {
  catalog: ItisCommonNameSearchCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleItisCommonNameSearchTrueChain(
  input: ItisCommonNameSearchTrueChainInput,
): ItisCommonNameSearchTrueChain {
  const card = validateItisCommonNameSearchCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildItisCommonNameSearchSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: ItisCommonNameSearchTrueReadback | null = input.readback === undefined
    ? null : validateItisCommonNameSearchTrueReadback(card, input.readback);
  const lic: ItisCommonNameSearchLicenseCheck | null = input.license === undefined
    ? null : validateItisCommonNameSearchLicenseCheck(sha, input.license);
  let bawei: ItisCommonNameSearchChainBawei;
  if (rb && lic) {
    const v = judgeItisCommonNameSearchBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeItisCommonNameSearchBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('itis-common-name-search true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: ItisCommonNameSearchChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(接口未给总数字段不垫数,实查 commonNames 85 条 srchKey=trout 检索口径、非 ITIS 全集,样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchObservedCommonNames=${rb.refetchObservedCommonNames} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => `${e.commonName}|${e.tsn}`).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked,commercialAll=true 仅源口径(CC0 public domain,≠已售/已验收),attributionRequired=false']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'itis-common-name-search', kind: 'itis-common-name-search-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

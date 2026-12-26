// 意义引擎第三十一门 Wikidata 真链总装核（CMD254·liudi-real-s1ao-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 QID 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true 单列
// (仅本源结构化数据 CC0 公共领域,其它命名空间文本 CC BY-SA 4.0
// 不含,attributionRequired=false,不冒充已售卖/已验收);
// totalResults=null 为 limit=3 截断口径,非全部 Wikidata 实体/全部匹配。
// 真读 done=逐 QID wbgetentities 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,pending 清单逐项列明,不垫数、不自销账。
import { validateWikidataCatalogCard, type WikidataCatalogCard } from './wikidata-catalog-card';
import {
  buildWikidataSendJudgePack, judgeWikidataBaweiInitial,
  type WikidataSendJudgePack, type WikidataBaweiDim,
} from './wikidata-send-judge-pack';
import { judgeWikidataBawei } from './wikidata-bawei-verdict';
import { validateWikidataTrueReadback, type WikidataTrueReadback } from './wikidata-true-readback';
import { validateWikidataLicenseCheck, type WikidataLicenseCheck } from './wikidata-license-check';

export type WikidataChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface WikidataChainStage {
  stage: string; state: WikidataChainStageState; evidence: string; pending: string | null;
}
export interface WikidataChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: WikidataBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface WikidataTrueChain {
  source: 'wikidata'; kind: 'wikidata-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: WikidataChainStage[];
  sendJudgePack: WikidataSendJudgePack;
  bawei: WikidataChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface WikidataTrueChainInput {
  catalog: WikidataCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleWikidataTrueChain(input: WikidataTrueChainInput): WikidataTrueChain {
  const card = validateWikidataCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildWikidataSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: WikidataTrueReadback | null = input.readback === undefined
    ? null : validateWikidataTrueReadback(card, input.readback);
  const lic: WikidataLicenseCheck | null = input.license === undefined
    ? null : validateWikidataLicenseCheck(sha, input.license);
  let bawei: WikidataChainBawei;
  if (rb && lic) {
    const v = judgeWikidataBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeWikidataBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:初判 commercialAll=false,许可核后 true(CC0 结构化数据),署名不强制
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('wikidata true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: WikidataChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(limit=3截断非全部Wikidata实体/全部匹配) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-QID wbgetentities checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} entities=${rb.entries.map((e) => e.id).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 QID 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:结构化数据 CC0 公共领域,commercialAll=true 仅指本源范围,其它命名空间文本 CC BY-SA 4.0 不含,不冒充已售卖/已验收']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'wikidata', kind: 'wikidata-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

// 意义引擎第七十八门 PubMed 文献检索真链总装核（CMD254·liudi-real-s1d4-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 pmid 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:NCBI 本身不限制库内数据使用/分发、美国政府信息
// public domain、NLM 页信息可自由分发复制但请求适当致谢,原始数据
// 提交者/出版商对摘要等内容可能保有版权须逐件核,无无条件商用再分发,
// 商用停报掌舵人),attributionRequired=true,不冒充已售卖/已验收;
// totalResults=396325 为 esearchresult.count、term=climate 查询口径,
// 样本为第一页三条 PMID,非全部文献明细;样本只收 pmid。
// 真读 done=逐 PMID esummary 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validatePubmedEsearchCatalogCard,
  type PubmedEsearchCatalogCard,
} from './pubmed-esearch-catalog-card';
import {
  buildPubmedEsearchSendJudgePack, judgePubmedEsearchBaweiInitial,
  type PubmedEsearchSendJudgePack, type PubmedEsearchBaweiDim,
} from './pubmed-esearch-send-judge-pack';
import { judgePubmedEsearchBawei } from './pubmed-esearch-bawei-verdict';
import {
  validatePubmedEsearchTrueReadback, type PubmedEsearchTrueReadback,
} from './pubmed-esearch-true-readback';
import {
  validatePubmedEsearchLicenseCheck, type PubmedEsearchLicenseCheck,
} from './pubmed-esearch-license-check';

export type PubmedEsearchChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface PubmedEsearchChainStage {
  stage: string; state: PubmedEsearchChainStageState; evidence: string; pending: string | null;
}
export interface PubmedEsearchChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: PubmedEsearchBaweiDim[];
  commercialAll: false; attributionRequired: true; catalogSha256: string;
}
export interface PubmedEsearchTrueChain {
  source: 'pubmed-esearch'; kind: 'pubmed-esearch-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: PubmedEsearchChainStage[];
  sendJudgePack: PubmedEsearchSendJudgePack;
  bawei: PubmedEsearchChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: true;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface PubmedEsearchTrueChainInput {
  catalog: PubmedEsearchCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assemblePubmedEsearchTrueChain(input: PubmedEsearchTrueChainInput): PubmedEsearchTrueChain {
  const card = validatePubmedEsearchCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildPubmedEsearchSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: PubmedEsearchTrueReadback | null = input.readback === undefined
    ? null : validatePubmedEsearchTrueReadback(card, input.readback);
  const lic: PubmedEsearchLicenseCheck | null = input.license === undefined
    ? null : validatePubmedEsearchLicenseCheck(sha, input.license);
  let bawei: PubmedEsearchChainBawei;
  if (rb && lic) {
    const v = judgePubmedEsearchBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgePubmedEsearchBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,attributionRequired=true(NLM 致谢请求)
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('pubmed-esearch true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: PubmedEsearchChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(esearchresult.count term=climate 查询口径,样本第一页三条 PMID 非全部文献明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-pmid checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults}(未漂移) entries=${rb.entries.map((e) => `${e.pmid}:${e.source}:${e.pubdate}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 PMID esummary 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,NCBI 本身不限制库内数据使用/分发、美国政府信息 public domain、NLM 页信息可自由分发复制但请求适当致谢,原始数据提交者/出版商对摘要等内容可能保有版权须逐件核,无无条件商用再分发,commercialAll=false,商用停报掌舵人,attributionRequired=true']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'pubmed-esearch', kind: 'pubmed-esearch-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: true,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

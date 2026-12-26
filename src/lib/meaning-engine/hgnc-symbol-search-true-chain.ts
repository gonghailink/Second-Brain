// 意义引擎第一百七十五门 HGNC 人类基因符号检索真链总装核
// (CMD254·liudi-real-s3k39-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(BRCA1:HGNC:1100:1 / BRCA1-OT1:HGNC:58363:1 /
// BRCA1P1:HGNC:28470:1)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true 仅源
// 口径(checked,官方 About 页明示 No restrictions are imposed on
// access to, or use of, the data、NIH 资助条件 freely available to
// all、Anyone may use the HGNC data,≠已售/已验收),
// attributionRequired=true(按官方请求引用 HUGO Gene Nomenclature
// Committee at the University of Cambridge 与网站 URL);
// 接口明示 numFound=5,totalResults=5 明标 symbol=BRCA* 检索口径、
// 非 HGNC 全集,样本前三非全部明细;样本只收 symbol/hgncId/score,
// 不收基因全名/位点/别名/外部 ID。
// 真读 done=复抓同字节 397B+sha 全等无漂移+symbol/hgncId/score
// match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateHgncSymbolSearchCatalogCard, type HgncSymbolSearchCatalogCard,
} from './hgnc-symbol-search-catalog-card';
import {
  buildHgncSymbolSearchSendJudgePack, judgeHgncSymbolSearchBaweiInitial,
  type HgncSymbolSearchSendJudgePack, type HgncSymbolSearchBaweiDim,
} from './hgnc-symbol-search-send-judge-pack';
import { judgeHgncSymbolSearchBawei } from './hgnc-symbol-search-bawei-verdict';
import {
  validateHgncSymbolSearchTrueReadback, type HgncSymbolSearchTrueReadback,
} from './hgnc-symbol-search-true-readback';
import {
  validateHgncSymbolSearchLicenseCheck, type HgncSymbolSearchLicenseCheck,
} from './hgnc-symbol-search-license-check';

export type HgncSymbolSearchChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface HgncSymbolSearchChainStage {
  stage: string; state: HgncSymbolSearchChainStageState; evidence: string; pending: string | null;
}
export interface HgncSymbolSearchChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: HgncSymbolSearchBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface HgncSymbolSearchTrueChain {
  source: 'hgnc-symbol-search'; kind: 'hgnc-symbol-search-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: HgncSymbolSearchChainStage[];
  sendJudgePack: HgncSymbolSearchSendJudgePack;
  bawei: HgncSymbolSearchChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface HgncSymbolSearchTrueChainInput {
  catalog: HgncSymbolSearchCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleHgncSymbolSearchTrueChain(
  input: HgncSymbolSearchTrueChainInput,
): HgncSymbolSearchTrueChain {
  const card = validateHgncSymbolSearchCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildHgncSymbolSearchSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: HgncSymbolSearchTrueReadback | null = input.readback === undefined
    ? null : validateHgncSymbolSearchTrueReadback(card, input.readback);
  const lic: HgncSymbolSearchLicenseCheck | null = input.license === undefined
    ? null : validateHgncSymbolSearchLicenseCheck(sha, input.license);
  let bawei: HgncSymbolSearchChainBawei;
  if (rb && lic) {
    const v = judgeHgncSymbolSearchBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeHgncSymbolSearchBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('hgnc-symbol-search true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: HgncSymbolSearchChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(numFound=5,symbol=BRCA* 检索口径、非 HGNC 全集,样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.symbol).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked,commercialAll=true 仅源口径(官方 No restrictions、Anyone may use the HGNC data,≠已售/已验收),attributionRequired=true 按官方请求引用']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'hgnc-symbol-search', kind: 'hgnc-symbol-search-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

// 意义引擎第一百八十二门 KEGG 人类通路真链总装核
// (CMD254·liudi-real-s6k51-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(hsa01100 / hsa01200 / hsa01210)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked-restricted
// (官方 Copyright and Disclaimer 页明示 copyright Kanehisa
// Laboratories,学术网站使用免费,提供服务须 academic service
// provider license,非学术使用 requires a commercial license,
// KEGG 不是公共数据库,不假设 blanket 商用再分发),
// commercialAll=false、attributionRequired=true,商用停报掌舵人;
// 接口未给总数字段 totalResults=null 不垫数,实查 373 行通路
// list/pathway/hsa 口径、非 KEGG 全集,样本前三非全部明细;
// 样本只收 id/name,不收通路图/基因/化合物明细。
// 真读 done=复抓 22213B sha 全等无漂移+id/name match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateKeggPathwayHsaCatalogCard, type KeggPathwayHsaCatalogCard,
} from './kegg-pathway-hsa-catalog-card';
import {
  buildKeggPathwayHsaSendJudgePack, judgeKeggPathwayHsaBaweiInitial,
  type KeggPathwayHsaSendJudgePack, type KeggPathwayHsaBaweiDim,
} from './kegg-pathway-hsa-send-judge-pack';
import { judgeKeggPathwayHsaBawei } from './kegg-pathway-hsa-bawei-verdict';
import {
  validateKeggPathwayHsaTrueReadback, type KeggPathwayHsaTrueReadback,
} from './kegg-pathway-hsa-true-readback';
import {
  validateKeggPathwayHsaLicenseCheck, type KeggPathwayHsaLicenseCheck,
} from './kegg-pathway-hsa-license-check';

export type KeggPathwayHsaChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface KeggPathwayHsaChainStage {
  stage: string; state: KeggPathwayHsaChainStageState; evidence: string; pending: string | null;
}
export interface KeggPathwayHsaChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: KeggPathwayHsaBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface KeggPathwayHsaTrueChain {
  source: 'kegg-pathway-hsa'; kind: 'kegg-pathway-hsa-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: KeggPathwayHsaChainStage[];
  sendJudgePack: KeggPathwayHsaSendJudgePack;
  bawei: KeggPathwayHsaChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface KeggPathwayHsaTrueChainInput {
  catalog: KeggPathwayHsaCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleKeggPathwayHsaTrueChain(
  input: KeggPathwayHsaTrueChainInput,
): KeggPathwayHsaTrueChain {
  const card = validateKeggPathwayHsaCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildKeggPathwayHsaSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: KeggPathwayHsaTrueReadback | null = input.readback === undefined
    ? null : validateKeggPathwayHsaTrueReadback(card, input.readback);
  const lic: KeggPathwayHsaLicenseCheck | null = input.license === undefined
    ? null : validateKeggPathwayHsaLicenseCheck(sha, input.license);
  let bawei: KeggPathwayHsaChainBawei;
  if (rb && lic) {
    const v = judgeKeggPathwayHsaBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeKeggPathwayHsaBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('kegg-pathway-hsa true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: KeggPathwayHsaChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(接口未给总数字段不垫数,实查 373 行通路 list/pathway/hsa 口径、非 KEGG 全集,样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchObservedPathways=${rb.refetchObservedPathways} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.id).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,copyright Kanehisa Laboratories,非学术使用须 commercial license,commercialAll=false attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'kegg-pathway-hsa', kind: 'kegg-pathway-hsa-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

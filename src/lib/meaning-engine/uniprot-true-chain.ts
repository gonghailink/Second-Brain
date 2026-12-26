// 意义引擎第二十五门 UniProt 真链总装核（CMD254·liudi-real-s6ak-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 accession 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false 单列
// (CC BY 4.0 但免责明示不能提供无限制许可、部分数据可能受专利或
// 其它权利覆盖,医疗/遗传信息仅研究/教育/信息用途;须署名
// attributionRequired=true,涉商用停报掌舵人;不冒充已售卖/已验收);
// totalResults=20429 为 X-Total-Results reviewed 人类条目口径,
// 非全部 UniProtKB;样本 3 条全 reviewed Homo sapiens(taxonId=9606)。
// 真读 done=逐 accession 官方真抓全字段 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,pending 清单逐项列明,不垫数、不自销账。
import { validateUniprotCatalogCard, type UniprotCatalogCard } from './uniprot-catalog-card';
import {
  buildUniprotSendJudgePack, judgeUniprotBaweiInitial,
  type UniprotSendJudgePack, type UniprotBaweiDim,
} from './uniprot-send-judge-pack';
import { judgeUniprotBawei } from './uniprot-bawei-verdict';
import { validateUniprotTrueReadback, type UniprotTrueReadback } from './uniprot-true-readback';
import { validateUniprotLicenseCheck, type UniprotLicenseCheck } from './uniprot-license-check';

export type UniprotChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface UniprotChainStage {
  stage: string; state: UniprotChainStageState; evidence: string; pending: string | null;
}
export interface UniprotChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: UniprotBaweiDim[];
  commercialAll: false; attributionRequired: true; catalogSha256: string;
}
export interface UniprotTrueChain {
  source: 'uniprot'; kind: 'uniprot-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: UniprotChainStage[];
  sendJudgePack: UniprotSendJudgePack;
  bawei: UniprotChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: true;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface UniprotTrueChainInput {
  catalog: UniprotCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleUniprotTrueChain(input: UniprotTrueChainInput): UniprotTrueChain {
  const card = validateUniprotCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildUniprotSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: UniprotTrueReadback | null = input.readback === undefined
    ? null : validateUniprotTrueReadback(card, input.readback);
  const lic: UniprotLicenseCheck | null = input.license === undefined
    ? null : validateUniprotLicenseCheck(sha, input.license);
  let bawei: UniprotChainBawei;
  if (rb && lic) {
    const v = judgeUniprotBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeUniprotBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll 恒 false,署名恒须
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('uniprot true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: UniprotChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(X-Total-Results reviewed人类口径非全部UniProtKB) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-accession refetch checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} accessions=${rb.entries.map((e) => e.accession).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 accession 官方真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:CC BY 4.0 checked-restricted,commercialAll=false,免责明示无无限制许可/专利或其它权利可能覆盖,须署名,涉商用停报掌舵人,不冒充已售卖/已验收']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'uniprot', kind: 'uniprot-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: true,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

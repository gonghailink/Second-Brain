// 意义引擎第一百六十三门 UCSC 基因组装配目录真链总装核
// (CMD254·liudi-real-s2m23-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(ailMel1/allMis1/anoCar1)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,官方 Genome Browser Licensing 页明示网站/API
// 使用无需许可、数据公开与商用自由使用,但 liftOver chain 文件仅
// 非商用、外部数据提供者限制、逐装配 README 限制为例外,例外未逐
// 装配清核,不假设全部装配 blanket 商用),attributionRequired=true,
// 商用停报掌舵人,不冒充已售卖/已验收;
// totalResults=239 明标响应 ucscGenomes 映射计数口径,样本前三条非
// 全部明细;样本只收 assembly/organism/scientificName/taxId/active,
// 不收 nibPath/defaultPos/htmlPath/sourceName/orderKey/description。
// 真读 done=复抓同字节 100236B+ucscGenomes 映射全等(漂移仅
// downloadTime 字段)+身份 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateUcscGenomesCatalogCard, type UcscGenomesCatalogCard,
} from './ucsc-genomes-catalog-card';
import {
  buildUcscGenomesSendJudgePack, judgeUcscGenomesBaweiInitial,
  type UcscGenomesSendJudgePack, type UcscGenomesBaweiDim,
} from './ucsc-genomes-send-judge-pack';
import { judgeUcscGenomesBawei } from './ucsc-genomes-bawei-verdict';
import {
  validateUcscGenomesTrueReadback, type UcscGenomesTrueReadback,
} from './ucsc-genomes-true-readback';
import {
  validateUcscGenomesLicenseCheck, type UcscGenomesLicenseCheck,
} from './ucsc-genomes-license-check';

export type UcscGenomesChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface UcscGenomesChainStage {
  stage: string; state: UcscGenomesChainStageState; evidence: string; pending: string | null;
}
export interface UcscGenomesChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: UcscGenomesBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface UcscGenomesTrueChain {
  source: 'ucsc-genomes'; kind: 'ucsc-genomes-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: UcscGenomesChainStage[];
  sendJudgePack: UcscGenomesSendJudgePack;
  bawei: UcscGenomesChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface UcscGenomesTrueChainInput {
  catalog: UcscGenomesCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleUcscGenomesTrueChain(
  input: UcscGenomesTrueChainInput,
): UcscGenomesTrueChain {
  const card = validateUcscGenomesCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildUcscGenomesSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: UcscGenomesTrueReadback | null = input.readback === undefined
    ? null : validateUcscGenomesTrueReadback(card, input.readback);
  const lic: UcscGenomesLicenseCheck | null = input.license === undefined
    ? null : validateUcscGenomesLicenseCheck(sha, input.license);
  let bawei: UcscGenomesChainBawei;
  if (rb && lic) {
    const v = judgeUcscGenomesBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeUcscGenomesBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('ucsc-genomes true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: UcscGenomesChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=239(响应 ucscGenomes 映射计数口径,样本前三条非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.assembly).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(网站/API 无需许可、数据自由使用,但 liftOver 非商用/外部提供者/逐装配 README 例外未清核,无 blanket 商用假设),attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'ucsc-genomes', kind: 'ucsc-genomes-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

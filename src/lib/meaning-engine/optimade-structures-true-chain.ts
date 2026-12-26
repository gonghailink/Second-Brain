// 意义引擎第二百一十五门 Materials Project OPTIMADE 晶体结构目录真链总装核
// (CMD254·liudi-real-s6k95-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(mp-35712 | mp-1103592 | mp-2217981)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked-restricted
// (核心 CC BY 4.0、GNoME 子集 CC BY-NC、/v1/info license=null、无 blanket 商用许可),
// commercialAll=false、attributionRequired=true,商用停报掌舵人;
// meta.data_available=154387 为接口结构总数口径,page_limit=3 查询量,
// 样本前三非全部明细;样本只收 structureId/formulaReduced/nelements/elements,
// 不收 lattice_vectors/cartesian_site_positions/species 明细。
// 真读 done=复抓同字节 10082B、sha 差仅 volatile meta.time_stamp、
// structureId/formulaReduced/nelements/elements match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateOptimadeStructuresCatalogCard, type OptimadeStructuresCatalogCard,
} from './optimade-structures-catalog-card';
import {
  buildOptimadeStructuresSendJudgePack, judgeOptimadeStructuresBaweiInitial,
  type OptimadeStructuresSendJudgePack, type OptimadeStructuresBaweiDim,
} from './optimade-structures-send-judge-pack';
import { judgeOptimadeStructuresBawei } from './optimade-structures-bawei-verdict';
import {
  validateOptimadeStructuresTrueReadback, type OptimadeStructuresTrueReadback,
} from './optimade-structures-true-readback';
import {
  validateOptimadeStructuresLicenseCheck, type OptimadeStructuresLicenseCheck,
} from './optimade-structures-license-check';

export type OptimadeStructuresChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface OptimadeStructuresChainStage {
  stage: string; state: OptimadeStructuresChainStageState; evidence: string; pending: string | null;
}
export interface OptimadeStructuresChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: OptimadeStructuresBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface OptimadeStructuresTrueChain {
  source: 'optimade-structures'; kind: 'optimade-structures-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: OptimadeStructuresChainStage[];
  sendJudgePack: OptimadeStructuresSendJudgePack;
  bawei: OptimadeStructuresChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface OptimadeStructuresTrueChainInput {
  catalog: OptimadeStructuresCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleOptimadeStructuresTrueChain(
  input: OptimadeStructuresTrueChainInput,
): OptimadeStructuresTrueChain {
  const card = validateOptimadeStructuresCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildOptimadeStructuresSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: OptimadeStructuresTrueReadback | null = input.readback === undefined
    ? null : validateOptimadeStructuresTrueReadback(card, input.readback);
  const lic: OptimadeStructuresLicenseCheck | null = input.license === undefined
    ? null : validateOptimadeStructuresLicenseCheck(sha, input.license);
  let bawei: OptimadeStructuresChainBawei;
  if (rb && lic) {
    const v = judgeOptimadeStructuresBawei(card, input.readback, input.license);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeOptimadeStructuresBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('optimade-structures true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: OptimadeStructuresChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(meta.data_available接口结构总数口径、page_limit=3查询量、样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${pack.entries.map((e) => e.structureId).join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.structureId).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,核心 CC BY 4.0、GNoME 子集 CC BY-NC、/v1/info license=null、无 blanket 商用许可,commercialAll=false attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'optimade-structures', kind: 'optimade-structures-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

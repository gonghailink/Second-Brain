// 意义引擎第五十门 ChEMBL 生物活性分子 真链总装核（CMD254·liudi-real-s1bi-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 CHEMBL id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (EMBL-EBI Terms 未见 ChEMBL 专属许可声明,商用再分发不假设,
// 涉商用停报掌舵人),attributionRequired=true(期望署名),
// 不冒充已售卖/已验收;totalResults=2921148 为 page_meta.total_count
// 分子记录总数口径,样本为前三条,非全部 ChEMBL 数据
// (活性/靶点/测定不在本门)。真读 done=逐 id 真抓 match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateChemblCatalogCard,
  type ChemblCatalogCard,
} from './chembl-molecule-catalog-card';
import {
  buildChemblSendJudgePack, judgeChemblBaweiInitial,
  type ChemblSendJudgePack, type ChemblBaweiDim,
} from './chembl-molecule-send-judge-pack';
import { judgeChemblBawei } from './chembl-molecule-bawei-verdict';
import {
  validateChemblTrueReadback,
  type ChemblTrueReadback,
} from './chembl-molecule-true-readback';
import {
  validateChemblLicenseCheck,
  type ChemblLicenseCheck,
} from './chembl-molecule-license-check';

export type ChemblChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface ChemblChainStage {
  stage: string; state: ChemblChainStageState; evidence: string; pending: string | null;
}
export interface ChemblChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: ChemblBaweiDim[];
  commercialAll: boolean; attributionRequired: true; catalogSha256: string;
}
export interface ChemblTrueChain {
  source: 'chembl-molecule'; kind: 'chembl-molecule-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: ChemblChainStage[];
  sendJudgePack: ChemblSendJudgePack;
  bawei: ChemblChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: true;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface ChemblTrueChainInput {
  catalog: ChemblCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleChemblTrueChain(
  input: ChemblTrueChainInput,
): ChemblTrueChain {
  const card = validateChemblCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildChemblSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: ChemblTrueReadback | null = input.readback === undefined
    ? null : validateChemblTrueReadback(card, input.readback);
  const lic: ChemblLicenseCheck | null = input.license === undefined
    ? null : validateChemblLicenseCheck(sha, input.license);
  let bawei: ChemblChainBawei;
  if (rb && lic) {
    const v = judgeChemblBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeChemblBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,署名义务保守恒 true
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('chembl true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: ChemblChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(page_meta.total_count 分子记录总数口径,样本前三条非全部 ChEMBL 数据) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-id checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} molecules=${rb.entries.map((e) => `${e.id}(${e.fullMolformula},mwt=${e.fullMwt},alogp=${e.alogp})`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 id 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:EMBL-EBI Terms 数据资源 freely available 且期望署名,但未见 ChEMBL 专属许可声明,commercialAll=false 商用再分发不假设涉商用停报掌舵人,attributionRequired=true']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'chembl-molecule', kind: 'chembl-molecule-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: true,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
